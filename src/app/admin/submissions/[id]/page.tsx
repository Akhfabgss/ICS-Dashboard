"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { WORKFLOW_STATUS_CONFIG } from "@/types/submission";
import SubmissionInvoiceModal from "@/components/submissions/SubmissionInvoiceModal";
import SubmissionCertReportModal from "@/components/submissions/SubmissionCertReportModal";
import {
    ArrowLeft,
    Edit2,
    FileText,
    Award,
    ShieldCheck,
    Layers,
    User,
    Coins,
    Cpu,
    Image as ImageIcon,
    Lock,
} from "lucide-react";

interface RegistryCardDetail {
    id: string;
    submission_id: string | null;
    collector_id: string | null;
    cert_number: string;
    card_name: string;
    set_name: string;
    card_number: string | null;
    language: string | null;
    category: string | null;
    estimated_value: number | null;
    tcg_type: string | null;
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
    is_frozen?: boolean;
    points: number;
    collector_name_resolved?: string;
}

export default function SubmissionDetailPage() {
    const params = useParams();
    const subId = params?.id as string;

    const [submission, setSubmission] = useState<any | null>(null);
    const [cards, setCards] = useState<RegistryCardDetail[]>([]);
    const [allRegistryCards, setAllRegistryCards] = useState<any[]>([]);
    const [graderName, setGraderName] = useState<string>("Belum Ditugaskan");
    const [loading, setLoading] = useState(true);

    const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
    const [isCertReportOpen, setIsCertReportOpen] = useState(false);

    useEffect(() => {
        const fetchDetail = async () => {
            if (!subId) return;
            setLoading(true);
            try {
                const [subRes, cardsRes, allCardsRes, collectorsRes, profilesRes] =
                    await Promise.all([
                        supabase.from("submissions").select("*").eq("id", subId).maybeSingle(),
                        supabase
                            .from("card_registry")
                            .select("*")
                            .eq("submission_id", subId)
                            .order("created_at", { ascending: true }),
                        supabase
                            .from("card_registry")
                            .select("category, tcg_type, set_name, card_name, final_grade, is_frozen"),
                        supabase.from("collectors").select("id, display_name, username"),
                        supabase.from("profiles").select("id, username, full_name"),
                    ]);

                setAllRegistryCards(allCardsRes.data || []);

                const collectorMap = new Map<string, string>();
                (collectorsRes.data || []).forEach((col: any) => {
                    collectorMap.set(
                        col.id,
                        col.display_name || col.username || "Kolektor"
                    );
                });

                const profileMap = new Map<string, string>();
                (profilesRes.data || []).forEach((prof: any) => {
                    profileMap.set(prof.id, prof.username || prof.full_name || "Staff");
                });

                if (subRes.data) {
                    setSubmission(subRes.data);
                    if (subRes.data.assigned_grader_id) {
                        setGraderName(
                            profileMap.get(subRes.data.assigned_grader_id) ||
                            subRes.data.assigned_grader ||
                            "Belum Ditugaskan"
                        );
                    } else if (subRes.data.assigned_grader) {
                        setGraderName(subRes.data.assigned_grader);
                    }
                } else {
                    setSubmission(null);
                }

                const mappedCards: RegistryCardDetail[] = (cardsRes.data || []).map((c: any) => ({
                    ...c,
                    category: c.category || subRes.data?.category_name || "Card / TCG",
                    estimated_value:
                        c.estimated_value !== null && c.estimated_value !== undefined
                            ? Number(c.estimated_value)
                            : null,
                    final_grade: Number(c.final_grade) || 0,
                    sub_centering: Number(c.sub_centering) || 0,
                    sub_corners: Number(c.sub_corners) || 0,
                    sub_edges: Number(c.sub_edges) || 0,
                    sub_surface: Number(c.sub_surface) || 0,
                    points: Number(c.points) || 0,
                    collector_name_resolved: c.collector_id
                        ? collectorMap.get(c.collector_id) || subRes.data?.collector_name || "-"
                        : subRes.data?.collector_name || "-",
                }));

                setCards(mappedCards);
            } catch (e) {
                console.error("Gagal mengambil detail submisi:", e);
                setSubmission(null);
            } finally {
                setLoading(false);
            }
        };

        fetchDetail();
    }, [subId]);

    const populationMaps = useMemo(() => {
        const sameGradeMap = new Map<string, number>();
        const totalItemMap = new Map<string, number>();

        allRegistryCards.forEach((c: any) => {
            if (c.is_frozen) return;
            const catKey = (c.category || c.tcg_type || "Card / TCG").trim().toLowerCase();
            const setKey = (c.set_name || "").trim().toLowerCase();
            const nameKey = (c.card_name || "").trim().toLowerCase();
            const itemKey = `${catKey}|${setKey}|${nameKey}`;
            const gradeKey = `${itemKey}|${Number(c.final_grade || 0).toFixed(1)}`;

            totalItemMap.set(itemKey, (totalItemMap.get(itemKey) || 0) + 1);
            sameGradeMap.set(gradeKey, (sameGradeMap.get(gradeKey) || 0) + 1);
        });

        return { sameGradeMap, totalItemMap };
    }, [allRegistryCards]);

    if (loading) {
        return (
            <div className="p-8 text-center text-xs text-gray-400">
                Memuat detail submisi dan daftar kartu...
            </div>
        );
    }

    if (!submission) {
        return (
            <div className="max-w-6xl mx-auto p-8 text-center space-y-4">
                <div className="text-xs text-rose-500 font-bold">
                    Data submisi tidak ditemukan.
                </div>
                <Link
                    href="/admin/submissions"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Daftar Submisi
                </Link>
            </div>
        );
    }

    const rawStatus = submission.workflow_status || submission.status || "Dalam Daftar";
    const statusConf =
        WORKFLOW_STATUS_CONFIG[rawStatus as keyof typeof WORKFLOW_STATUS_CONFIG] ||
        WORKFLOW_STATUS_CONFIG["Dalam Daftar"];

    const totalPointsAllCards = cards.reduce((sum, item) => sum + (Number(item.points) || 0), 0);
    const firstCard = cards[0];

    const printableSubmission = {
        ...submission,
        workflow_status: rawStatus,
        assigned_grader: graderName,
        cert_id: submission.cert_id || firstCard?.cert_number || "-",
        card_name:
            cards.length > 1
                ? `${firstCard?.card_name || "Item"} (+${cards.length - 1} item lainnya)`
                : firstCard?.card_name || submission.card_name || "-",
        card_set: firstCard?.set_name || submission.card_set || "-",
        category: firstCard?.category || submission.category_name || "Card / TCG",
        tcg_category: firstCard?.tcg_type || submission.category_name || "-",
        final_grade: firstCard?.final_grade ?? submission.final_grade ?? 0,
        grade_label: firstCard?.grade_label || submission.grade_label || "Pending Assessment",
        sub_grades: firstCard
            ? {
                centering: firstCard.sub_centering,
                corners: firstCard.sub_corners,
                edges: firstCard.sub_edges,
                surface: firstCard.sub_surface,
            }
            : submission.sub_grades || { centering: 0, corners: 0, edges: 0, surface: 0 },
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-12 text-xs">
            <div className="flex items-center justify-between gap-3">
                <Link
                    href="/admin/submissions"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Daftar Submisi
                </Link>
                <Link
                    href={`/admin/submissions/${submission.id}/edit`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs cursor-pointer"
                >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit &amp; Input Hasil Grading
                </Link>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 dark:border-gray-800 pb-4">
                    <div className="flex items-center gap-2.5">
                        <ShieldCheck className="w-6 h-6 text-brand-600" />
                        <div>
                            <h1 className="text-xl font-black text-gray-900 dark:text-white">
                                Order #{submission.order_no}
                            </h1>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Total Item Terdaftar:{" "}
                                <strong className="text-gray-900 dark:text-white">
                                    {cards.length} Kartu / Item
                                </strong>{" "}
                                • Total Poin:{" "}
                                <strong className="text-amber-600 dark:text-amber-400">
                                    {totalPointsAllCards.toLocaleString("id-ID")} Pts
                                </strong>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setIsInvoiceOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 cursor-pointer"
                        >
                            <FileText className="w-4 h-4 text-brand-600" />
                            Cetak Invoice
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsCertReportOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold shadow-xs cursor-pointer"
                        >
                            <Award className="w-4 h-4" />
                            Cetak Sertifikat Trifold
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                    <span className="font-semibold text-gray-500">Status Workflow Saat Ini:</span>
                    <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${statusConf.bg} ${statusConf.text} ${statusConf.border}`}
                    >
                        {rawStatus}
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 space-y-1">
                        <span className="font-bold text-gray-700 dark:text-gray-300 block mb-2">
                            Data Pemesan &amp; Pengiriman
                        </span>
                        <p className="font-bold text-gray-900 dark:text-white">
                            {submission.collector_name || "-"}
                        </p>
                        <p className="text-gray-500">Telp: {submission.phone_number || "-"}</p>
                        <p className="text-gray-500">
                            {submission.address || "Direct Lab Drop-off"}
                        </p>
                        <p className="text-gray-600 dark:text-gray-400 pt-1">
                            Kurir:{" "}
                            <strong>{submission.courier_service || submission.courier || "-"}</strong>
                        </p>
                    </div>

                    <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 space-y-1">
                        <span className="font-bold text-gray-700 dark:text-gray-300 block mb-2">
                            Layanan &amp; Penugasan
                        </span>
                        <p>
                            Kategori: <strong>{submission.category_name || "-"}</strong>
                        </p>
                        <p>
                            Channel Order: <strong>{submission.order_channel || "WhatsApp"}</strong>
                        </p>
                        <p>
                            Assigned Grader: <strong>{graderName}</strong>
                        </p>
                        <p>
                            Tanggal Order:{" "}
                            <strong>
                                {submission.created_at
                                    ? new Date(submission.created_at).toLocaleDateString("id-ID", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                    })
                                    : "-"}
                            </strong>
                        </p>
                    </div>

                    <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 space-y-1">
                        <span className="font-bold text-gray-700 dark:text-gray-300 block mb-2">
                            Rincian Pembayaran
                        </span>
                        <p>
                            DP Masuk:{" "}
                            <strong>Rp {Number(submission.dp_amount || 0).toLocaleString("id-ID")}</strong>
                        </p>
                        <p>
                            Pelunasan:{" "}
                            <strong>
                                Rp {Number(submission.repayment_amount || 0).toLocaleString("id-ID")}
                            </strong>
                        </p>
                        <p className="pt-1 border-t border-gray-100 dark:border-gray-800">
                            Total Tagihan:{" "}
                            <strong className="text-sm text-gray-900 dark:text-white">
                                Rp {Number(submission.total_price || 0).toLocaleString("id-ID")}
                            </strong>
                        </p>
                        <p>
                            Status Bayar:{" "}
                            <strong
                                className={
                                    submission.payment_status === "PAID"
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-amber-600 dark:text-amber-400"
                                }
                            >
                                {submission.payment_status || "UNPAID"}
                            </strong>
                        </p>
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-5">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
                    <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Layers className="w-5 h-5 text-brand-600" />
                        Daftar Kartu / Item dalam Order ({cards.length} Item)
                    </h2>
                    <span className="text-gray-500 font-semibold">
                        Sumber: card_registry (submission_id)
                    </span>
                </div>

                {cards.length === 0 ? (
                    <div className="p-6 text-center text-gray-400 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                        Belum ada kartu terdaftar pada submission ini.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {cards.map((item, index) => {
                            const hasFront = item.front_image_url && item.front_image_url !== "-";
                            const hasBack = item.back_image_url && item.back_image_url !== "-";

                            const catKey = (item.category || item.tcg_type || "Card / TCG")
                                .trim()
                                .toLowerCase();
                            const setKey = (item.set_name || "").trim().toLowerCase();
                            const nameKey = (item.card_name || "").trim().toLowerCase();
                            const itemKey = `${catKey}|${setKey}|${nameKey}`;
                            const gradeKey = `${itemKey}|${Number(item.final_grade).toFixed(1)}`;
                            const popSameGrade = populationMaps.sameGradeMap.get(gradeKey) || 0;
                            const popTotal = populationMaps.totalItemMap.get(itemKey) || 0;

                            return (
                                <div
                                    key={item.id}
                                    className="p-5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-800/30 space-y-4"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200/70 dark:border-gray-700/70 pb-3">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="px-2 py-0.5 rounded-md bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-black text-[10px]">
                                                    ITEM #{index + 1}
                                                </span>
                                                <span className="font-mono font-bold text-brand-600 dark:text-brand-400">
                                                    Cert: {item.cert_number}
                                                </span>
                                                <span className="px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 text-[10px] font-bold">
                                                    {item.category || "Card / TCG"}
                                                </span>
                                                <span className="px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300 font-mono text-[10px] font-bold">
                                                    {(item.tcg_type || "OTHER").replace(/_/g, " ")}
                                                </span>
                                            </div>

                                            <h3 className="text-base font-black text-gray-900 dark:text-white mt-1.5">
                                                {item.card_name}
                                            </h3>

                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-600 dark:text-gray-400 mt-1">
                                                <span>
                                                    Set / Seri: <strong>{item.set_name}</strong>
                                                </span>
                                                <span>
                                                    No. Kartu: <strong>{item.card_number || "-"}</strong>
                                                </span>
                                                <span>
                                                    Bahasa: <strong>{item.language || "-"}</strong>
                                                </span>
                                                <span>
                                                    ICS Pop:{" "}
                                                    <strong>
                                                        {popSameGrade} / {popTotal}
                                                    </strong>
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-bold">
                                                    <Lock className="w-3 h-3" />
                                                    ICS Estimate: Coming Soon
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-center">
                                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase flex items-center justify-center gap-1">
                                                    <Coins className="w-3 h-3" /> Poin
                                                </span>
                                                <span className="text-base font-black text-amber-800 dark:text-amber-200">
                                                    {item.points} Pts
                                                </span>
                                            </div>

                                            <div className="px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-center min-w-[125px]">
                                                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase block">
                                                    Final Grade
                                                </span>
                                                <span className="text-lg font-black text-purple-800 dark:text-purple-200 block leading-tight">
                                                    {item.final_grade}
                                                </span>
                                                <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400">
                                                    {item.grade_label}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-gray-700 dark:text-gray-300">
                                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
                                            <User className="w-4 h-4 text-brand-600 shrink-0" />
                                            <div>
                                                <span className="text-[10px] text-gray-400 block">
                                                    Kolektor Pemilik Item
                                                </span>
                                                <strong className="text-gray-900 dark:text-white">
                                                    {item.collector_name_resolved}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
                                            <Cpu className="w-4 h-4 text-emerald-600 shrink-0" />
                                            <div className="min-w-0">
                                                <span className="text-[10px] text-gray-400 block">
                                                    NFC Chip UID
                                                </span>
                                                <strong className="font-mono text-gray-900 dark:text-white truncate block">
                                                    {item.nfc_uid || "Belum terpasang"}
                                                </strong>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-4 gap-2.5 text-center">
                                        <div className="p-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
                                            <span className="text-[10px] text-gray-500 block">Centering</span>
                                            <span className="text-sm font-black text-gray-900 dark:text-white">
                                                {item.sub_centering}
                                            </span>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
                                            <span className="text-[10px] text-gray-500 block">Corners</span>
                                            <span className="text-sm font-black text-gray-900 dark:text-white">
                                                {item.sub_corners}
                                            </span>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
                                            <span className="text-[10px] text-gray-500 block">Edges</span>
                                            <span className="text-sm font-black text-gray-900 dark:text-white">
                                                {item.sub_edges}
                                            </span>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
                                            <span className="text-[10px] text-gray-500 block">Surface</span>
                                            <span className="text-sm font-black text-gray-900 dark:text-white">
                                                {item.sub_surface}
                                            </span>
                                        </div>
                                    </div>

                                    {(hasFront || hasBack || item.grader_notes) && (
                                        <div className="pt-2 border-t border-gray-200/60 dark:border-gray-700/60 space-y-2">
                                            {(hasFront || hasBack) && (
                                                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                                                    <span className="inline-flex items-center gap-1 font-semibold text-gray-600 dark:text-gray-400">
                                                        <ImageIcon className="w-3.5 h-3.5 text-brand-600" />
                                                        Dokumen Foto:
                                                    </span>
                                                    {hasFront && (
                                                        <a
                                                            href={item.front_image_url!}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-brand-600 hover:underline font-mono"
                                                        >
                                                            Foto Depan ↗
                                                        </a>
                                                    )}
                                                    {hasBack && (
                                                        <a
                                                            href={item.back_image_url!}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-brand-600 hover:underline font-mono"
                                                        >
                                                            Foto Belakang ↗
                                                        </a>
                                                    )}
                                                </div>
                                            )}

                                            {item.grader_notes && (
                                                <div className="p-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 text-gray-600 dark:text-gray-300">
                                                    <strong className="text-gray-800 dark:text-white block mb-0.5 text-[11px]">
                                                        Catatan Senior Grader:
                                                    </strong>
                                                    <p className="italic">{item.grader_notes}</p>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <SubmissionInvoiceModal
                submission={printableSubmission}
                isOpen={isInvoiceOpen}
                onClose={() => setIsInvoiceOpen(false)}
            />
            <SubmissionCertReportModal
                submission={printableSubmission}
                isOpen={isCertReportOpen}
                onClose={() => setIsCertReportOpen(false)}
            />
        </div>
    );
}
