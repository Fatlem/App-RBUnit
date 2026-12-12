import type { PredicateInfo, RubricPillar, AssessmentScore } from "./types";

export function toScale4(score: number | null | undefined): number | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  return Number(((score / 100) * 4).toFixed(2));
}

export function getPredicate(score: number | null | undefined): PredicateInfo {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return {
      code: "-",
      label: "Belum Dinilai",
      description: "Penilaian belum dilakukan",
      colorClass: "text-slate-500",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    };
  }
  if (score >= 90) {
    return {
      code: "Istimewa",
      label: "Istimewa (≥ 90)",
      description:
        "Perencanaan sangat selaras, realisasi 100% tepat waktu dengan bukti lengkap, outcome lintas sektor terukur, dan dampak nyata.",
      colorClass: "text-emerald-700",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (score >= 80) {
    return {
      code: "Sangat Baik",
      label: "Sangat Baik (80–89)",
      description:
        "Rencana aksi selaras tematik, sebagian besar/seluruh aksi terealisasi baik dengan bukti dukung dan dampak positif.",
      colorClass: "text-sky-700",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    };
  }
  if (score >= 70) {
    return {
      code: "Baik",
      label: "Baik (70–79)",
      description:
        "Rencana aksi selaras tematik, pelaksanaan berjalan baik, namun ketajaman outcome atau dampak lintas sektor perlu diperkuat.",
      colorClass: "text-blue-700",
      badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    };
  }
  if (score >= 60) {
    return {
      code: "Cukup",
      label: "Cukup (60–69)",
      description:
        "Implementasi dan keterkaitan tematik masih bersifat administratif atau belum menunjukkan dampak yang terukur.",
      colorClass: "text-amber-700",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    code: "Perlu Perbaikan",
    label: "Perlu Perbaikan (< 60)",
    description:
      "Rencana aksi kurang relevan, realisasi terbatas, atau outcome dan bukti dukung belum memadai.",
    colorClass: "text-rose-700",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  };
}

export function calculateWeightedOverallScore(
  pillars: RubricPillar[],
  scores: AssessmentScore[],
  mode: "ai" | "evaluator"
): number | null {
  const allCriteria = pillars.flatMap((p) => p.criteria);
  if (allCriteria.length === 0) return null;

  let weightedSum = 0;
  let totalWeight = 0;

  for (const criterion of allCriteria) {
    const scoreRow = scores.find((s) => s.criterion_id === criterion.id);
    if (!scoreRow) continue;
    const rawVal =
      mode === "ai"
        ? scoreRow.ai_score
        : scoreRow.evaluator_score ?? scoreRow.ai_score;
    if (rawVal === null || rawVal === undefined) continue;

    weightedSum += rawVal * criterion.weight;
    totalWeight += criterion.weight;
  }

  if (totalWeight === 0) return null;
  return Number((weightedSum / totalWeight).toFixed(2));
}

export function calculatePillarScores(
  pillars: RubricPillar[],
  scores: AssessmentScore[],
  mode: "ai" | "evaluator"
) {
  return pillars.map((pillar) => {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const c of pillar.criteria) {
      const s = scores.find((row) => row.criterion_id === c.id);
      if (!s) continue;
      const val = mode === "ai" ? s.ai_score : s.evaluator_score ?? s.ai_score;
      if (val === null || val === undefined) continue;
      weightedSum += val * c.weight;
      totalWeight += c.weight;
    }
    const score =
      totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : null;
    return {
      pillarId: pillar.id,
      code: pillar.code,
      name: pillar.name,
      weight: pillar.weight,
      score,
    };
  });
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function getStatusMeta(status: string): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case "finalized":
      return {
        label: "Final / Disahkan",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "in_review":
      return {
        label: "Dalam Review Evaluator",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      };
    case "ai_analyzed":
      return {
        label: "Sudah Dianalisis Awal",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
      };
    default:
      return {
        label: "Draft Pengajuan",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export function getDocTypeLabel(docType: string): string {
  switch (docType) {
    case "rencana_aksi":
      return "Dokumen Rencana Aksi";
    case "laporan_hasil":
      return "Laporan Hasil / Capaian";
    case "bukti_dukung":
      return "Bukti Dukung";
    default:
      return docType;
  }
}
