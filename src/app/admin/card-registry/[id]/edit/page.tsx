"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Swal from "sweetalert2";
import {
    ServiceCategory,
    findMatchingCategory,
    getCategorySubTypes,
    getFirstSubType,
} from "@/types/product";
import { RegistrySetRecord } from "@/types/registrySet";
import CollectorSelectDropdown, {
    CollectorOption,
} from "@/components/submissions/CollectorSelectDropdown";
import SetSelectDropdown from "@/components/submissions/SetSelectDropdown";
import {
    ArrowLeft,
    Save,
    CreditCard,
    Award,
    Layers,
    Image as ImageIcon,
    ShieldCheck,
    ExternalLink,
    Lock,
} from "lucide-react";

interface SubmissionOption {
    id: string;
    order_no: string;
    collector_name: string | null;
    category_name: string | null;
}

export default function EditCardRegistryPage() {
    const params = useParams();
    const router = useRouter();
    const cardId = params?.id as string;

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [categories, setCategories] = useState<ServiceCategory[]>([]);
    const [collectorsList, setCollectorsList] = useState<CollectorOption[]>([]);
    const [setsList, setSetsList] = useState<RegistrySetRecord[]>([]);
    const [submissionsList, setSubmissionsList] = useState<SubmissionOption[]>([]);

    const [certNumber, setCertNumber] = useState("");
    const [submissionId, setSubmissionId] = useState("");
    const [collectorId, setCollectorId] = useState("");
    const [points, setPoints] = useState<number>(0);
    const [cardName, setCardName] = useState("");
    const [setName, setSetName] = useState("");
    const [cardNumber, setCardNumber] = useState("");
    const [language, setLanguage] = useState("Japanese");
    const [formCategoryName, setFormCategoryName] = useState("");
    const [tcgType, setTcgType] = useState("OTHER");

    const [subCentering, setSubCentering] = useState<number>(0);
    const [subCorners, setSubCorners] = useState<number>(0);
    const [subEdges, setSubEdges] = useState<number>(0);
    const [subSurface, setSubSurface] = useState<number>(0);
    const [finalGrade, setFinalGrade] = useState<number>(0);
    const [gradeLabel, setGradeLabel] = useState("Pending Assessment");

    const [frontImageUrl, setFrontImageUrl] = useState("");
    const [backImageUrl, setBackImageUrl] = useState("");
    const [nfcUid, setNfcUid] = useState("");
    const [graderNotes, setGraderNotes] = useState("");
    const [isEncapsulated, setIsEncapsulated] = useState(true);
    const [isFrozen, setIsFrozen] = useState(false);

    useEffect(() => {
        const loadCardDetail = async () => {
            if (!cardId) return;
            setLoading(true);
            try {
                const [cardRes, catRes, colRes, setsRes, subRes] = await Promise.all([
                    supabase.from("card_registry").select("*").eq("id", cardId).single(),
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
                        .from("registry_sets")
                        .select("*")
                        .eq("status", "Active")
                        .order("name", { ascending: true }),
                    supabase
                        .from("submissions")
                        .select("id, order_no, collector_name, category_name")
                        .order("created_at", { ascending: false })
                        .limit(500),
                ]);

                const cats = (catRes.data as ServiceCategory[]) || [];
                const subs = (subRes.data as SubmissionOption[]) || [];

                setCategories(cats);
                setSubmissionsList(subs);
                if (colRes.data) setCollectorsList(colRes.data as CollectorOption[]);
                if (setsRes.data) setSetsList(setsRes.data as RegistrySetRecord[]);

                if (cardRes.data) {
                    const item = cardRes.data;
                    setCertNumber(item.cert_number || "");
                    setSubmissionId(item.submission_id || "");
                    setCollectorId(item.collector_id || "");
                    setPoints(Number(item.points) || 0);
                    setCardName(item.card_name || "");
                    setSetName(item.set_name || "");
                    setCardNumber(item.card_number === "-" ? "" : item.card_number || "");
                    setLanguage(item.language || "Japanese");

                    const linkedSub = subs.find((s) => s.id === item.submission_id);
                    const matchedCat =
                        findMatchingCategory(cats, item.category) ||
                        findMatchingCategory(cats, linkedSub?.category_name) ||
                        cats.find((cat) =>
                            (cat.sub_types || []).some(
                                (st) => st.trim().toUpperCase() === (item.tcg_type || "").trim().toUpperCase()
                            )
                        ) ||
                        cats[0];

                    setFormCategoryName(item.category || matchedCat?.name || "");
                    setTcgType(item.tcg_type || getFirstSubType(matchedCat));
                    setSubCentering(Number(item.sub_centering) || 0);
                    setSubCorners(Number(item.sub_corners) || 0);
                    setSubEdges(Number(item.sub_edges) || 0);
                    setSubSurface(Number(item.sub_surface) || 0);
                    setFinalGrade(Number(item.final_grade) || 0);
                    setGradeLabel(item.grade_label || "Pending Assessment");
                    setFrontImageUrl(item.front_image_url === "-" ? "" : item.front_image_url || "");
                    setBackImageUrl(item.back_image_url === "-" ? "" : item.back_image_url || "");
                    setNfcUid(item.nfc_uid || "");
                    setGraderNotes(item.grader_notes || "");
                    setIsEncapsulated(Boolean(item.is_encapsulated));
                    setIsFrozen(Boolean(item.is_frozen));
                }
            } catch (err) {
                console.error("Gagal memuat detail kartu:", err);
            } finally {
                setLoading(false);
            }
        };

        loadCardDetail();
    }, [cardId]);

    const activeModalCategory = useMemo(() => {
        return findMatchingCategory(categories, formCategoryName);
    }, [categories, formCategoryName]);

    const modalSubTypeOptions = useMemo(() => {
        return getCategorySubTypes(activeModalCategory);
    }, [activeModalCategory]);

    const handleCategoryChange = (newCat: string) => {
        const matched = findMatchingCategory(categories, newCat);
        setFormCategoryName(matched ? matched.name : newCat);
        const nextOpts = getCategorySubTypes(matched);
        if (!nextOpts.some((st) => st.toLowerCase() === tcgType.toLowerCase())) {
            setTcgType(getFirstSubType(matched));
        }
    };

    const handleSubmissionLinkChange = (subIdVal: string) => {
        setSubmissionId(subIdVal);
        if (!subIdVal) return;
        const matchedSub = submissionsList.find((s) => s.id === subIdVal);
        if (matchedSub?.category_name) {
            const matchedCat = findMatchingCategory(categories, matchedSub.category_name);
            if (matchedCat) {
                handleCategoryChange(matchedCat.name);
            }
        }
    };

    const recalculateGrade = (
        centering: number,
        corners: number,
        edges: number,
        surface: number
    ) => {
        if (centering > 0 || corners > 0 || edges > 0 || surface > 0) {
            const avg = (centering + corners + edges + surface) / 4;
            const minVal = Math.min(centering, corners, edges, surface);
            const computed = Math.round(Math.min(avg, minVal + 1) * 2) / 2;

            let label = "Ungraded";
            if (computed === 10) label = "GEM MINT";
            else if (computed >= 9.5) label = "MINT+";
            else if (computed >= 9) label = "MINT";
            else if (computed >= 8) label = "NEAR MINT";
            else if (computed > 0) label = "EXCELLENT";

            setFinalGrade(computed);
            setGradeLabel(label);
        } else {
            setFinalGrade(0);
            setGradeLabel("Pending Assessment");
        }
    };

    const handleSubGradeChange = (
        field: "centering" | "corners" | "edges" | "surface",
        rawVal: string
    ) => {
        const num = parseFloat(rawVal) || 0;
        const nextC = field === "centering" ? num : subCentering;
        const nextCo = field === "corners" ? num : subCorners;
        const nextE = field === "edges" ? num : subEdges;
        const nextS = field === "surface" ? num : subSurface;

        if (field === "centering") setSubCentering(num);
        if (field === "corners") setSubCorners(num);
        if (field === "edges") setSubEdges(num);
        if (field === "surface") setSubSurface(num);

        recalculateGrade(nextC, nextCo, nextE, nextS);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanCert = certNumber.trim();
        const cleanCardName = cardName.trim();
        const cleanSetName = setName.trim();

        if (!cleanCert || !cleanCardName || !cleanSetName) {
            Swal.fire(
                "Data Belum Lengkap",
                "Nomor Sertifikat, Nama Kartu, dan Nama Set wajib diisi.",
                "warning"
            );
            return;
        }

        setSaving(true);
        try {
            const payload = {
                cert_number: cleanCert,
                submission_id: submissionId || null,
                collector_id: collectorId || null,
                points: Math.max(0, Number(points) || 0),
                card_name: cleanCardName,
                set_name: cleanSetName,
                card_number: cardNumber.trim() || "-",
                language: language || "Japanese",
                category: formCategoryName || "Card / TCG",
                tcg_type: tcgType || "OTHER",
                sub_centering: Number(subCentering) || 0,
                sub_corners: Number(subCorners) || 0,
                sub_edges: Number(subEdges) || 0,
                sub_surface: Number(subSurface) || 0,
                final_grade: Number(finalGrade) || 0,
                grade_label: gradeLabel || "Pending Assessment",
                grader_notes: graderNotes.trim() || null,
                front_image_url: frontImageUrl.trim() || "-",
                back_image_url: backImageUrl.trim() || "-",
                nfc_uid: nfcUid.trim() || null,
                is_encapsulated: isEncapsulated,
                is_frozen: isFrozen,
            };

            const { error } = await supabase
                .from("card_registry")
                .update(payload)
                .eq("id", cardId);

            if (error) {
                if (error.code === "23505") {
                    throw new Error("Nomor Sertifikat atau NFC UID sudah digunakan oleh kartu lain.");
                }
                throw error;
            }

            Swal.fire(
                "Perubahan Disimpan!",
                `Sertifikat ${cleanCert} (${cleanCardName}) berhasil diperbarui.`,
                "success"
            );
            router.push("/admin/card-registry");
        } catch (err: any) {
            Swal.fire("Gagal Menyimpan!", err.message || "Terjadi kesalahan database.", "error");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="p-8 text-center text-xs text-gray-400">
                Memuat detail kartu dari Card Registry...
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 pb-12 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/admin/card-registry"
                        className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                                Edit Kartu &amp; Sertifikat ({certNumber})
                            </h1>
                            {certNumber && (
                                <Link
                                    href={`/check-ics/${encodeURIComponent(certNumber)}`}
                                    target="_blank"
                                    title="Buka Halaman Publik Sertifikat"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 hover:underline"
                                >
                                    Cek Publik <ExternalLink className="w-3 h-3" />
                                </Link>
                            )}
                        </div>
                        <p className="text-gray-500 dark:text-gray-400 mt-0.5">
                            Perbarui 4 sub-grades, kategori, foto forensik, NFC UID, poin, set, dan relasi kolektor pemilik.
                        </p>
                    </div>
                </div>

                <div className="text-right bg-purple-100/70 dark:bg-purple-950/60 px-4 py-1.5 rounded-xl border border-purple-200 dark:border-purple-800">
                    <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 block uppercase">
                        Calculated Grade
                    </span>
                    <span className="text-sm font-black text-purple-800 dark:text-purple-200">
                        {finalGrade} - {gradeLabel}
                    </span>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-4">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-brand-600" />
                        1. Nomor Sertifikat, Relasi Order &amp; Pemilik
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Nomor Sertifikat (cert_number) *
                            </label>
                            <input
                                type="text"
                                required
                                value={certNumber}
                                onChange={(e) => setCertNumber(e.target.value)}
                                placeholder="ICS-TR-123456"
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-brand-600 dark:text-brand-400 font-mono font-black focus:outline-none focus:border-brand-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Tautkan ke Order Submission (Opsional)
                            </label>
                            <select
                                value={submissionId}
                                onChange={(e) => handleSubmissionLinkChange(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium cursor-pointer focus:outline-none focus:border-brand-500"
                            >
                                <option value="">-- Tanpa Order (Direct Registry) --</option>
                                {submissionsList.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        #{s.order_no} - {s.collector_name || "Pemesan"} ({s.category_name || "General"})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Akun Kolektor Pemilik Item (Registry &amp; Leaderboard)
                            </label>
                            <CollectorSelectDropdown
                                collectors={collectorsList}
                                value={collectorId}
                                onChange={(colId) => setCollectorId(colId)}
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Poin Item (Pts)
                            </label>
                            <input
                                type="number"
                                min="0"
                                value={points}
                                onChange={(e) => setPoints(parseInt(e.target.value, 10) || 0)}
                                placeholder="0"
                                className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-gray-800 text-amber-700 dark:text-amber-300 font-black focus:outline-none focus:border-amber-500"
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-4">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Layers className="w-4 h-4 text-brand-600" />
                        2. Identitas Kartu &amp; Seri / Set
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Nama Kartu / Item *
                            </label>
                            <input
                                type="text"
                                required
                                value={cardName}
                                onChange={(e) => setCardName(e.target.value)}
                                placeholder="e.g. Charizard 1st Edition"
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-brand-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Nama Set / Seri *
                            </label>
                            <SetSelectDropdown
                                sets={setsList}
                                categories={categories}
                                defaultCategoryName={formCategoryName}
                                defaultSubType={tcgType}
                                defaultLanguage={language}
                                value={setName}
                                onChange={(val) => setSetName(val)}
                                onSetCreated={(newSet) => setSetsList((prev) => [newSet, ...prev])}
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Nomor Kartu / Seri
                            </label>
                            <input
                                type="text"
                                value={cardNumber}
                                onChange={(e) => setCardNumber(e.target.value)}
                                placeholder="e.g. #4/102"
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium focus:outline-none focus:border-brand-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Kategori (category)
                            </label>
                            <select
                                value={formCategoryName}
                                onChange={(e) => handleCategoryChange(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none focus:border-brand-500"
                            >
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.name}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Tipe / Sub-Kategori (tcg_type)
                            </label>
                            <select
                                value={tcgType}
                                onChange={(e) => setTcgType(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold cursor-pointer focus:outline-none focus:border-brand-500"
                            >
                                {tcgType &&
                                    !modalSubTypeOptions.some(
                                        (opt) => opt.toLowerCase() === tcgType.toLowerCase()
                                    ) && <option value={tcgType}>{tcgType.replace(/_/g, " ")}</option>}
                                {modalSubTypeOptions.map((st) => (
                                    <option key={st} value={st}>
                                        {st.replace(/_/g, " ")}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Bahasa / Edisi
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
                    </div>

                    {/* ICS Estimate Dikunci (Coming Soon) */}
                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                        <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                                <Lock className="w-3.5 h-3.5 text-amber-500" />
                                ICS Estimate / Estimasi Nilai Pasar (estimated_value)
                            </label>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                                COMING SOON • LOCKED
                            </span>
                        </div>
                        <input
                            type="text"
                            disabled
                            readOnly
                            value="Coming Soon (Fitur estimasi nilai pasar masih dikunci)"
                            className="w-full px-3 py-2 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-gray-800/60 text-gray-400 dark:text-gray-500 cursor-not-allowed font-medium"
                        />
                    </div>
                </div>

                <div className="rounded-2xl border border-purple-200 dark:border-purple-900/50 bg-white dark:bg-gray-900 p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-purple-900 dark:text-purple-300 flex items-center gap-2">
                            <Award className="w-4 h-4 text-purple-600" />
                            3. Penilaian 4 Sub-Grades (Skala 1 - 10)
                        </h2>
                        <span className="text-[11px] text-gray-500">
                            Nilai akhir dihitung otomatis dari 4 sub-grade
                        </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Centering
                            </label>
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="10"
                                value={subCentering}
                                onChange={(e) => handleSubGradeChange("centering", e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/30 dark:bg-gray-800 font-black text-center text-sm text-purple-900 dark:text-purple-300 focus:outline-none focus:border-purple-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Corners
                            </label>
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="10"
                                value={subCorners}
                                onChange={(e) => handleSubGradeChange("corners", e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/30 dark:bg-gray-800 font-black text-center text-sm text-purple-900 dark:text-purple-300 focus:outline-none focus:border-purple-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Edges
                            </label>
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="10"
                                value={subEdges}
                                onChange={(e) => handleSubGradeChange("edges", e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/30 dark:bg-gray-800 font-black text-center text-sm text-purple-900 dark:text-purple-300 focus:outline-none focus:border-purple-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                Surface
                            </label>
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="10"
                                value={subSurface}
                                onChange={(e) => handleSubGradeChange("surface", e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/30 dark:bg-gray-800 font-black text-center text-sm text-purple-900 dark:text-purple-300 focus:outline-none focus:border-purple-500"
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-4">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-brand-600" />
                        4. Foto Forensik, NFC UID &amp; Status Sertifikat
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                URL Foto Depan
                            </label>
                            <input
                                type="text"
                                value={frontImageUrl}
                                onChange={(e) => setFrontImageUrl(e.target.value)}
                                placeholder="https://..."
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-[11px] focus:outline-none focus:border-brand-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                URL Foto Belakang
                            </label>
                            <input
                                type="text"
                                value={backImageUrl}
                                onChange={(e) => setBackImageUrl(e.target.value)}
                                placeholder="https://..."
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-[11px] focus:outline-none focus:border-brand-500"
                            />
                        </div>

                        <div>
                            <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                                NFC Chip UID
                            </label>
                            <input
                                type="text"
                                value={nfcUid}
                                onChange={(e) => setNfcUid(e.target.value)}
                                placeholder="e.g. 04:A1:B2:C3:D4:E5:F6"
                                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-[11px] focus:outline-none focus:border-brand-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block font-semibold mb-1 text-gray-700 dark:text-gray-300">
                            Catatan Forensik Grader (grader_notes)
                        </label>
                        <textarea
                            rows={2}
                            value={graderNotes}
                            onChange={(e) => setGraderNotes(e.target.value)}
                            placeholder="Catatan inspeksi mikroskopis (foil wear, print line, centering shift)..."
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white resize-none focus:outline-none focus:border-brand-500"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-gray-100 dark:border-gray-800">
                        <label className="inline-flex items-center gap-2 font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isEncapsulated}
                                onChange={(e) => setIsEncapsulated(e.target.checked)}
                                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                            />
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            <span>Sudah Encapsulated (Slabbed)</span>
                        </label>

                        <label className="inline-flex items-center gap-2 font-semibold text-rose-600 dark:text-rose-400 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isFrozen}
                                onChange={(e) => setIsFrozen(e.target.checked)}
                                className="rounded border-gray-300 text-rose-600 focus:ring-rose-500"
                            />
                            <span>Freeze Sertifikat (Nonaktifkan Verifikasi Publik)</span>
                        </label>
                    </div>
                </div>

                <div className="flex items-center justify-end gap-3">
                    <Link
                        href="/admin/card-registry"
                        className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-bold hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                        Batal
                    </Link>
                    <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold cursor-pointer disabled:opacity-50 shadow-md transition-all"
                    >
                        <Save className="w-4 h-4" />
                        {saving ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                </div>
            </form>
        </div>
    );
}
