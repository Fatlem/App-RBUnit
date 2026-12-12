"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  UploadCloud,
  FileText,
  Sparkles,
  Save,
  X,
  Info,
  Download,
  Loader2,
} from "lucide-react";
import type { Thematic, Unit } from "@/lib/types";
import { formatBytes } from "@/lib/rubric-utils";

interface NewAssessmentFormProps {
  units: Unit[];
  thematics: Thematic[];
  defaultYear: number;
  hasGeminiKey: boolean;
}

export function NewAssessmentForm({
  units,
  thematics,
  defaultYear,
  hasGeminiKey,
}: NewAssessmentFormProps) {
  const router = useRouter();

  const [title, setTitle] = React.useState("");
  const [unitId, setUnitId] = React.useState(units[0]?.id || "");
  const [thematicId, setThematicId] = React.useState(thematics[0]?.id || "");
  const [periodYear, setPeriodYear] = React.useState(defaultYear || 2026);
  const [periodQuarter, setPeriodQuarter] = React.useState("TW II");
  const [actionPlanSummary, setActionPlanSummary] = React.useState("");
  const [outcomeSummary, setOutcomeSummary] = React.useState("");

  const [rencanaFiles, setRencanaFiles] = React.useState<File[]>([]);
  const [hasilFiles, setHasilFiles] = React.useState<File[]>([]);
  const [buktiFiles, setBuktiFiles] = React.useState<File[]>([]);

  const [submitting, setSubmitting] = React.useState(false);
  const [stepMessage, setStepMessage] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const selectedThematic = React.useMemo(
    () => thematics.find((t) => t.id === thematicId),
    [thematics, thematicId]
  );

  async function handleSubmit(runEvaluationNow: boolean) {
    setError(null);
    if (!title.trim()) {
      setError("Judul Rencana Aksi wajib diisi.");
      return;
    }
    if (!unitId || !thematicId) {
      setError("Unit Kerja dan Tematik RB wajib dipilih.");
      return;
    }

    setSubmitting(true);
    try {
      setStepMessage("Menyimpan metadata pengajuan...");
      const createRes = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          unit_id: unitId,
          thematic_id: thematicId,
          period_year: periodYear,
          period_quarter: periodQuarter,
          action_plan_summary: actionPlanSummary,
          outcome_summary: outcomeSummary,
        }),
      });
      const createData = (await createRes.json()) as {
        assessment?: { id: string };
        error?: string;
      };
      if (!createRes.ok || !createData.assessment) {
        throw new Error(createData.error || "Gagal menyimpan pengajuan.");
      }

      const assessmentId = createData.assessment.id;

      const uploadGroup = async (files: File[], docType: string, label: string) => {
        if (files.length === 0) return;
        setStepMessage(`Mengunggah & mengekstrak ${label} (${files.length} file)...`);
        const fd = new FormData();
        fd.append("doc_type", docType);
        for (const f of files) {
          fd.append("files", f);
        }
        const upRes = await fetch(`/api/assessments/${assessmentId}/documents`, {
          method: "POST",
          body: fd,
        });
        if (!upRes.ok) {
          const errData = (await upRes.json()) as { error?: string };
          throw new Error(errData.error || `Gagal mengunggah ${label}`);
        }
      };

      await uploadGroup(rencanaFiles, "rencana_aksi", "Dokumen Rencana Aksi");
      await uploadGroup(hasilFiles, "laporan_hasil", "Laporan Hasil / Capaian");
      await uploadGroup(buktiFiles, "bukti_dukung", "Bukti Dukung");

      if (runEvaluationNow) {
        setStepMessage(
          hasGeminiKey
            ? "Menjalankan analisis Gemini AI terhadap dokumen & rubrik..."
            : "Menjalankan analisis rubrik otomatis terhadap dokumen..."
        );
        const evalRes = await fetch(`/api/assessments/${assessmentId}/evaluate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!evalRes.ok) {
          const evalErr = (await evalRes.json()) as { error?: string };
          throw new Error(
            evalErr.error || "Dokumen tersimpan, namun analisis awal gagal."
          );
        }
      }

      router.push(`/assessments/${assessmentId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setSubmitting(false);
      setStepMessage("");
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Pengajuan Penilaian Rencana Aksi RB Tematik
            </h1>
            <p className="text-xs text-slate-500">
              Unggah dokumen rencana aksi, laporan hasil, dan bukti dukung dari
              unit kerja/kedeputian.
            </p>
          </div>
        </div>

        <a
          href="/api/sample-template"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
        >
          <Download className="w-4 h-4" />
          Unduh Template Matriks Excel
        </a>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-800">
          1. Identitas Unit Kerja & Tematik RB
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Unit Kerja / Kedeputian <span className="text-rose-500">*</span>
            </label>
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  [{u.code}] {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tahun Anggaran
              </label>
              <input
                type="number"
                value={periodYear}
                onChange={(e) => setPeriodYear(Number(e.target.value))}
                min={2020}
                max={2035}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Periode Evaluasi
              </label>
              <select
                value={periodQuarter}
                onChange={(e) => setPeriodQuarter(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="TW I">Triwulan I</option>
                <option value="TW II">Triwulan II</option>
                <option value="TW III">Triwulan III</option>
                <option value="TW IV">Triwulan IV</option>
                <option value="Tahunan">Tahunan (Full Year)</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Tematik Reformasi Birokrasi yang Diambil{" "}
            <span className="text-rose-500">*</span>
          </label>
          <select
            value={thematicId}
            onChange={(e) => setThematicId(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          >
            {thematics.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.code}] {t.name} — ({t.category})
              </option>
            ))}
          </select>

          {selectedThematic && (
            <div className="mt-2.5 p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-950 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <Info className="w-3.5 h-3.5" />
                Fokus Tematik & Target Outcome:
              </div>
              <p className="text-slate-700">{selectedThematic.description}</p>
              <p className="text-emerald-900 font-medium">
                Outcome yang diharapkan: {selectedThematic.expected_outcomes}
              </p>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Judul Rencana Aksi / Program Tematik{" "}
            <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Percepatan Koordinasi Hilirisasi Komoditas Pangan Strategis & Debottlenecking Perizinan"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ringkasan Rencana Aksi (Opsional / Pelengkap Dokumen)
            </label>
            <textarea
              rows={3}
              value={actionPlanSummary}
              onChange={(e) => setActionPlanSummary(e.target.value)}
              placeholder="Ringkas akar masalah, langkah terobosan, dan koordinasi lintas K/L..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ringkasan Hasil / Capaian (Opsional / Pelengkap Dokumen)
            </label>
            <textarea
              rows={3}
              value={outcomeSummary}
              onChange={(e) => setOutcomeSummary(e.target.value)}
              placeholder="Ringkas realisasi target output, outcome, dan dampak terukur..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
        </div>
      </div>

      {/* Upload Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-800">
            2. Upload Dokumen Rencana Aksi, Hasil, & Bukti Dukung
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Mendukung format <strong>PDF (.pdf)</strong>,{" "}
            <strong>Word (.docx)</strong>, <strong>Excel (.xlsx)</strong>,{" "}
            <strong>Arsip ZIP (.zip)</strong>, <strong>CSV/TXT</strong>, dan
            gambar scan (<strong>PNG/JPG</strong>). File di dalam{" "}
            <code>.zip</code> akan otomatis diekstrak satu per satu.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FileDropGroup
            title="Dokumen Rencana Aksi"
            subtitle="Matriks rencana aksi, KAK, atau proposal tematik"
            files={rencanaFiles}
            onAdd={(newFiles) =>
              setRencanaFiles((prev) => [...prev, ...newFiles])
            }
            onRemove={(idx) =>
              setRencanaFiles((prev) => prev.filter((_, i) => i !== idx))
            }
          />
          <FileDropGroup
            title="Laporan Hasil / Capaian"
            subtitle="Laporan realisasi target, capaian outcome, atau evaluasi"
            files={hasilFiles}
            onAdd={(newFiles) =>
              setHasilFiles((prev) => [...prev, ...newFiles])
            }
            onRemove={(idx) =>
              setHasilFiles((prev) => prev.filter((_, i) => i !== idx))
            }
          />
          <FileDropGroup
            title="Bukti Dukung"
            subtitle="SK, Risalah Rakor, Nota Dinas, Data BPS, Dokumentasi"
            files={buktiFiles}
            onAdd={(newFiles) =>
              setBuktiFiles((prev) => [...prev, ...newFiles])
            }
            onRemove={(idx) =>
              setBuktiFiles((prev) => prev.filter((_, i) => i !== idx))
            }
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <div className="text-xs text-slate-600">
          {submitting ? (
            <span className="inline-flex items-center gap-2 text-emerald-700 font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" />
              {stepMessage}
            </span>
          ) : (
            <span>
              Total file dipilih:{" "}
              <strong>
                {rencanaFiles.length + hasilFiles.length + buktiFiles.length}
              </strong>{" "}
              file
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            Simpan sebagai Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 shadow-sm disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            Simpan & Jalankan Analisis Rubrik
          </button>
        </div>
      </div>
    </div>
  );
}

function FileDropGroup({
  title,
  subtitle,
  files,
  onAdd,
  onRemove,
}: {
  title: string;
  subtitle: string;
  files: File[];
  onAdd: (files: File[]) => void;
  onRemove: (idx: number) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-3">
      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) {
            onAdd(Array.from(e.dataTransfer.files));
          }
        }}
        className="cursor-pointer rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-white p-4 text-center transition-colors"
      >
        <UploadCloud className="w-6 h-6 text-emerald-600 mx-auto" />
        <p className="mt-1.5 text-xs font-semibold text-slate-700">
          Pilih atau tarik file ke sini
        </p>
        <p className="text-[10px] text-slate-400 mt-0.5">
          PDF, DOCX, XLSX, ZIP, CSV, TXT, PNG/JPG
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.xlsx,.zip,.csv,.txt,.md,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              onAdd(Array.from(e.target.files));
              e.target.value = "";
            }
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((f, idx) => (
            <li
              key={`${f.name}-${idx}`}
              className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate font-medium text-slate-800">
                  {f.name}
                </span>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {formatBytes(f.size)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemove(idx)}
                className="text-slate-400 hover:text-rose-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
