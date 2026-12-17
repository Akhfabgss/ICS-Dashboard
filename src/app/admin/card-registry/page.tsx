"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Swal from "sweetalert2";
import flatpickr from "flatpickr";
import "flatpickr/dist/flatpickr.css";
import {
    ServiceCategory,
    findMatchingCategory,
    getCategorySubTypes,
} from "@/types/product";
import { CollectorOption } from "@/components/submissions/CollectorSelectDropdown";
import {
    CreditCard,
    Plus,
    Search,
    Edit2,
    Trash2,
    Cpu,
    User,
    FilterX,
    Image as ImageIcon,
    ShieldAlert,
    ExternalLink,
    Calendar,
    Lock,
    Layers,
} from "lucide-react";

interface CardRegistryItem {
    id: string;
    cert_number: string;
    submission_id: string | null;
    collector_id: string | null;
    card_name: string;
    set_name: string;
    card_number: string | null;
    language: string | null;
    tcg_type: string | null;
    category: string | null;
    estimated_value: number | null;
    final_grade: number;
    grade_label: string;
    sub_centering: number;
    sub_corners: number;
    sub_edges: number;
    sub_surface: number;
    grader_notes: string | null;
    front_image_url: string | null;
    back_image_url: string | null;
    nfc_uid: string | null;
    is_encapsulated: boolean;
    is_frozen: boolean;
    points: number;
    created_at: string;
    collector_display?: string;
    order_no?: string | null;
    submission_category?: string | null;
}

interface SubmissionOption {
    id: string;
    order_no: string;
    collector_name: string | null;
    category_name: string | null;
}

