"use client";

import React from "react";
import {
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ClipboardCheck,
} from "lucide-react";
import type { RubricPillar } from "@/lib/types";

export function RubricEditor({
  initialPillars,
}: {
  initialPillars: RubricPillar[];
}) {
  const [pillars, setPillars] = React.useState<RubricPillar[]>(initialPillars);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const totalWeight = React.useMemo(
    () =>
      pillars.reduce(
        (acc, p) =>
          acc + p.criteria.reduce((cAcc, c) => cAcc + Number(c.weight || 0), 0),
        0
      ),
    [pillars]
  );

  const isWeightValid = Math.abs(totalWeight - 100) <= 0.01;

  function updateCriterion(
    pillarIdx: number,
    critIdx: number,
    patch: Partial<RubricPillar["criteria"][number]>
  ) {
    setPillars((prev) =>
      prev.map((p, pI) => {
        if (pI !== pillarIdx) return p;
        const nextCriteria = p.criteria.map((c, cI) =>
          cI === critIdx ? { ...c, ...patch } : c
        );
        const pillarWeight = nextCriteria.reduce(
          (acc, c) => acc + Number(c.weight || 0),
          0
        );
        return {
          ...p,
          weight: Number(pillarWeight.toFixed(2)),
          criteria: nextCriteria,
        };
      })
    );
  }

  function addCriterion(pillarIdx: number) {
    setPillars((prev) =>
      prev.map((p, pI) => {
        if (pI !== pillarIdx) return p;
        const nextNum = p.criteria.length + 1;
        const newCrit = {
          id: `crit-${Date.now()}-${nextNum}`,
          pillar_id: p.id,
          code: `K${pI + 1}.${nextNum}`,
          name: "Kriteria Penilaian Baru",
          description: "Uraikan deskripsi kriteria penilaian...",
          weight: 5,
          sort_order: nextNum,
          levels: [
            {
              min: 81,
              max: 100,
              label: "Sangat Baik",
              description: "Memenuhi seluruh kriteria dan bukti lengkap.",
            },
            {
              min: 61,
              max: 80,
              label: "Baik",
              description: "Memenuhi sebagian besar kriteria.",
            },
            {
              min: 41,
              max: 60,
              label: "Cukup",
              description: "Memenuhi kriteria dasar secara administratif.",
            },
            {
              min: 0,
              max: 40,
              label: "Kurang",
              description: "Tidak memenuhi kriteria / tidak ada bukti.",
            },
          ],
        };
        const nextCriteria = [...p.criteria, newCrit];
        const pillarWeight = nextCriteria.reduce(
          (acc, c) => acc + Number(c.weight || 0),
          0
        );
        return {
          ...p,
          weight: Number(pillarWeight.toFixed(2)),
          criteria: nextCriteria,
        };
      })
    );
  }

  function removeCriterion(pillarIdx: number, critIdx: number) {
    if (
      !window.confirm(
        "Hapus kriteria ini dari rubrik? Skor terkait kriteria ini pada penilaian yang sudah ada juga akan terhapus."
      )
    ) {
      return;
    }
    setPillars((prev) =>
      prev.map((p, pI) => {
        if (pI !== pillarIdx) return p;
        const nextCriteria = p.criteria.filter((_, cI) => cI !== critIdx);
        const pillarWeight = nextCriteria.reduce(
          (acc, c) => acc + Number(c.weight || 0),
          0
        );
        return {
          ...p,
          weight: Number(pillarWeight.toFixed(2)),
          criteria: nextCriteria,
        };
      })
    );
  }

  async function handleSave() {
    setMessage(null);
    if (!isWeightValid) {
      setMessage({
        type: "error",
        text: `Total bobot seluruh kriteria harus tepat 100% (saat ini ${totalWeight.toFixed(
          1
        )}%).`,
      });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/rubric", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pillars }),
      });
      const data = (await res.json()) as {
        pillars?: RubricPillar[];
        error?: string;
      };
      if (!res.ok || !data.pillars) {
        throw new Error(data.error || "Gagal menyimpan rubrik.");
      }
      setPillars(data.pillars);
      setMessage({
        type: "success",
        text: "Rubrik penilaian RB Tematik berhasil diperbarui dan langsung berlaku pada penilaian berikutnya.",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan rubrik.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Rubrik & Kriteria Penilaian RB Tematik
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Sesuaikan pilar, kriteria, bobot persentase, dan panduan skor
              yang digunakan oleh AI maupun Evaluator.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border tabular-nums ${
              isWeightValid
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            Total Bobot: {totalWeight.toFixed(1)}% / 100%
          </div>
          <button
            type="button"
            disabled={saving || !isWeightValid}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Menyimpan..." : "Simpan Perubahan Rubrik"}
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
            message.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {pillars.map((pillar, pIdx) => {
        const pillarWeightSum = pillar.criteria.reduce(
          (acc, c) => acc + Number(c.weight || 0),
          0
        );
        return (
          <div
            key={pillar.id}
            className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
          >
            <div className="p-5 bg-emerald-950 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-xs font-extrabold">
                    {pillar.code}
                  </span>
                  <input
                    type="text"
                    value={pillar.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPillars((prev) =>
                        prev.map((x, idx) =>
                          idx === pIdx ? { ...x, name: val } : x
                        )
                      );
                    }}
                    className="flex-1 bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:bg-white/15"
                  />
                </div>
                <input
                  type="text"
                  value={pillar.description}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPillars((prev) =>
                      prev.map((x, idx) =>
                        idx === pIdx ? { ...x, description: val } : x
                      )
                    );
                  }}
                  className="w-full bg-white/10 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-emerald-100 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="px-3 py-1.5 rounded-lg bg-white/15 text-xs font-bold tabular-nums">
                  Bobot Pilar: {pillarWeightSum.toFixed(1)}%
                </span>
                <button
                  type="button"
                  onClick={() => addCriterion(pIdx)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Kriteria
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {pillar.criteria.map((crit, cIdx) => (
                <div key={crit.id} className="p-5 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Kode
                      </label>
                      <input
                        type="text"
                        value={crit.code}
                        onChange={(e) =>
                          updateCriterion(pIdx, cIdx, { code: e.target.value })
                        }
                        className="w-full px-2.5 py-2 text-xs font-bold border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-7">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Nama Kriteria
                      </label>
                      <input
                        type="text"
                        value={crit.name}
                        onChange={(e) =>
                          updateCriterion(pIdx, cIdx, { name: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Bobot (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={crit.weight}
                        onChange={(e) =>
                          updateCriterion(pIdx, cIdx, {
                            weight: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm font-bold text-center border border-slate-200 rounded-lg tabular-nums"
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-end pt-6">
                      <button
                        type="button"
                        onClick={() => removeCriterion(pIdx, cIdx)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Hapus kriteria"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Deskripsi & Parameter Penilaian
                    </label>
                    <textarea
                      rows={2}
                      value={crit.description}
                      onChange={(e) =>
                        updateCriterion(pIdx, cIdx, {
                          description: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
