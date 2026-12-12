"use client";

import React from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  FilePlus2,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  ArrowRight,
  Trash2,
  Sparkles,
  FileText,
} from "lucide-react";
import type { Assessment, Thematic, Unit } from "@/lib/types";
import { getPredicate, getStatusMeta, toScale4 } from "@/lib/rubric-utils";

interface DashboardClientProps {
  initialAssessments: Assessment[];
  units: Unit[];
  thematics: Thematic[];
  hasGeminiKey: boolean;
}

export function DashboardClient({
  initialAssessments,
  units,
  thematics,
  hasGeminiKey,
}: DashboardClientProps) {
  const [assessments, setAssessments] =
    React.useState<Assessment[]>(initialAssessments);
  const [unitFilter, setUnitFilter] = React.useState("");
  const [thematicFilter, setThematicFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    return assessments.filter((a) => {
      if (unitFilter && a.unit_id !== unitFilter) return false;
      if (thematicFilter && a.thematic_id !== thematicFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const matchTitle = a.title.toLowerCase().includes(q);
        const matchUnit = (a.unit_name || "").toLowerCase().includes(q);
        const matchThem = (a.thematic_name || "").toLowerCase().includes(q);
        if (!matchTitle && !matchUnit && !matchThem) return false;
      }
      return true;
    });
  }, [assessments, unitFilter, thematicFilter, statusFilter, query]);

  const stats = React.useMemo(() => {
    const scored = assessments.filter(
      (a) => a.final_overall_score !== null || a.ai_overall_score !== null
    );
    const avgScore =
      scored.length > 0
        ? scored.reduce(
            (acc, a) =>
              acc + (a.final_overall_score ?? a.ai_overall_score ?? 0),
            0
          ) / scored.length
        : null;
    const finalizedCount = assessments.filter(
      (a) => a.status === "finalized"
    ).length;
    const activeUnitsCount = new Set(assessments.map((a) => a.unit_id)).size;

    return {
      total: assessments.length,
      avgScore,
      finalizedCount,
      activeUnitsCount,
    };
  }, [assessments]);

  const unitSummary = React.useMemo(() => {
    return units.map((u) => {
      const unitAsms = assessments.filter((a) => a.unit_id === u.id);
      const scored = unitAsms.filter(
        (a) => a.final_overall_score !== null || a.ai_overall_score !== null
      );
      const avg =
        scored.length > 0
          ? scored.reduce(
              (acc, a) =>
                acc + (a.final_overall_score ?? a.ai_overall_score ?? 0),
              0
            ) / scored.length
          : null;
      return {
        unit: u,
        count: unitAsms.length,
        avgScore: avg !== null ? Number(avg.toFixed(1)) : null,
      };
    });
  }, [units, assessments]);

  async function handleDelete(id: string, title: string) {
    if (
      !window.confirm(
        `Hapus pengajuan "${title}" beserta dokumen dan hasil penilaiannya?`
      )
    ) {
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/assessments/${id}`, { method: "DELETE" });
      if (res.ok) {
        setAssessments((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white p-6 shadow-sm border border-emerald-700/50">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/15 text-amber-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              {hasGeminiKey
                ? "Mode Penilaian: Gemini AI + Review Evaluator"
                : "Mode Penilaian: Analisis Rubrik Otomatis + Review Evaluator"}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Dashboard Penilaian Reformasi Birokrasi Tematik
            </h1>
            <p className="text-sm text-emerald-100/90 leading-relaxed">
              Evaluasi kesesuaian rencana aksi kedeputian/unit kerja dengan
              tematik RB Kemenko Bidang Pangan, ketercapaian hasil (output &
              outcome), serta validitas bukti dukung berdasarkan rubrik.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="/api/export/excel"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium border border-white/20 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
              Export Rekap Excel
            </a>
            <Link
              href="/assessments/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold shadow-sm transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              Buat Penilaian Baru
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Total Pengajuan RB</span>
            <Layers className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dokumen rencana aksi terdaftar
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Rata-Rata Nilai RB</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <p className="text-3xl font-bold text-slate-900 tabular-nums">
              {stats.avgScore !== null ? stats.avgScore.toFixed(1) : "-"}
            </p>
            {stats.avgScore !== null && (
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                ({toScale4(stats.avgScore)?.toFixed(2)} / 4,00)
              </span>
            )}
            {stats.avgScore !== null && (
              <span
                className={`px-2 py-0.5 text-xs font-bold rounded-md border ${
                  getPredicate(stats.avgScore).badgeClass
                }`}
              >
                {getPredicate(stats.avgScore).code}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Akumulasi skor final & evaluasi awal
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Penilaian Disahkan</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.finalizedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari {stats.total} pengajuan masuk
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Cakupan Unit Kerja</span>
            <Clock className="w-4 h-4 text-sky-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.activeUnitsCount} / {units.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kedeputian / Unit telah mengajukan
          </p>
        </div>
      </div>

      {/* Capaian per Unit Kerja / Kedeputian */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Capaian Skor per Unit Kerja / Kedeputian
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan rata-rata skor RB Tematik antar kedeputian dan unit
              pendukung
            </p>
          </div>
          <Link
            href="/rubric"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
          >
            Lihat Bobot Rubrik Penilaian →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {unitSummary.map(({ unit, count, avgScore }) => {
            const pred = getPredicate(avgScore);
            const widthPct = avgScore !== null ? Math.min(100, avgScore) : 0;
            return (
              <div
                key={unit.id}
                className="rounded-lg border border-slate-200/90 p-3.5 bg-slate-50/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      {unit.code}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 truncate">
                      {unit.short_name}
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold border shrink-0 ${pred.badgeClass}`}
                  >
                    {avgScore !== null ? `${avgScore} (${pred.code})` : "Belum ada"}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {count} pengajuan rencana aksi
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daftar Pengajuan Penilaian */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Penilaian Rencana Aksi RB Tematik
              </h2>
              <p className="text-xs text-slate-500">
                Klik &ldquo;Buka Review&rdquo; untuk melihat isi dokumen, hasil
                analisis awal, dan melakukan penilaian evaluator.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              Menampilkan {filtered.length} dari {assessments.length} data
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul, unit, tematik..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              <option value="">Semua Unit Kerja / Kedeputian</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.short_name}
                </option>
              ))}
            </select>

            <select
              value={thematicFilter}
              onChange={(e) => setThematicFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              <option value="">Semua Tematik RB</option>
              {thematics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              <option value="">Semua Status</option>
              <option value="draft">Draft Pengajuan</option>
              <option value="ai_analyzed">Sudah Dianalisis Awal</option>
              <option value="in_review">Dalam Review Evaluator</option>
              <option value="finalized">Final / Disahkan</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              Belum ada data penilaian yang sesuai filter.
            </p>
            <Link
              href="/assessments/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <FilePlus2 className="w-4 h-4" />
              Ajukan Rencana Aksi Baru
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Rencana Aksi & Unit Kerja</th>
                  <th className="py-3 px-4">Tematik RB</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4">Dokumen</th>
                  <th className="py-3 px-4">Skor Awal / Final</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => {
                  const displayScore =
                    item.final_overall_score ?? item.ai_overall_score;
                  const pred = getPredicate(displayScore);
                  const st = getStatusMeta(item.status);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 max-w-md">
                        <Link
                          href={`/assessments/${item.id}`}
                          className="font-semibold text-slate-900 hover:text-emerald-700 line-clamp-2"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.unit_short_name || item.unit_name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-xs font-medium text-slate-800">
                          {item.thematic_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.thematic_category}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-700">
                        {item.period_quarter} {item.period_year}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {item.doc_count ?? 0} file
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {displayScore !== null ? (
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 tabular-nums">
                              {displayScore.toFixed(1)}
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              ({toScale4(displayScore)?.toFixed(2)})
                            </span>
                            <span
                              className={`px-2 py-0.5 text-xs font-bold rounded border ${pred.badgeClass}`}
                            >
                              {pred.code}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Belum dinilai
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/assessments/${item.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                          >
                            Buka Review
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item.id, item.title)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Hapus pengajuan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