export default function CardRegistryAdminPage() {
    const [cards, setCards] = useState<CardRegistryItem[]>([]);
    const [categories, setCategories] = useState<ServiceCategory[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [subTypeFilter, setSubTypeFilter] = useState("");
    const [gradeStatusFilter, setGradeStatusFilter] = useState("");
    const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([null, null]);

    const datePickerRef = useRef<HTMLInputElement | null>(null);
    const fpInstance = useRef<flatpickr.Instance | null>(null);

    const resolvePreviewImage = (url: string | null | undefined): string => {
        if (!url || url === "-") return "";
        const clean = url.trim();
        if (clean.includes("drive.google.com")) {
            let fileId = "";
            if (clean.includes("/file/d/")) {
                const parts = clean.split("/file/d/");
                if (parts[1]) fileId = parts[1].split("/")[0];
            } else if (clean.includes("id=")) {
                const params = new URLSearchParams(clean.split("?")[1]);
                fileId = params.get("id") || "";
            }
            if (fileId) return `https://lh3.googleusercontent.com/d/${fileId}=s250`;
        }
        return clean;
    };

    const fetchAllData = async () => {
        setLoading(true);
        try {
            const [cardsRes, catRes, colRes, subRes] = await Promise.all([
                supabase
                    .from("card_registry")
                    .select("*")
                    .order("created_at", { ascending: false }),
                supabase
                    .from("product_categories")
                    .select("*")
                    .eq("status", "Active")
                    .order("name", { ascending: true }),
                supabase
                    .from("collectors")
                    .select("id, username, display_name, avatar_bg")
                    .order("display_name", { ascending: true }),
                supabase
                    .from("submissions")
                    .select("id, order_no, collector_name, category_name")
                    .order("created_at", { ascending: false })
                    .limit(500),
            ]);

            const cats = (catRes.data as ServiceCategory[]) || [];
            const cols = (colRes.data as CollectorOption[]) || [];
            const subs = (subRes.data as SubmissionOption[]) || [];

            setCategories(cats);

            const colMap = new Map<string, string>();
            cols.forEach((c) => {
                colMap.set(c.id, c.display_name || c.username || "Kolektor");
            });

            const subMap = new Map<string, SubmissionOption>();
            subs.forEach((s) => {
                subMap.set(s.id, s);
            });

            if (cardsRes.data) {
                const enriched: CardRegistryItem[] = cardsRes.data.map((row: any) => {
                    const linkedSub = row.submission_id ? subMap.get(row.submission_id) : undefined;
                    return {
                        ...row,
                        category: row.category || linkedSub?.category_name || "Card / TCG",
                        estimated_value:
                            row.estimated_value !== null && row.estimated_value !== undefined
                                ? Number(row.estimated_value)
                                : null,
                        final_grade: Number(row.final_grade) || 0,
                        sub_centering: Number(row.sub_centering) || 0,
                        sub_corners: Number(row.sub_corners) || 0,
                        sub_edges: Number(row.sub_edges) || 0,
                        sub_surface: Number(row.sub_surface) || 0,
                        points: Number(row.points) || 0,
                        is_encapsulated: Boolean(row.is_encapsulated),
                        is_frozen: Boolean(row.is_frozen),
                        collector_display: row.collector_id
                            ? colMap.get(row.collector_id) || linkedSub?.collector_name || "-"
                            : linkedSub?.collector_name || "-",
                        order_no: linkedSub?.order_no || null,
                        submission_category: linkedSub?.category_name || null,
                    };
                });
                setCards(enriched);
            }
        } catch (err) {
            console.error("Gagal memuat data card_registry:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllData();
    }, []);

    useEffect(() => {
        if (datePickerRef.current) {
            fpInstance.current = flatpickr(datePickerRef.current, {
                mode: "range",
                dateFormat: "Y-m-d",
                onChange: (dates) => {
                    if (dates.length === 2) setDateRange([dates[0], dates[1]]);
                    else if (dates.length === 0) setDateRange([null, null]);
                },
            });
        }
        return () => {
            fpInstance.current?.destroy();
        };
    }, []);

    const handleResetDate = () => {
        setDateRange([null, null]);
        fpInstance.current?.clear();
    };

    const handleDeleteCard = async (item: CardRegistryItem) => {
        const confirm = await Swal.fire({
            title: "Hapus Kartu dari Registry?",
            text: `Hapus sertifikat ${item.cert_number} (${item.card_name}) secara permanen?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#EF4444",
            confirmButtonText: "Ya, Hapus",
            cancelButtonText: "Batal",
        });

        if (confirm.isConfirmed) {
            const { error } = await supabase.from("card_registry").delete().eq("id", item.id);
            if (!error) {
                Swal.fire("Terhapus!", `Sertifikat ${item.cert_number} berhasil dihapus.`, "success");
                fetchAllData();
            } else {
                Swal.fire("Gagal Hapus!", error.message, "error");
            }
        }
    };

    // Hitung peta ICS Population (per grade & total item) dari data non-frozen
    const populationMaps = useMemo(() => {
        const sameGradeMap = new Map<string, number>();
        const totalItemMap = new Map<string, number>();

        cards.forEach((c) => {
            if (c.is_frozen) return;
            const catKey = (c.category || c.tcg_type || "Card / TCG").trim().toLowerCase();
            const setKey = (c.set_name || "").trim().toLowerCase();
            const nameKey = (c.card_name || "").trim().toLowerCase();
            const itemKey = `${catKey}|${setKey}|${nameKey}`;
            const gradeKey = `${itemKey}|${Number(c.final_grade).toFixed(1)}`;

            totalItemMap.set(itemKey, (totalItemMap.get(itemKey) || 0) + 1);
            sameGradeMap.set(gradeKey, (sameGradeMap.get(gradeKey) || 0) + 1);
        });

        return { sameGradeMap, totalItemMap };
    }, [cards]);

    const filterSubTypeOptions = useMemo(() => {
        if (!categoryFilter) {
            const allSubs = new Set<string>();
            categories.forEach((c) => getCategorySubTypes(c).forEach((st) => allSubs.add(st)));
            cards.forEach((card) => {
                if (card.tcg_type) allSubs.add(card.tcg_type);
            });
            return Array.from(allSubs);
        }
        const matchedCat = findMatchingCategory(categories, categoryFilter);
        return getCategorySubTypes(matchedCat);
    }, [categories, categoryFilter, cards]);

    const filteredCards = useMemo(() => {
        return cards.filter((item) => {
            if (searchQuery.trim()) {
                const q = searchQuery.trim().toLowerCase();
                const matchSearch =
                    (item.cert_number || "").toLowerCase().includes(q) ||
                    (item.card_name || "").toLowerCase().includes(q) ||
                    (item.set_name || "").toLowerCase().includes(q) ||
                    (item.category || "").toLowerCase().includes(q) ||
                    (item.nfc_uid || "").toLowerCase().includes(q) ||
                    (item.order_no || "").toLowerCase().includes(q) ||
                    (item.collector_display || "").toLowerCase().includes(q);
                if (!matchSearch) return false;
            }

            if (categoryFilter) {
                const targetCat = findMatchingCategory(categories, categoryFilter);
                const targetNameLower = categoryFilter.trim().toLowerCase();
                const itemCatLower = (item.category || "").trim().toLowerCase();
                const subCatLower = (item.submission_category || "").trim().toLowerCase();
                const itemSubTypeUpper = (item.tcg_type || "").trim().toUpperCase();
                const allowedSubTypes = getCategorySubTypes(targetCat).map((st) =>
                    st.trim().toUpperCase()
                );

                const isCategoryMatch =
                    itemCatLower === targetNameLower ||
                    subCatLower === targetNameLower ||
                    allowedSubTypes.includes(itemSubTypeUpper);

                if (!isCategoryMatch) return false;
            }

            if (subTypeFilter) {
                if ((item.tcg_type || "").trim().toUpperCase() !== subTypeFilter.trim().toUpperCase()) {
                    return false;
                }
            }

            if (gradeStatusFilter === "GRADED" && Number(item.final_grade) <= 0) return false;
            if (gradeStatusFilter === "PENDING" && Number(item.final_grade) > 0) return false;

            if (dateRange[0] && dateRange[1]) {
                const itemDate = new Date(item.created_at);
                const startOfDay = new Date(dateRange[0]);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(dateRange[1]);
                endOfDay.setHours(23, 59, 59, 999);
                if (itemDate < startOfDay || itemDate > endOfDay) return false;
            }

            return true;
        });
    }, [
        cards,
        categories,
        searchQuery,
        categoryFilter,
        subTypeFilter,
        gradeStatusFilter,
        dateRange,
    ]);

    const handleResetFilters = () => {
        setSearchQuery("");
        setCategoryFilter("");
        setSubTypeFilter("");
        setGradeStatusFilter("");
        handleResetDate();
    };

    const hasActiveFilters = Boolean(
        searchQuery ||
        categoryFilter ||
        subTypeFilter ||
        gradeStatusFilter ||
        (dateRange[0] && dateRange[1])
    );

    const metrics = useMemo(() => {
        const totalSlabs = cards.length;
        const gradedSlabs = cards.filter((c) => Number(c.final_grade) > 0).length;
        const pendingSlabs = totalSlabs - gradedSlabs;
        const totalPoints = cards.reduce((sum, c) => sum + (Number(c.points) || 0), 0);
        return { totalSlabs, gradedSlabs, pendingSlabs, totalPoints };
    }, [cards]);

    return (
        <div className="space-y-6 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-brand-600" />
                        Manajemen Card Registry &amp; Sertifikat
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-0.5">
                        Kelola dan perbarui nilai sub-grade, foto forensik, NFC UID, poin, kategori, populasi, set, serta kolektor pemilik secara satuan.
                    </p>
                </div>

                <Link
                    href="/admin/card-registry/create"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-md transition-all self-start sm:self-auto"
                >
                    <Plus className="w-4 h-4" />
                    Tambah Kartu / Sertifikat
                </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
                    <span className="text-[11px] font-semibold text-gray-500 block">
                        Total Kartu Terdaftar
                    </span>
                    <span className="text-xl font-black text-gray-900 dark:text-white mt-1 block">
                        {metrics.totalSlabs.toLocaleString("id-ID")} Slabs
                    </span>
                </div>

                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
                    <span className="text-[11px] font-semibold text-gray-500 block">
                        Sudah Dinilai (Graded)
                    </span>
                    <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                        {metrics.gradedSlabs.toLocaleString("id-ID")} Slabs
                    </span>
                </div>

                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
                    <span className="text-[11px] font-semibold text-gray-500 block">
                        Pending Assessment
                    </span>
                    <span className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 block">
                        {metrics.pendingSlabs.toLocaleString("id-ID")} Slabs
                    </span>
                </div>

                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 shadow-xs">
                    <span className="text-[11px] font-semibold text-gray-500 block">
                        Total Akumulasi Poin
                    </span>
                    <span className="text-xl font-black text-brand-600 dark:text-brand-400 mt-1 block">
                        {metrics.totalPoints.toLocaleString("id-ID")} Pts
                    </span>
                </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="sm:col-span-2 relative">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari cert_number (ICS-TR-...), kartu, kategori, set, NFC..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:border-brand-500"
                        />
                    </div>

                    <div className="relative">
                        <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            ref={datePickerRef}
                            placeholder="Rentang Tanggal..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:border-brand-500 cursor-pointer"
                        />
                    </div>

                    <div>
                        <select
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                setSubTypeFilter("");
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none focus:border-brand-500"
                        >
                            <option value="">Semua Kategori</option>
                            {categories.map((cat) => (
                                <option key={cat.id} value={cat.name}>
                                    {cat.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <select
                            value={subTypeFilter}
                            onChange={(e) => setSubTypeFilter(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none focus:border-brand-500"
                        >
                            <option value="">Semua Sub-Tipe</option>
                            {filterSubTypeOptions.map((st) => (
                                <option key={st} value={st}>
                                    {st.replace(/_/g, " ")}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={gradeStatusFilter}
                            onChange={(e) => setGradeStatusFilter(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-semibold cursor-pointer focus:outline-none"
                        >
                            <option value="">Status Grade: Semua</option>
                            <option value="GRADED">Sudah Dinilai (Grade &gt; 0)</option>
                            <option value="PENDING">Pending Assessment (Grade 0)</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold cursor-pointer transition-colors"
                            >
                                <FilterX className="w-3.5 h-3.5" />
                                Reset Filter
                            </button>
                        )}
                    </div>

                    <span className="font-semibold text-gray-500">
                        Menampilkan {filteredCards.length} dari {cards.length} Kartu
                    </span>
                </div>

                <div className="overflow-x-auto pb-2">
                    <table className="w-full min-w-[1250px] text-left">
                        <thead className="bg-gray-50 text-gray-500 dark:bg-gray-800/60 dark:text-gray-400 font-semibold border-b border-gray-200 dark:border-gray-800">
                            <tr>
                                <th className="py-3 px-3">Cert Number &amp; Order</th>
                                <th className="py-3 px-3">Kartu &amp; Set</th>
                                <th className="py-3 px-3">Kategori / Tipe</th>
                                <th className="py-3 px-3">Kolektor Pemilik</th>
                                <th className="py-3 px-3 text-center">Grade &amp; Sub-Grades</th>
                                <th className="py-3 px-3 text-center">Pop &amp; Estimate</th>
                                <th className="py-3 px-3 text-center">Poin &amp; NFC</th>
                                <th className="py-3 px-3 text-center">Tanggal</th>
                                <th className="py-3 px-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                            {loading ? (
                                <tr>
                                    <td colSpan={9} className="py-8 text-center text-gray-400">
                                        Memuat data card_registry...
                                    </td>
                                </tr>
                            ) : filteredCards.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-8 text-center text-gray-400">
                                        Tidak ada kartu ditemukan sesuai kriteria pencarian/filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredCards.map((item) => {
                                    const thumb = resolvePreviewImage(item.front_image_url);
                                    const isPending = Number(item.final_grade) <= 0;

                                    const catKey = (item.category || item.tcg_type || "Card / TCG").trim().toLowerCase();
                                    const setKey = (item.set_name || "").trim().toLowerCase();
                                    const nameKey = (item.card_name || "").trim().toLowerCase();
                                    const itemKey = `${catKey}|${setKey}|${nameKey}`;
                                    const gradeKey = `${itemKey}|${Number(item.final_grade).toFixed(1)}`;
                                    const popSameGrade = populationMaps.sameGradeMap.get(gradeKey) || 0;
                                    const popTotal = populationMaps.totalItemMap.get(itemKey) || 0;

                                    return (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40 transition-colors"
                                        >
                                            <td className="py-3.5 px-3 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-mono font-black text-brand-600 dark:text-brand-400">
                                                        {item.cert_number}
                                                    </span>
                                                    <Link
                                                        href={`/check-ics/${encodeURIComponent(item.cert_number)}`}
                                                        target="_blank"
                                                        title="Lihat Halaman Cek Sertifikat Publik"
                                                        className="text-gray-400 hover:text-brand-600"
                                                    >
                                                        <ExternalLink className="w-3 h-3" />
                                                    </Link>
                                                </div>

                                                {item.order_no && item.submission_id ? (
                                                    <Link
                                                        href={`/admin/submissions/${item.submission_id}`}
                                                        className="inline-block mt-1 text-[11px] font-mono text-gray-500 hover:text-brand-600 hover:underline"
                                                    >
                                                        Order: #{item.order_no}
                                                    </Link>
                                                ) : (
                                                    <span className="inline-block mt-1 text-[11px] text-gray-400">
                                                        Direct Registry
                                                    </span>
                                                )}

                                                {item.is_frozen && (
                                                    <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                                        <ShieldAlert className="w-2.5 h-2.5" /> Frozen
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-3.5 px-3 max-w-[270px]">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-13 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 overflow-hidden shrink-0 flex items-center justify-center">
                                                        {thumb ? (
                                                            <img
                                                                src={thumb}
                                                                alt={item.card_name}
                                                                referrerPolicy="no-referrer"
                                                                className="w-full h-full object-cover"
                                                                onError={(e) => {
                                                                    (e.target as HTMLElement).style.display = "none";
                                                                }}
                                                            />
                                                        ) : (
                                                            <ImageIcon className="w-4 h-4 text-gray-400" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-black text-gray-900 dark:text-white truncate">
                                                            {item.card_name}
                                                        </div>
                                                        <div className="text-[11px] text-gray-600 dark:text-gray-300 truncate">
                                                            {item.set_name}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400 mt-0.5">
                                                            No: {item.card_number || "-"} • {item.language || "-"}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-3 whitespace-nowrap">
                                                <div className="font-bold text-gray-800 dark:text-gray-200">
                                                    {item.category || item.submission_category || "Card / TCG"}
                                                </div>
                                                <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-mono text-[10px] font-bold">
                                                    {(item.tcg_type || "OTHER").replace(/_/g, " ")}
                                                </span>
                                            </td>

                                            <td className="py-3.5 px-3 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white">
                                                    <User className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                                    <span>{item.collector_display || "-"}</span>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                                {isPending ? (
                                                    <span className="inline-block px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold">
                                                        Pending Assessment
                                                    </span>
                                                ) : (
                                                    <div>
                                                        <span className="inline-block px-2.5 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-200 font-black">
                                                            {item.final_grade} • {item.grade_label}
                                                        </span>
                                                        <div className="text-[10px] font-mono text-gray-500 mt-1">
                                                            C:{item.sub_centering} | Co:{item.sub_corners} | E:{item.sub_edges} |
                                                            S:{item.sub_surface}
                                                        </div>
                                                    </div>
                                                )}
                                            </td>

                                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1 font-bold text-gray-800 dark:text-gray-200">
                                                    <Layers className="w-3 h-3 text-brand-600" />
                                                    <span>
                                                        Pop: {popSameGrade} / {popTotal}
                                                    </span>
                                                </div>
                                                <div className="mt-1">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                                        <Lock className="w-2.5 h-2.5" />
                                                        Estimate: Soon
                                                    </span>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                                <div className="font-black text-amber-600 dark:text-amber-400">
                                                    {item.points.toLocaleString("id-ID")} Pts
                                                </div>
                                                <div className="text-[10px] font-mono text-gray-500 mt-0.5 flex items-center justify-center gap-1">
                                                    <Cpu className="w-3 h-3 text-emerald-500" />
                                                    {item.nfc_uid ? item.nfc_uid : "No NFC"}
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-3 text-center whitespace-nowrap text-gray-600 dark:text-gray-400">
                                                {item.created_at
                                                    ? new Date(item.created_at).toLocaleDateString("id-ID", {
                                                        day: "2-digit",
                                                        month: "short",
                                                        year: "numeric",
                                                    })
                                                    : "-"}
                                            </td>

                                            <td className="py-3.5 px-3 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Link
                                                        href={`/admin/card-registry/${item.id}/edit`}
                                                        title="Edit Kartu & Hasil Grade"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold transition-colors"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                        Edit
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteCard(item)}
                                                        title="Hapus Kartu"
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
        </div>
    );
}
