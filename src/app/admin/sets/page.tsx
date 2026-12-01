'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import Swal from 'sweetalert2';
import {
  ServiceCategory,
  findMatchingCategory,
  getCategorySubTypes,
  getFirstSubType,
} from '@/types/product';
import { RegistrySetRecord, generateSetSlug } from '@/types/registrySet';
import {
  Layers,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  RefreshCw,
  CheckCircle2,
  Calendar,
  Hash,
  Image as ImageIcon,
} from 'lucide-react';

export default function RegistrySetsAdminPage() {
  const [sets, setSets] = useState<RegistrySetRecord[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<RegistrySetRecord | null>(null);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [isSlugManual, setIsSlugManual] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [subType, setSubType] = useState('OTHER');
  const [language, setLanguage] = useState('Japanese');
  const [releaseYear, setReleaseYear] = useState<string>(String(new Date().getFullYear()));
  const [totalCardsInSet, setTotalCardsInSet] = useState<number>(40);
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');

  const resolveDriveImageUrl = (url: string | null | undefined): string => {
    if (!url) return '';
    const cleanUrl = url.trim();
    if (cleanUrl.includes('drive.google.com')) {
      let fileId = '';
      if (cleanUrl.includes('/file/d/')) {
        const parts = cleanUrl.split('/file/d/');
        if (parts[1]) fileId = parts[1].split('/')[0];
      } else if (cleanUrl.includes('id=')) {
        const urlParams = new URLSearchParams(cleanUrl.split('?')[1]);
        fileId = urlParams.get('id') || '';
      }
      if (fileId) {
        return `https://lh3.googleusercontent.com/d/${fileId}=s300`;
      }
    }
    return cleanUrl;
  };

  const fetchSetsData = async () => {
    setLoading(true);
    try {
      const [setsRes, catRes, cardsRes] = await Promise.all([
        supabase
          .from('registry_sets')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('product_categories')
          .select('*')
          .eq('status', 'Active')
          .order('name', { ascending: true }),
        supabase
          .from('card_registry')
          .select('set_name, card_name, card_number')
          .eq('is_frozen', false),
      ]);

      if (catRes.data) {
        setCategories(catRes.data as ServiceCategory[]);
      }

      const slabCountBySlug: Record<string, number> = {};
      const variantSetBySlug: Record<string, Set<string>> = {};

      if (cardsRes.data) {
        cardsRes.data.forEach((c: any) => {
          const sSlug = generateSetSlug(c.set_name || '');
          if (!sSlug) return;
          slabCountBySlug[sSlug] = (slabCountBySlug[sSlug] || 0) + 1;

          if (!variantSetBySlug[sSlug]) variantSetBySlug[sSlug] = new Set();
          const variantKey = `${(c.card_number || '').trim().toLowerCase()}::${(c.card_name || '').trim().toLowerCase()}`;
          variantSetBySlug[sSlug].add(variantKey);
        });
      }

      if (setsRes.data) {
        const enriched: RegistrySetRecord[] = setsRes.data.map((s: any) => {
          const keySlug = s.slug || generateSetSlug(s.name);
          return {
            ...s,
            total_cards_in_set: Number(s.total_cards_in_set) || 0,
            registered_slabs: slabCountBySlug[keySlug] || 0,
            unique_variants_graded: variantSetBySlug[keySlug]?.size || 0,
          };
        });
        setSets(enriched);
      }
    } catch (err) {
      console.error('Gagal memuat data master set:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSetsData();
  }, []);

  const activeCategoryObj = useMemo(() => {
    return findMatchingCategory(categories, categoryName);
  }, [categories, categoryName]);

  const dynamicSubTypeOptions = useMemo(() => {
    return getCategorySubTypes(activeCategoryObj);
  }, [activeCategoryObj]);

  const handleCategoryChange = (newCatName: string) => {
    const matched = findMatchingCategory(categories, newCatName);
    const resolvedName = matched ? matched.name : newCatName;
    setCategoryName(resolvedName);

    const nextSubTypes = getCategorySubTypes(matched);
    const isStillValid = nextSubTypes.some(
      (st) => st.trim().toUpperCase() === subType.trim().toUpperCase()
    );
    if (!isStillValid) {
      setSubType(getFirstSubType(matched));
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isSlugManual) {
      setSlug(generateSetSlug(val));
    }
  };

  const handleOpenModal = (item?: RegistrySetRecord) => {
    if (item) {
      setEditingSet(item);
      setName(item.name);
      setSlug(item.slug);
      setIsSlugManual(true);
      setCategoryName(item.category_name || categories[0]?.name || '');
      setSubType(item.sub_type || 'OTHER');
      setLanguage(item.language || 'Japanese');
      setReleaseYear(item.release_year ? String(item.release_year) : '');
      setTotalCardsInSet(Number(item.total_cards_in_set) || 0);
      setBannerImageUrl(item.banner_image_url || '');
      setDescription(item.description || '');
      setStatus(item.status || 'Active');
    } else {
      const defaultCat = categories[0];
      setEditingSet(null);
      setName('');
      setSlug('');
      setIsSlugManual(false);
      setCategoryName(defaultCat?.name || '');
      setSubType(getFirstSubType(defaultCat));
      setLanguage('Japanese');
      setReleaseYear(String(new Date().getFullYear()));
      setTotalCardsInSet(40);
      setBannerImageUrl('');
      setDescription('');
      setStatus('Active');
    }
    setIsModalOpen(true);
  };

  const handleSaveSet = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = generateSetSlug(slug || cleanName);

    if (!cleanName || !cleanSlug) {
      Swal.fire('Data Belum Lengkap', 'Nama Set dan Slug wajib diisi.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        slug: cleanSlug,
        category_name: categoryName.trim() || null,
        sub_type: subType.trim() || 'OTHER',
        language: language.trim() || 'Japanese',
        release_year: releaseYear ? parseInt(releaseYear, 10) : null,
        total_cards_in_set: Math.max(0, Number(totalCardsInSet) || 0),
        banner_image_url: bannerImageUrl.trim() || null,
        description: description.trim() || null,
        status,
        updated_at: new Date().toISOString(),
      };

      if (editingSet) {
        const { error } = await supabase
          .from('registry_sets')
          .update(payload)
          .eq('id', editingSet.id);

        if (error) {
          if (error.code === '23505') throw new Error('Slug set sudah digunakan oleh set lain.');
          throw error;
        }
        Swal.fire('Berhasil!', `Master set "${cleanName}" berhasil diperbarui.`, 'success');
      } else {
        const { error } = await supabase.from('registry_sets').insert(payload);

        if (error) {
          if (error.code === '23505') throw new Error('Set dengan slug yang sama sudah terdaftar.');
          throw error;
        }
        Swal.fire('Set Ditambahkan!', `Master set "${cleanName}" berhasil disimpan.`, 'success');
      }

      setIsModalOpen(false);
      fetchSetsData();
    } catch (err: any) {
      Swal.fire('Gagal Menyimpan!', err.message || 'Terjadi kesalahan database.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSet = async (item: RegistrySetRecord) => {
    const res = await Swal.fire({
      title: 'Hapus Master Set?',
      text: `Hapus "${item.name}"? Kartu yang sudah ada di card_registry tidak akan terhapus.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
    });

    if (res.isConfirmed) {
      const { error } = await supabase.from('registry_sets').delete().eq('id', item.id);
      if (!error) {
        Swal.fire('Terhapus!', `Set "${item.name}" berhasil dihapus.`, 'success');
        fetchSetsData();
      } else {
        Swal.fire('Gagal Hapus!', error.message, 'error');
      }
    }
  };

  // Sinkronkan nama set yang sudah ada di card_registry tapi belum masuk ke registry_sets
  const handleSyncFromCardRegistry = async () => {
    setSyncing(true);
    try {
      const { data: existingCards, error } = await supabase
        .from('card_registry')
        .select('set_name, tcg_type, language, front_image_url');

      if (error) throw error;
      if (!existingCards || existingCards.length === 0) {
        Swal.fire('Info', 'Belum ada data di card_registry untuk disinkronkan.', 'info');
        return;
      }

      const existingSlugs = new Set(sets.map((s) => s.slug));
      const toInsertMap = new Map<string, any>();

      existingCards.forEach((c: any) => {
        const cleanSetName = (c.set_name || '').trim();
        const sSlug = generateSetSlug(cleanSetName);
        if (!sSlug || existingSlugs.has(sSlug) || toInsertMap.has(sSlug)) return;

        const yearMatch = cleanSetName.match(/\((\d{4})\)/);
        const matchedCat = categories.find((cat) =>
          (cat.sub_types || []).some(
            (st) => st.trim().toUpperCase() === (c.tcg_type || '').trim().toUpperCase()
          )
        );

        toInsertMap.set(sSlug, {
          name: cleanSetName,
          slug: sSlug,
          category_name: matchedCat?.name || categories[0]?.name || null,
          sub_type: c.tcg_type || 'OTHER',
          language: c.language || 'Japanese',
          release_year: yearMatch ? parseInt(yearMatch[1], 10) : null,
          total_cards_in_set: 0,
          banner_image_url:
            c.front_image_url && c.front_image_url !== '-' ? c.front_image_url : null,
          status: 'Active',
        });
      });

      const newRecords = Array.from(toInsertMap.values());
      if (newRecords.length === 0) {
        Swal.fire('Sudah Sinkron!', 'Semua nama set dari card_registry sudah terdaftar di Master Set.', 'success');
        return;
      }

      const { error: insertErr } = await supabase.from('registry_sets').insert(newRecords);
      if (insertErr) throw insertErr;

      Swal.fire(
        'Sinkronisasi Berhasil!',
        `${newRecords.length} set baru berhasil diimpor dari card_registry. Silakan atur target jumlah kartu tiap set.`,
        'success'
      );
      fetchSetsData();
    } catch (err: any) {
      Swal.fire('Gagal Sinkronisasi!', err.message || 'Terjadi kesalahan.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const filteredSets = useMemo(() => {
    return sets.filter((s) => {
      if (categoryFilter && (s.category_name || '') !== categoryFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.sub_type || '').toLowerCase().includes(q) ||
        (s.language || '').toLowerCase().includes(q)
      );
    });
  }, [sets, searchQuery, categoryFilter, statusFilter]);

  const metrics = useMemo(() => {
    const totalSets = sets.length;
    const activeSets = sets.filter((s) => s.status === 'Active').length;
    const totalTargetCards = sets.reduce((sum, s) => sum + (Number(s.total_cards_in_set) || 0), 0);
    const totalSlabsInSets = sets.reduce((sum, s) => sum + (Number(s.registered_slabs) || 0), 0);
    return { totalSets, activeSets, totalTargetCards, totalSlabsInSets };
  }, [sets]);

  return (
    <div className="space-y-6 text-xs">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-brand-600" />
            Master Set &amp; Seri Koleksi (Registry Sets)
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-0.5">
            Kelola daftar resmi set/seri kartu, sub-kategori, tahun rilis, serta target jumlah kartu untuk kalkulasi set selesai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleSyncFromCardRegistry}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-brand-600 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Menyinkronkan...' : 'Impor Set dari Kartu'}
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Set Baru
          </button>
        </div>
      </div>

      {/* 2. Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-500 block">Total Master Set</span>
          <span className="text-xl font-black text-gray-900 dark:text-white mt-1 block">
            {metrics.totalSets.toLocaleString('id-ID')} Set
          </span>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-500 block">Set Berstatus Aktif</span>
          <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
            {metrics.activeSets.toLocaleString('id-ID')} Set
          </span>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-500 block">Total Target Kartu Set</span>
          <span className="text-xl font-black text-brand-600 dark:text-brand-400 mt-1 block">
            {metrics.totalTargetCards.toLocaleString('id-ID')} Kartu
          </span>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-500 block">Total Slab Terdaftar</span>
          <span className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 block">
            {metrics.totalSlabsInSets.toLocaleString('id-ID')} Slabs
          </span>
        </div>
      </div>

      {/* 3. Filter & Table Card */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center flex-1">
            <div className="relative sm:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama set, slug, atau sub-tipe..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:border-brand-500"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none"
            >
              <option value="">Semua Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <span className="font-semibold text-gray-500">
            Menampilkan {filteredSets.length} Set
          </span>
        </div>

        <div className="overflow-x-auto pb-2">
          <table className="w-full min-w-[1050px] text-left">
            <thead className="bg-gray-50 text-gray-500 dark:bg-gray-800/60 dark:text-gray-400 font-semibold border-b border-gray-200 dark:border-gray-800">
              <tr>
                <th className="py-3 px-3">Nama Set &amp; Slug</th>
                <th className="py-3 px-3">Kategori &amp; Sub-Tipe</th>
                <th className="py-3 px-3 text-center">Bahasa &amp; Tahun</th>
                <th className="py-3 px-3 text-center">Target Kartu Set</th>
                <th className="py-3 px-3 text-center">Terdata di Registry</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    Memuat data master set...
                  </td>
                </tr>
              ) : filteredSets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    Belum ada data set ditemukan. Klik &ldquo;Tambah Set Baru&rdquo; atau &ldquo;Impor Set dari Kartu&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredSets.map((item) => {
                  const previewImg = resolveDriveImageUrl(item.banner_image_url);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-3 max-w-[300px]">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-12 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 overflow-hidden shrink-0 flex items-center justify-center">
                            {previewImg ? (
                              <img
                                src={previewImg}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-gray-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-black text-gray-900 dark:text-white truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] font-mono text-gray-500 truncate">
                              /{item.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-bold text-gray-800 dark:text-gray-200">
                          {item.category_name || '-'}
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-mono text-[10px] font-bold">
                          {(item.sub_type || 'OTHER').replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="font-semibold text-gray-800 dark:text-gray-200">
                          {item.language || '-'}
                        </div>
                        <div className="text-[11px] text-gray-500 flex items-center justify-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" /> {item.release_year || '-'}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-black">
                          <Hash className="w-3 h-3" />
                          {item.total_cards_in_set > 0
                            ? `${item.total_cards_in_set} Kartu`
                            : 'Belum Diatur'}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="font-bold text-gray-900 dark:text-white">
                          {item.registered_slabs || 0} Slabs
                        </div>
                        <div className="text-[11px] text-gray-500">
                          ({item.unique_variants_graded || 0} varian unik)
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            item.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                              : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {item.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenModal(item)}
                            title="Edit Master Set"
                            className="p-1.5 rounded-lg text-gray-500 hover:text-brand-600 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSet(item)}
                            title="Hapus Master Set"
                            className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Modal Tambah / Edit Set */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-brand-600" />
                {editingSet ? 'Edit Master Set / Seri' : 'Tambah Master Set / Seri Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSet} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Nama Set / Seri *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. SV10: DESTINED RIVALS"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Slug URL (Unik) *
                  </label>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setIsSlugManual(true);
                      setSlug(generateSetSlug(e.target.value));
                    }}
                    placeholder="sv10-destined-rivals"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Kategori Layanan
                  </label>
                  <select
                    value={categoryName}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none focus:border-brand-500"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Sub-Tipe / Franchise
                  </label>
                  <select
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none focus:border-brand-500"
                  >
                    {subType &&
                      !dynamicSubTypeOptions.some(
                        (opt) => opt.toLowerCase() === subType.toLowerCase()
                      ) && (
                        <option value={subType}>{subType.replace(/_/g, ' ')}</option>
                      )}
                    {dynamicSubTypeOptions.map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Target Total Kartu (1 Set Selesai) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={totalCardsInSet}
                    onChange={(e) => setTotalCardsInSet(parseInt(e.target.value, 10) || 0)}
                    placeholder="Contoh: 40"
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-gray-800 text-amber-700 dark:text-amber-300 font-black focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Bahasa / Edisi Utama
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium cursor-pointer focus:outline-none focus:border-brand-500"
                  >
                    <option value="Japanese">Japanese</option>
                    <option value="English">English</option>
                    <option value="Indonesian">Indonesian</option>
                    <option value="Korean">Korean</option>
                    <option value="Chinese">Chinese</option>
                    <option value="International">International / Global</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Tahun Rilis
                  </label>
                  <input
                    type="number"
                    min="1900"
                    max="2100"
                    value={releaseYear}
                    onChange={(e) => setReleaseYear(e.target.value)}
                    placeholder="2026"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    URL Gambar Cover / Banner Set
                  </label>
                  <input
                    type="text"
                    value={bannerImageUrl}
                    onChange={(e) => setBannerImageUrl(e.target.value)}
                    placeholder="https://drive.google.com/... atau /images/..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-[11px] focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-bold cursor-pointer focus:outline-none focus:border-brand-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                  Deskripsi / Catatan Set (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat ekspansi, kode set, atau aturan kelengkapan..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white resize-none focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : editingSet ? 'Simpan Perubahan' : 'Simpan Set Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}