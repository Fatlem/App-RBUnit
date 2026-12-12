"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Sparkles,
  FileSpreadsheet,
  Printer,
  FileText,
  Upload,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Save,
  AlertTriangle,
  Quote,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  CloudDownload,
} from "lucide-react";
import type {
  AssessmentDetail,
  AssessmentScore,
  DocumentType,
  RubricPillar,
} from "@/lib/types";
import {
  calculatePillarScores,
  calculateWeightedOverallScore,
  formatBytes,
  getDocTypeLabel,
  getPredicate,
  getStatusMeta,
  toScale4,
} from "@/lib/rubric-utils";

interface AssessmentWorkspaceProps {
  initialAssessment: AssessmentDetail;
  pillars: RubricPillar[];
  hasGeminiKey: boolean;
  geminiModel: string;
}

export function AssessmentWorkspace({
  initialAssessment,
  pillars,
  hasGeminiKey,
  geminiModel,
}: AssessmentWorkspaceProps) {
  const [assessment, setAssessment] =
    React.useState<AssessmentDetail>(initialAssessment);
  const [selectedDocId, setSelectedDocId] = React.useState<string>(
    initialAssessment.documents[0]?.id || "summary"
  );
  const [evaluatorName, setEvaluatorName] = React.useState(
    initialAssessment.evaluator_name || "Tim Evaluator RB Kemenko Bidang Pangan"
  );
  const [evaluatorNotes, setEvaluatorNotes] = React.useState(
    initialAssessment.evaluator_notes || ""
  );
  const [localScores, setLocalScores] = React.useState<
    Record<string, { score: number | null; note: string }>
  >(() => {
    const map: Record<string, { score: number | null; note: string }> = {};
    for (const s of initialAssessment.scores) {
      map[s.criterion_id] = {
        score: s.evaluator_score ?? s.ai_score,
        note: s.evaluator_note || "",
      };
    }
    return map;
  });

  const [expandedGuides, setExpandedGuides] = React.useState<
    Record<string, boolean>
  >({});
  const [analyzing, setAnalyzing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [syncingDrive, setSyncingDrive] = React.useState(false);
  const [drivePanelOpen, setDrivePanelOpen] = React.useState(false);
  const [customDriveUrl, setCustomDriveUrl] = React.useState("");
  const [uploadDocType, setUploadDocType] =
    React.useState<DocumentType>("bukti_dukung");
  const [bannerMessage, setBannerMessage] = React.useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Sync localScores when AI analysis refreshes assessment
  const syncScoresFromDetail = (detail: AssessmentDetail) => {
    setAssessment(detail);
    const next: Record<string, { score: number | null; note: string }> = {};
    for (const s of detail.scores) {
      next[s.criterion_id] = {
        score: s.evaluator_score ?? s.ai_score,
        note: s.evaluator_note || "",
      };
    }
    setLocalScores(next);
    if (detail.evaluator_name) setEvaluatorName(detail.evaluator_name);
    if (detail.evaluator_notes !== undefined)
      setEvaluatorNotes(detail.evaluator_notes);
  };

  // Build virtual merged scores for live weighted calculation
  const liveMergedScores: AssessmentScore[] = React.useMemo(() => {
    return assessment.scores.map((s) => ({
      ...s,
      evaluator_score: localScores[s.criterion_id]?.score ?? s.evaluator_score,
      evaluator_note: localScores[s.criterion_id]?.note ?? s.evaluator_note,
    }));
  }, [assessment.scores, localScores]);

  const liveFinalScore = React.useMemo(
    () => calculateWeightedOverallScore(pillars, liveMergedScores, "evaluator"),
    [pillars, liveMergedScores]
  );

  const livePillarScores = React.useMemo(
    () => calculatePillarScores(pillars, liveMergedScores, "evaluator"),
    [pillars, liveMergedScores]
  );

  const predicate = getPredicate(liveFinalScore ?? assessment.ai_overall_score);
  const statusMeta = getStatusMeta(assessment.status);

  const selectedDoc = assessment.documents.find((d) => d.id === selectedDocId);

  const detectedDriveUrls = React.useMemo(() => {
    const text = [
      assessment.action_plan_summary,
      assessment.outcome_summary,
      ...assessment.documents.map((d) => d.extracted_text),
    ].join("\n");
    const matches =
      text.match(
        /https?:\/\/(?:drive\.google\.com|docs\.google\.com)\/[^\s)\]"'<>]+/gi
      ) || [];
    return Array.from(new Set(matches.map((u) => u.replace(/[.,;]+$/, ""))));
  }, [assessment]);

  async function handleRunAnalysis(preferHeuristic = false) {
    setAnalyzing(true);
    setBannerMessage(null);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          preferHeuristic ? { mode: "heuristic" } : {}
        ),
      });
      const data = (await res.json()) as {
        assessment?: AssessmentDetail;
        mode?: string;
        warning?: string | null;
        error?: string;
      };
      if (!res.ok || !data.assessment) {
        throw new Error(data.error || "Gagal menjalankan analisis.");
      }
      syncScoresFromDetail(data.assessment);
      setBannerMessage({
        type: data.warning ? "warning" : "success",
        text: data.warning
          ? data.warning
          : data.mode === "gemini"
            ? `Analisis Gemini AI (${geminiModel}) selesai. Silakan tinjau atau sesuaikan skor tiap kriteria.`
            : "Analisis rubrik otomatis selesai. Silakan tinjau bukti dukung dan sesuaikan skor evaluator.",
      });
    } catch (err) {
      setBannerMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menganalisis dokumen.",
      });
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSaveReview(finalize: boolean) {
    if (
      finalize &&
      !window.confirm(
        "Finalisasi dan sahkan hasil penilaian RB Tematik ini? Skor final akan ditetapkan menjadi skor resmi."
      )
    ) {
      return;
    }

    setSaving(true);
    setBannerMessage(null);
    try {
      const scoresPayload = assessment.scores.map((s) => ({
        criterion_id: s.criterion_id,
        evaluator_score: localScores[s.criterion_id]?.score ?? null,
        evaluator_note: localScores[s.criterion_id]?.note || "",
      }));

      const res = await fetch(`/api/assessments/${assessment.id}/review`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          evaluator_name: evaluatorName,
          evaluator_notes: evaluatorNotes,
          finalize,
          scores: scoresPayload,
        }),
      });
      const data = (await res.json()) as {
        assessment?: AssessmentDetail;
        error?: string;
      };
      if (!res.ok || !data.assessment) {
        throw new Error(data.error || "Gagal menyimpan review.");
      }
      syncScoresFromDetail(data.assessment);
      setBannerMessage({
        type: "success",
        text: finalize
          ? "Penilaian berhasil difinalisasi dan disahkan!"
          : "Draft hasil review evaluator berhasil disimpan.",
      });
    } catch (err) {
      setBannerMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan review.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadMore(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setBannerMessage(null);
    try {
      const fd = new FormData();
      fd.append("doc_type", uploadDocType);
      for (const f of Array.from(files)) {
        fd.append("files", f);
      }
      const res = await fetch(`/api/assessments/${assessment.id}/documents`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        uploaded?: Array<{ id: string }>;
        skipped?: string[];
        zipExtractedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengunggah file.");
      }
      const detailRes = await fetch(`/api/assessments/${assessment.id}`);
      const detailData = (await detailRes.json()) as {
        assessment: AssessmentDetail;
      };
      setAssessment(detailData.assessment);
      if (data.uploaded?.[0]?.id) {
        setSelectedDocId(data.uploaded[0].id);
      }
      const countAdded = data.uploaded?.length ?? files.length;
      const skipNote =
        data.skipped && data.skipped.length > 0
          ? ` (${data.skipped.length} dilewati: ${data.skipped.slice(0, 3).join(", ")})`
          : "";
      setBannerMessage({
        type: "success",
        text: `${countAdded} dokumen berhasil diunggah & diekstrak${
          data.zipExtractedCount ? ` (termasuk ${data.zipExtractedCount} file dari arsip ZIP)` : ""
        }${skipNote}. Klik tombol Analisis di atas bila ingin memperbarui skor awal.`,
      });
    } catch (err) {
      setBannerMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mengunggah dokumen.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSyncDrive() {
    setSyncingDrive(true);
    setBannerMessage(null);
    try {
      const urlsPayload = customDriveUrl.trim()
        ? [customDriveUrl.trim()]
        : undefined;
      const res = await fetch(`/api/assessments/${assessment.id}/sync-drive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urls: urlsPayload,
          doc_type: "bukti_dukung",
        }),
      });
      const data = (await res.json()) as {
        assessment?: AssessmentDetail;
        addedCount?: number;
        addedNames?: string[];
        skippedExisting?: string[];
        failedUrls?: Array<{ url: string; reason: string; isPrivate: boolean }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Gagal menarik file dari Google Drive.");
      }
      if (data.assessment) {
        setAssessment(data.assessment);
        if (data.addedNames && data.addedNames.length > 0) {
          const newest = data.assessment.documents.find((d) =>
            data.addedNames!.includes(d.original_name)
          );
          if (newest) setSelectedDocId(newest.id);
        }
      }
      setCustomDriveUrl("");

      if ((data.addedCount ?? 0) > 0) {
        const failInfo =
          data.failedUrls && data.failedUrls.length > 0
            ? ` Sebagian tautan gagal/privat: ${data.failedUrls[0].reason}`
            : "";
        setBannerMessage({
          type: data.failedUrls?.length ? "warning" : "success",
          text: `Berhasil menarik & mengekstrak ${data.addedCount} file bukti dukung dari Google Drive.${failInfo}`,
        });
      } else if (data.failedUrls && data.failedUrls.length > 0) {
        setBannerMessage({
          type: "warning",
          text: `Belum ada file yang berhasil ditarik: ${data.failedUrls
            .map((f) => f.reason)
            .join(" | ")}`,
        });
      } else {
        setBannerMessage({
          type: "success",
          text: `Semua file dari tautan Drive sudah ada di daftar dokumen (${
            data.skippedExisting?.length || 0
          } file dilewati).`,
        });
      }
    } catch (err) {
      setBannerMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal menarik bukti dukung dari Google Drive.",
      });
    } finally {
      setSyncingDrive(false);
    }
  }

  async function handleDeleteDoc(docId: string, name: string) {
    if (!window.confirm(`Hapus dokumen "${name}"?`)) return;
    const res = await fetch(
      `/api/assessments/${assessment.id}/documents?docId=${encodeURIComponent(
        docId
      )}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      const detailRes = await fetch(`/api/assessments/${assessment.id}`);
      const detailData = (await detailRes.json()) as {
        assessment: AssessmentDetail;
      };
      setAssessment(detailData.assessment);
      if (selectedDocId === docId) {
        setSelectedDocId(detailData.assessment.documents[0]?.id || "summary");
      }
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <Link
              href="/"
              className="mt-0.5 p-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {assessment.period_quarter} {assessment.period_year}
                </span>
                {assessment.analysis_mode && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                    Mesin:{" "}
                    {assessment.analysis_mode === "gemini"
                      ? "Gemini AI"
                      : "Rubrik Rule-Based"}
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                {assessment.title}
              </h1>
              <p className="text-xs text-slate-600">
                <strong>Unit Kerja:</strong> {assessment.unit_name} &nbsp;•&nbsp;{" "}
                <strong>Tematik RB:</strong> {assessment.thematic_name}
              </p>
            </div>
          </div>

          {/* Score Badge + Action Toolbar */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Skor Awal
                </p>
                <p className="text-base font-bold text-slate-700 tabular-nums">
                  {assessment.ai_overall_score !== null
                    ? assessment.ai_overall_score.toFixed(1)
                    : "-"}
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Skor Final
                </p>
                <p className="text-xl font-extrabold text-emerald-800 tabular-nums">
                  {liveFinalScore !== null ? liveFinalScore.toFixed(1) : "-"}{" "}
                  {liveFinalScore !== null && (
                    <span className="text-xs font-semibold text-slate-500">
                      ({toScale4(liveFinalScore)?.toFixed(2)}/4)
                    </span>
                  )}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border ${predicate.badgeClass}`}
              >
                {predicate.code}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={analyzing}
                onClick={() => handleRunAnalysis(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 shadow-xs disabled:opacity-50"
              >
                {analyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                )}
                {hasGeminiKey
                  ? "Analisis Gemini AI"
                  : "Analisis Rubrik Otomatis"}
              </button>

              <a
                href={`/api/export/excel?id=${assessment.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                Excel (LKE)
              </a>

              <Link
                href={`/assessments/${assessment.id}/report`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                Cetak / PDF (LHE)
              </Link>
            </div>
          </div>
        </div>

        {/* Pillar Progress Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {livePillarScores.map((ps) => (
            <div
              key={ps.pillarId}
              className="rounded-lg bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-emerald-800">
                  {ps.code} • Bobot {ps.weight}%
                </p>
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {ps.name}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-base font-extrabold text-slate-900 tabular-nums block">
                  {ps.score !== null ? ps.score.toFixed(1) : "-"}
                </span>
                {ps.score !== null && (
                  <span className="text-[10px] text-slate-500 tabular-nums">
                    ({toScale4(ps.score)?.toFixed(2)} / 4)
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {bannerMessage && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            bannerMessage.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : bannerMessage.type === "warning"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{bannerMessage.text}</span>
        </div>
      )}

      {/* Split View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Documents & Evidence Viewer */}
        <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-20">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Dokumen & Bukti Dukung ({assessment.documents.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Pilih file untuk memeriksa teks atau bukti dukungnya
                </p>
              </div>
            </div>

            {/* Quick Upload Bar */}
            <div className="p-3 border-b border-slate-200 bg-slate-50/40 flex flex-wrap items-center gap-2">
              <select
                value={uploadDocType}
                onChange={(e) =>
                  setUploadDocType(e.target.value as DocumentType)
                }
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="rencana_aksi">Dokumen Rencana Aksi</option>
                <option value="laporan_hasil">Laporan Hasil / Capaian</option>
                <option value="bukti_dukung">Bukti Dukung</option>
              </select>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                Tambah File / ZIP
              </button>
              <button
                type="button"
                onClick={() => setDrivePanelOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-sky-300 text-sky-800 hover:bg-sky-50"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                Tarik Link Drive
                {detectedDriveUrls.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-900 text-[10px]">
                    {detectedDriveUrls.length}
                  </span>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.xlsx,.zip,.csv,.txt,.md,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => handleUploadMore(e.target.files)}
              />
            </div>

            {drivePanelOpen && (
              <div className="p-3.5 border-b border-slate-200 bg-sky-50/70 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sky-950">
                    Tarik File dari Google Drive (Akses Publik)
                  </span>
                </div>
                {detectedDriveUrls.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] text-slate-600">
                      Link Drive terdeteksi dari dokumen:
                    </p>
                    <ul className="space-y-0.5 max-h-20 overflow-y-auto">
                      {detectedDriveUrls.map((u, i) => (
                        <li key={i} className="truncate text-[11px] text-sky-800">
                          •{" "}
                          <a
                            href={u}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            {u}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <input
                  type="url"
                  value={customDriveUrl}
                  onChange={(e) => setCustomDriveUrl(e.target.value)}
                  placeholder={
                    detectedDriveUrls.length > 0
                      ? "Opsional: tempel link Drive lain (kosongkan untuk tarik link di atas)"
                      : "Tempel URL folder/file Google Drive..."
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500">
                    Untuk folder privat, unduh folder sebagai <code>.zip</code>{" "}
                    lalu unggah via <strong>Tambah File / ZIP</strong>.
                  </span>
                  <button
                    type="button"
                    disabled={syncingDrive}
                    onClick={handleSyncDrive}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-bold shrink-0 disabled:opacity-50"
                  >
                    {syncingDrive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudDownload className="w-3.5 h-3.5" />
                    )}
                    {syncingDrive ? "Menarik File..." : "Tarik Sekarang"}
                  </button>
                </div>
              </div>
            )}

            {/* Document List */}
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedDocId("summary")}
                className={`w-full text-left px-4 py-2.5 text-xs flex items-center justify-between transition-colors ${
                  selectedDocId === "summary"
                    ? "bg-emerald-50/90 text-emerald-900 font-semibold"
                    : "hover:bg-slate-50 text-slate-700"
                }`}
              >
                <span>Ringkasan Pengajuan & Target Tematik</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700">
                  Metadata
                </span>
              </button>

              {assessment.documents.map((doc) => {
                const isSelected = selectedDocId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? "bg-emerald-50/90" : "hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDocId(doc.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span
                          className={`text-xs truncate ${
                            isSelected
                              ? "font-bold text-emerald-900"
                              : "font-medium text-slate-800"
                          }`}
                        >
                          {doc.original_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                        <span className="font-semibold text-emerald-700">
                          {getDocTypeLabel(doc.doc_type)}
                        </span>
                        <span>• {formatBytes(doc.file_size)}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={`/api/assessments/${assessment.id}/documents/${doc.id}/file`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded text-slate-500 hover:text-emerald-700 hover:bg-white"
                        title="Buka / Unduh File Asli"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id, doc.original_name)}
                        className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-white"
                        title="Hapus Dokumen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Content Preview */}
            <div className="border-t border-slate-200 p-4 bg-slate-50/60">
              {selectedDocId === "summary" || !selectedDoc ? (
                <div className="space-y-3 text-xs leading-relaxed">
                  <div>
                    <p className="font-bold text-slate-800">
                      Ringkasan Rencana Aksi (Pengusul):
                    </p>
                    <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                      {assessment.action_plan_summary ||
                        "(Belum diisi manual — lihat isi dokumen terlampir)"}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-200">
                    <p className="font-bold text-slate-800">
                      Ringkasan Hasil / Capaian:
                    </p>
                    <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                      {assessment.outcome_summary ||
                        "(Belum diisi manual — lihat laporan hasil terlampir)"}
                    </p>
                  </div>
                  {assessment.thematic && (
                    <div className="pt-2 border-t border-slate-200">
                      <p className="font-bold text-emerald-800">
                        Outcome Tematik yang Diharapkan:
                      </p>
                      <p className="mt-1 text-slate-700">
                        {assessment.thematic.expected_outcomes}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {selectedDoc.original_name}
                    </span>
                    <a
                      href={`/api/assessments/${assessment.id}/documents/${selectedDoc.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-emerald-700 hover:underline shrink-0"
                    >
                      Buka File Asli →
                    </a>
                  </div>
                  {selectedDoc.notes && (
                    <p className="text-[11px] text-slate-500 italic">
                      {selectedDoc.notes}
                    </p>
                  )}
                  {selectedDoc.mime_type.startsWith("image/") ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/assessments/${assessment.id}/documents/${selectedDoc.id}/file`}
                        alt={selectedDoc.original_name}
                        className="max-h-[420px] w-full object-contain rounded"
                      />
                    </div>
                  ) : (
                    <pre className="max-h-[460px] overflow-y-auto rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
                      {selectedDoc.extracted_text ||
                        "(Tidak ada teks terekstrak. Silakan klik 'Buka File Asli' untuk melihat file.)"}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Rubric Evaluation & Manual Review */}
        <div className="xl:col-span-7 space-y-5">
          {/* Executive Summary Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Ringkasan Eksekutif Penilaian
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {assessment.ai_executive_summary ||
                "Belum ada ringkasan analisis. Klik tombol 'Analisis Rubrik Otomatis' atau 'Analisis Gemini AI' di atas untuk menghasilkan evaluasi awal dari dokumen yang diunggah, atau langsung isi skor manual pada kriteria di bawah."}
            </p>
          </div>

          {/* Criteria per Pillar */}
          {pillars.map((pillar) => (
            <div
              key={pillar.id}
              className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-emerald-950 text-white flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Pilar {pillar.code} • Bobot {pillar.weight}%
                  </span>
                  <h3 className="text-sm font-bold">{pillar.name}</h3>
                </div>
              </div>

              <div className="divide-y divide-slate-200">
                {pillar.criteria.map((criterion) => {
                  const scoreRow = assessment.scores.find(
                    (s) => s.criterion_id === criterion.id
                  );
                  const currentVal = localScores[criterion.id]?.score ?? null;
                  const currentNote = localScores[criterion.id]?.note ?? "";
                  const aiScore = scoreRow?.ai_score ?? null;
                  const isOverridden =
                    aiScore !== null &&
                    currentVal !== null &&
                    Math.abs(aiScore - currentVal) > 0.01;
                  const guideOpen = Boolean(expandedGuides[criterion.id]);

                  return (
                    <div key={criterion.id} className="p-5 space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-xs font-bold">
                              {criterion.code}
                            </span>
                            <h4 className="text-sm font-bold text-slate-900">
                              {criterion.name}
                            </h4>
                            <span className="text-xs font-semibold text-slate-500">
                              (Bobot {criterion.weight}%)
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {criterion.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGuides((prev) => ({
                              ...prev,
                              [criterion.id]: !guideOpen,
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 shrink-0"
                        >
                          Panduan Rubrik
                          {guideOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {guideOpen && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                          {criterion.levels.map((lvl, i) => (
                            <div
                              key={i}
                              className="p-2 rounded bg-white border border-slate-200/80"
                            >
                              <p className="font-bold text-slate-800">
                                {lvl.label} ({lvl.min}–{lvl.max})
                              </p>
                              <p className="text-slate-600 mt-0.5">
                                {lvl.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* AI / Automated Findings */}
                      {scoreRow && scoreRow.ai_score !== null && (
                        <div className="rounded-lg bg-sky-50/70 border border-sky-200/80 p-3.5 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sky-900">
                              Analisis Awal Sistem / AI
                            </span>
                            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold tabular-nums">
                              Skor Awal: {scoreRow.ai_score}
                            </span>
                          </div>
                          <p className="text-slate-800 leading-relaxed">
                            {scoreRow.ai_reasoning}
                          </p>

                          {scoreRow.ai_evidence_quotes.length > 0 && (
                            <div className="space-y-1 pt-1">
                              <p className="text-[11px] font-semibold text-sky-900 flex items-center gap-1">
                                <Quote className="w-3 h-3" />
                                Kutipan Bukti Terdeteksi:
                              </p>
                              {scoreRow.ai_evidence_quotes.map((q, idx) => (
                                <p
                                  key={idx}
                                  className="pl-2.5 border-l-2 border-sky-400 text-[11px] text-slate-700 italic"
                                >
                                  &ldquo;{q}&rdquo;
                                </p>
                              ))}
                            </div>
                          )}

                          {scoreRow.ai_gaps.length > 0 && (
                            <div className="text-[11px] text-amber-900 bg-amber-50/90 border border-amber-200 rounded p-2">
                              <strong>Catatan Celah (Gap):</strong>{" "}
                              {scoreRow.ai_gaps.join("; ")}
                            </div>
                          )}

                          {scoreRow.ai_recommendation && (
                            <p className="text-[11px] text-slate-600">
                              <strong>Saran Perbaikan:</strong>{" "}
                              {scoreRow.ai_recommendation}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Evaluator Manual Override & Note */}
                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-800">
                              Skor Final Evaluator (0–100)
                            </span>
                            {isOverridden && (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                Diubah Evaluator
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {isOverridden && aiScore !== null && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLocalScores((prev) => ({
                                    ...prev,
                                    [criterion.id]: {
                                      score: aiScore,
                                      note: prev[criterion.id]?.note || "",
                                    },
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-emerald-700"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Reset ke Skor Awal ({aiScore})
                              </button>
                            )}
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              value={currentVal ?? ""}
                              onChange={(e) => {
                                const val =
                                  e.target.value === ""
                                    ? null
                                    : Math.max(
                                        0,
                                        Math.min(100, Number(e.target.value))
                                      );
                                setLocalScores((prev) => ({
                                  ...prev,
                                  [criterion.id]: {
                                    score: val,
                                    note: prev[criterion.id]?.note || "",
                                  },
                                }));
                              }}
                              className="w-20 px-2.5 py-1 text-sm font-bold text-center border border-slate-300 rounded-lg bg-white tabular-nums"
                            />
                          </div>
                        </div>

                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={currentVal ?? 0}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setLocalScores((prev) => ({
                              ...prev,
                              [criterion.id]: {
                                score: val,
                                note: prev[criterion.id]?.note || "",
                              },
                            }));
                          }}
                          className="w-full accent-emerald-700"
                        />

                        <textarea
                          rows={2}
                          value={currentNote}
                          onChange={(e) => {
                            const txt = e.target.value;
                            setLocalScores((prev) => ({
                              ...prev,
                              [criterion.id]: {
                                score: prev[criterion.id]?.score ?? null,
                                note: txt,
                              },
                            }));
                          }}
                          placeholder="Catatan verifikasi evaluator untuk kriteria ini (opsional)..."
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Evaluator Sign-off Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              Pengesahan & Catatan Akhir Evaluator
            </h3>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Evaluator / Tim Penilai RB
                </label>
                <input
                  type="text"
                  value={evaluatorName}
                  onChange={(e) => setEvaluatorName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan & Rekomendasi Keseluruhan (LHE)
                </label>
                <textarea
                  rows={3}
                  value={evaluatorNotes}
                  onChange={(e) => setEvaluatorNotes(e.target.value)}
                  placeholder="Tuliskan kesimpulan verifikasi bukti dukung dan tindak lanjut yang harus dilakukan unit kerja..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-xs text-slate-600">
                Skor Akhir Kalkulasi:{" "}
                <strong className="text-emerald-800 text-sm tabular-nums">
                  {liveFinalScore !== null ? liveFinalScore.toFixed(2) : "-"}
                </strong>{" "}
                ({predicate.code} — {predicate.label})
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveReview(false)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  Simpan Draft Review
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveReview(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 shadow-sm disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finalisasi & Sahkan Penilaian
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
