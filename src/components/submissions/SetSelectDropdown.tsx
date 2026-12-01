"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import Swal from "sweetalert2";
import { RegistrySetRecord, generateSetSlug } from "@/types/registrySet";
import {
    ServiceCategory,
    findMatchingCategory,
    getCategorySubTypes,
    getFirstSubType,
} from "@/types/product";
import {
    Search,
    ChevronDown,
    Plus,
    Layers,
    X,
    Check,
    Hash,
} from "lucide-react";

interface SetSelectDropdownProps {
    sets: RegistrySetRecord[];
    categories?: ServiceCategory[];
    defaultCategoryName?: string;
    defaultSubType?: string;
    defaultLanguage?: string;
    value: string;
    onChange: (setName: string) => void;
    onSetCreated?: (newSet: RegistrySetRecord) => void;
    placeholder?: string;
}

export default function SetSelectDropdown({
    sets,
    categories = [],
    defaultCategoryName = "",
    defaultSubType = "OTHER",
    defaultLanguage = "Japanese",
    value,
    onChange,
    onSetCreated,
    placeholder = "Cari atau pilih Nama Set / Seri...",
}: SetSelectDropdownProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const containerRef = useRef<HTMLDivElement>(null);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [savingSet, setSavingSet] = useState(false);

    const [newName, setNewName] = useState("");
    const [newSlug, setNewSlug] = useState("");
    const [newCategoryName, setNewCategoryName] = useState(defaultCategoryName);
    const [newSubType, setNewSubType] = useState(defaultSubType || "OTHER");
    const [newLanguage, setNewLanguage] = useState(defaultLanguage || "Japanese");
    const [newReleaseYear, setNewReleaseYear] = useState<string>(
        String(new Date().getFullYear())
    );
    const [newTotalCardsInSet, setNewTotalCardsInSet] = useState<number>(40);
    const [newBannerUrl, setNewBannerUrl] = useState("");
    const [newDescription, setNewDescription] = useState("");

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const selectedSetObj = useMemo(() => {
        if (!value) return null;
        const lowerVal = value.trim().toLowerCase();
        return (
            sets.find(
                (s) =>
                    s.name.trim().toLowerCase() === lowerVal ||
                    s.slug.trim().toLowerCase() === lowerVal
            ) || null
        );
    }, [sets, value]);

    const filteredSets = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return sets;
        return sets.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                s.slug.toLowerCase().includes(q) ||
                (s.sub_type || "").toLowerCase().includes(q) ||
                (s.language || "").toLowerCase().includes(q)
        );
    }, [sets, searchTerm]);

    const activeModalCatObj = useMemo(() => {
        return findMatchingCategory(categories, newCategoryName);
    }, [categories, newCategoryName]);

    const modalSubTypeOptions = useMemo(() => {
        return getCategorySubTypes(activeModalCatObj);
    }, [activeModalCatObj]);

    const handleOpenCreateModal = (prefillName?: string) => {
        setIsOpen(false);
        const initialTitle = (prefillName ?? searchTerm ?? "").trim();
        const matchedCat =
            findMatchingCategory(categories, defaultCategoryName) || categories[0];

        setNewName(initialTitle);
        setNewSlug(generateSetSlug(initialTitle));
        setNewCategoryName(matchedCat?.name || defaultCategoryName || "");
        setNewSubType(defaultSubType || getFirstSubType(matchedCat));
        setNewLanguage(defaultLanguage || "Japanese");
        setNewReleaseYear(String(new Date().getFullYear()));
        setNewTotalCardsInSet(40);
        setNewBannerUrl("");
        setNewDescription("");
        setIsModalOpen(true);
    };

    const handleModalCategoryChange = (catName: string) => {
        const matched = findMatchingCategory(categories, catName);
        setNewCategoryName(matched ? matched.name : catName);
        const opts = getCategorySubTypes(matched);
        if (!opts.some((o) => o.toLowerCase() === newSubType.toLowerCase())) {
            setNewSubType(getFirstSubType(matched));
        }
    };

    const handleCreateSetSubmit = async () => {
        if (savingSet) return;
        const cleanName = newName.trim();
        const cleanSlug = generateSetSlug(newSlug || cleanName);

        if (!cleanName || !cleanSlug) {
            Swal.fire("Data Belum Lengkap", "Nama Set wajib diisi.", "warning");
            return;
        }

        setSavingSet(true);
        try {
            const payload = {
                name: cleanName,
                slug: cleanSlug,
                category_name: newCategoryName.trim() || null,
                sub_type: newSubType.trim() || "OTHER",
                language: newLanguage.trim() || "Japanese",
                release_year: newReleaseYear ? parseInt(newReleaseYear, 10) : null,
                total_cards_in_set: Math.max(0, Number(newTotalCardsInSet) || 0),
                banner_image_url: newBannerUrl.trim() || null,
                description: newDescription.trim() || null,
                status: "Active",
            };

            const { data, error } = await supabase
                .from("registry_sets")
                .insert(payload)
                .select("*")
                .single();

            if (error) {
                if (error.code === "23505") {
                    throw new Error("Set dengan nama/slug tersebut sudah ada.");
                }
                throw error;
            }

            const createdRecord = data as RegistrySetRecord;
            if (onSetCreated) {
                onSetCreated(createdRecord);
            }
            onChange(createdRecord.name);
            setSearchTerm("");
            setIsModalOpen(false);

            Swal.fire(
                "Set Baru Tersimpan!",
                `"${createdRecord.name}" (${createdRecord.total_cards_in_set} kartu/set) ditambahkan dan dipilih.`,
                "success"
            );
        } catch (err: any) {
            Swal.fire("Gagal Menambah Set", err.message || "Terjadi kesalahan.", "error");
        } finally {
            setSavingSet(false);
        }
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand-500 cursor-pointer"
            >
                <div className="min-w-0 flex-1 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-brand-600 shrink-0" />
                    {value ? (
                        <div className="truncate flex items-center gap-2">
                            <span className="font-bold text-gray-900 dark:text-white truncate">
                                {value}
                            </span>
                            {selectedSetObj && selectedSetObj.total_cards_in_set > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 shrink-0">
                                    {selectedSetObj.total_cards_in_set} kartu/set
                                </span>
                            )}
                        </div>
                    ) : (
                        <span className="text-gray-400 truncate">{placeholder}</span>
                    )}
                </div>
                <ChevronDown
                    className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""
                        }`}
                />
            </button>

            {isOpen && (
                <div className="absolute z-40 mt-1.5 w-full rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl overflow-hidden">
                    <div className="p-2.5 border-b border-gray-100 dark:border-gray-800 space-y-2">
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                autoFocus
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                    }
                                }}
                                placeholder="Ketik nama set atau seri..."
                                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-xs focus:outline-none focus:border-brand-500"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => handleOpenCreateModal(searchTerm)}
                            className="w-full px-3 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 dark:bg-brand-950/50 dark:hover:bg-brand-950/80 text-brand-700 dark:text-brand-300 font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            {searchTerm.trim()
                                ? `Tambah Set Baru "${searchTerm.trim()}"`
                                : "Tambah Set / Seri Baru..."}
                        </button>
                    </div>

                    <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
                        {filteredSets.length === 0 ? (
                            <div className="p-4 text-center text-gray-400 space-y-2">
                                <p>Set &ldquo;{searchTerm}&rdquo; belum terdaftar.</p>
                                <button
                                    type="button"
                                    onClick={() => handleOpenCreateModal(searchTerm)}
                                    className="inline-flex items-center gap-1 text-brand-600 font-bold hover:underline cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Buat Set Sekarang
                                </button>
                            </div>
                        ) : (
                            filteredSets.map((s) => {
                                const isSelected =
                                    value.trim().toLowerCase() === s.name.trim().toLowerCase();
                                return (
                                    <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => {
                                            onChange(s.name);
                                            setSearchTerm("");
                                            setIsOpen(false);
                                        }}
                                        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors cursor-pointer ${isSelected ? "bg-brand-50/60 dark:bg-brand-950/30" : ""
                                            }`}
                                    >
                                        <div className="min-w-0">
                                            <div className="font-bold text-gray-900 dark:text-white truncate">
                                                {s.name}
                                            </div>
                                            <div className="text-[11px] text-gray-500 flex items-center gap-2 mt-0.5">
                                                <span>{(s.sub_type || "OTHER").replace(/_/g, " ")}</span>
                                                <span>•</span>
                                                <span>{s.language || "-"}</span>
                                                {s.release_year && (
                                                    <>
                                                        <span>•</span>
                                                        <span>{s.release_year}</span>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            {s.total_cards_in_set > 0 && (
                                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                                                    <Hash className="w-2.5 h-2.5" />
                                                    {s.total_cards_in_set}
                                                </span>
                                            )}
                                            {isSelected && <Check className="w-4 h-4 text-brand-600" />}
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* Pop-up Modal Tambah Set Baru (menggunakan div, bukan <form> agar tidak nested) */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
                    <div className="w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4 my-8">
                        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
                            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                <Layers className="w-5 h-5 text-brand-600" />
                                Tambah Set / Seri Baru
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-3.5">
                            <div>
                                <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                    Nama Set / Seri *
                                </label>
                                <input
                                    type="text"
                                    value={newName}
                                    onChange={(e) => {
                                        setNewName(e.target.value);
                                        setNewSlug(generateSetSlug(e.target.value));
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            handleCreateSetSubmit();
                                        }
                                    }}
                                    placeholder="Contoh: SV10 Destined Rivals"
                                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-brand-500"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                        Target Total Kartu (1 Set Selesai) *
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={newTotalCardsInSet}
                                        onChange={(e) =>
                                            setNewTotalCardsInSet(parseInt(e.target.value, 10) || 0)
                                        }
                                        placeholder="Contoh: 40"
                                        className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-gray-800 text-amber-700 dark:text-amber-300 font-black focus:outline-none focus:border-amber-500"
                                    />
                                </div>

                                <div>
                                    <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                        Tahun Rilis
                                    </label>
                                    <input
                                        type="number"
                                        min="1900"
                                        max="2100"
                                        value={newReleaseYear}
                                        onChange={(e) => setNewReleaseYear(e.target.value)}
                                        placeholder="2026"
                                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-brand-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {categories.length > 0 && (
                                    <div>
                                        <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                            Kategori Layanan
                                        </label>
                                        <select
                                            value={newCategoryName}
                                            onChange={(e) => handleModalCategoryChange(e.target.value)}
                                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none"
                                        >
                                            {categories.map((c) => (
                                                <option key={c.id} value={c.name}>
                                                    {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                        Sub-Tipe / Franchise
                                    </label>
                                    <select
                                        value={newSubType}
                                        onChange={(e) => setNewSubType(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none"
                                    >
                                        {newSubType &&
                                            !modalSubTypeOptions.some(
                                                (o) => o.toLowerCase() === newSubType.toLowerCase()
                                            ) && (
                                                <option value={newSubType}>
                                                    {newSubType.replace(/_/g, " ")}
                                                </option>
                                            )}
                                        {modalSubTypeOptions.map((st) => (
                                            <option key={st} value={st}>
                                                {st.replace(/_/g, " ")}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                        Bahasa / Edisi
                                    </label>
                                    <select
                                        value={newLanguage}
                                        onChange={(e) => setNewLanguage(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium cursor-pointer focus:outline-none"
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
                                        URL Banner / Cover (Opsional)
                                    </label>
                                    <input
                                        type="text"
                                        value={newBannerUrl}
                                        onChange={(e) => setNewBannerUrl(e.target.value)}
                                        placeholder="https://..."
                                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-[11px] focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                    Deskripsi Singkat (Opsional)
                                </label>
                                <textarea
                                    rows={2}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    placeholder="Catatan set atau informasi seri..."
                                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white resize-none focus:outline-none"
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
                                    type="button"
                                    disabled={savingSet}
                                    onClick={handleCreateSetSubmit}
                                    className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold cursor-pointer disabled:opacity-50"
                                >
                                    {savingSet ? "Menyimpan..." : "Simpan & Pilih Set"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}