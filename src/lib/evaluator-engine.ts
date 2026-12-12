import type {
  AnalysisMode,
  AssessmentDetail,
  RubricCriterion,
  RubricPillar,
} from "./types";
import { getDocTypeLabel, toScale4 } from "./rubric-utils";

export interface CriterionEvaluationOutput {
  criterion_id: string;
  score: number;
  reasoning: string;
  evidence_quotes: string[];
  gaps: string[];
  recommendation: string;
}

export interface EvaluationEngineOutput {
  mode: AnalysisMode;
  executiveSummary: string;
  criterionResults: CriterionEvaluationOutput[];
  warning?: string;
}

export async function runHybridEvaluation(params: {
  assessment: AssessmentDetail;
  pillars: RubricPillar[];
  geminiApiKey: string | null;
  geminiModel: string;
  preferHeuristic?: boolean;
}): Promise<EvaluationEngineOutput> {
  const { assessment, pillars, geminiApiKey, geminiModel, preferHeuristic } =
    params;

  if (geminiApiKey && !preferHeuristic) {
    try {
      return await evaluateWithGemini({
        assessment,
        pillars,
        apiKey: geminiApiKey,
        model: geminiModel,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const heuristic = evaluateWithHeuristic(assessment, pillars);
      return {
        ...heuristic,
        warning: `Pemanggilan Gemini API gagal (${msg}). Menggunakan analisis rubrik rule-based sebagai cadangan.`,
      };
    }
  }

  return evaluateWithHeuristic(assessment, pillars);
}

async function evaluateWithGemini(params: {
  assessment: AssessmentDetail;
  pillars: RubricPillar[];
  apiKey: string;
  model: string;
}): Promise<EvaluationEngineOutput> {
  const { assessment, pillars, apiKey, model } = params;
  const allCriteria = pillars.flatMap((p) =>
    p.criteria.map((c) => ({ ...c, pillarName: p.name, pillarWeight: p.weight }))
  );

  const compiledDocs = buildCompiledDocumentContext(assessment);

  const rubricPrompt = pillars
    .map((p) => {
      const critLines = p.criteria
        .map((c) => {
          const levelDesc = c.levels
            .map((l) => `  * ${l.label} (${l.min}-${l.max}): ${l.description}`)
            .join("\n");
          return `- ID: "${c.id}" | Kode: ${c.code} | Nama: ${c.name} | Bobot: ${c.weight}%\n  Deskripsi: ${c.description}\n  Skala:\n${levelDesc}`;
        })
        .join("\n");
      return `ASPEK ${p.code}: ${p.name} (Bobot Total ${p.weight}%)\n${p.description}\n${critLines}`;
    })
    .join("\n\n");

  const prompt = `Anda adalah Tim Evaluator Ahli Reformasi Birokrasi (RB) Tematik pada Kementerian Koordinator Bidang Pangan Republik Indonesia.
Tugas Anda adalah menilai secara objektif, ketat, dan berbasis bukti terhadap dokumen Rencana Aksi, Hasil/Capaian, dan Bukti Dukung yang diajukan oleh unit kerja/kedeputian menurut rubrik penilaian resmi (4 Aspek: Perencanaan Tematik 20%, Pelaksanaan Rencana Aksi 30%, Capaian Outcome Tematik 30%, Dampak Kebijakan 20%; konversi skala 0-4 ke 0-100: Skor 4=90-100, Skor 3=75-85, Skor 2=50-65, Skor 1=25-40, Skor 0=0).

INFORMASI PENGAJUAN:
- Judul Rencana Aksi: ${assessment.title}
- Unit Kerja / Kedeputian: ${assessment.unit_name || assessment.unit_id}
- Periode: ${assessment.period_quarter} Tahun ${assessment.period_year}
- Tematik RB yang Diambil: ${assessment.thematic?.name || assessment.thematic_name} (${assessment.thematic?.category || ""})
- Deskripsi Tematik: ${assessment.thematic?.description || "-"}
- Outcome yang Diharapkan pada Tematik: ${assessment.thematic?.expected_outcomes || "-"}
- Ringkasan Rencana Aksi: ${assessment.action_plan_summary || "(Lihat dokumen terlampir)"}
- Ringkasan Hasil / Capaian: ${assessment.outcome_summary || "(Lihat dokumen terlampir)"}

DOKUMEN & BUKTI DUKUNG TERUNGGAH (${assessment.documents.length} file):
${compiledDocs}

RUBRIK PENILAIAN RESMI:
${rubricPrompt}

ATURAN PENILAIAN:
1. Nilai setiap kriteria secara objektif pada skala 0 sampai 100 (sesuai rentang skor rubrik 0–4 yang setara 0–100).
2. Jika kolom Realisasi Indikator/Capaian Indikator kosong, output masih berstatus draf, atau bukti dukung hanya tautan folder umum tanpa rincian isi file, turunkan skor secara proporsional dan catat sebagai gap spesifik.
3. Kutip langsung frasa atau kalimat relevan dari dokumen (evidence_quotes) jika ditemukan. Jangan mengarang kutipan yang tidak ada dalam teks dokumen.
4. Gunakan bahasa Indonesia formal pemerintahan yang lugas dan konstruktif.
5. Kembalikan HANYA JSON valid sesuai struktur berikut:
{
  "executiveSummary": "Ringkasan eksekutif 3-5 kalimat mengenai kesesuaian tematik, pelaksanaan, capaian outcome, dampak, kecukupan bukti dukung, dan simpulan umum.",
  "criteria": [
    {
      "criterion_id": "harus persis sama dengan ID kriteria di rubrik",
      "score": 0,
      "reasoning": "Penjelasan penilaian berbasis fakta dokumen",
      "evidence_quotes": ["kutipan langsung dari dokumen"],
      "gaps": ["celah atau kekurangan yang ditemukan"],
      "recommendation": "saran perbaikan spesifik"
    }
  ]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`HTTP ${response.status}: ${errText.slice(0, 220)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!rawText) {
    throw new Error("Respons Gemini kosong.");
  }

  const parsed = JSON.parse(rawText) as {
    executiveSummary?: string;
    criteria?: Array<{
      criterion_id: string;
      score: number;
      reasoning?: string;
      evidence_quotes?: string[];
      gaps?: string[];
      recommendation?: string;
    }>;
  };

  const results: CriterionEvaluationOutput[] = allCriteria.map((c) => {
    const match = parsed.criteria?.find((item) => item.criterion_id === c.id);
    const score = clampScore(match?.score ?? 50);
    return {
      criterion_id: c.id,
      score,
      reasoning:
        match?.reasoning ||
        "Dinilai oleh Gemini AI berdasarkan analisis rubrik.",
      evidence_quotes: Array.isArray(match?.evidence_quotes)
        ? match.evidence_quotes.slice(0, 4)
        : [],
      gaps: Array.isArray(match?.gaps) ? match.gaps.slice(0, 4) : [],
      recommendation: match?.recommendation || "",
    };
  });

  return {
    mode: "gemini",
    executiveSummary:
      parsed.executiveSummary ||
      "Penilaian awal selesai dilakukan menggunakan Gemini AI berdasarkan dokumen yang diunggah.",
    criterionResults: results,
  };
}

function evaluateWithHeuristic(
  assessment: AssessmentDetail,
  pillars: RubricPillar[]
): EvaluationEngineOutput {
  const docs = assessment.documents;
  const fullText = [
    assessment.title,
    assessment.action_plan_summary,
    assessment.outcome_summary,
    ...docs.map((d) => d.extracted_text),
  ]
    .filter(Boolean)
    .join("\n");

  const lower = fullText.toLowerCase();
  const sentences = fullText
    .split(/[\n.|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && s.length <= 240);

  const thematicKeywords = assessment.thematic?.keywords || [];
  const matchedThematic = thematicKeywords.filter((kw) =>
    lower.includes(kw.toLowerCase())
  );

  const hasAnyText = fullText.trim().length > 40;
  const wordCount = fullText.trim().split(/\s+/).filter(Boolean).length;

  const findQuotes = (terms: string[], limit = 2): string[] => {
    const hits: string[] = [];
    for (const s of sentences) {
      const sl = s.toLowerCase();
      if (terms.some((t) => sl.includes(t.toLowerCase()))) {
        hits.push(s);
        if (hits.length >= limit) break;
      }
    }
    return hits;
  };

  const countMatches = (terms: string[]): number =>
    terms.filter((t) => lower.includes(t.toLowerCase())).length;

  const hasDriveLink = /https?:\/\/drive\.google\.com|sharepoint\.com/i.test(
    fullText
  );
  const hasBlankOutcomeRealization =
    /realisasi indikator\s*:\s*\(kosong\)|capaian indikator\s*:\s*\(kosong\)/i.test(
      fullText
    );
  const hasDraftOnly = /\bdraf\b|\bdraft\b/i.test(fullText);
  const hasSubstantiveRegulation =
    /perpres\s*(no\.?|nomor)?\s*\d+|pp\s*(no\.?|nomor)?\s*\d+|kepmenko|permenko|ground\s*breaking|launching\s+integrasi/i.test(
      fullText
    );
  const hasFullExecution =
    /100%|100\s*%|capaian renaksi\s*:\s*(1|100)/i.test(fullText);
  const hasNumbers =
    /\d+([.,]\d+)?\s*%|\d+\s*(dokumen|laporan|provinsi|ton|lokasi|unit)/i.test(
      fullText
    );

  const allCriteria = pillars.flatMap((p) => p.criteria);
  const results: CriterionEvaluationOutput[] = allCriteria.map((c) => {
    if (!hasAnyText && docs.length === 0) {
      return {
        criterion_id: c.id,
        score: 25,
        reasoning:
          "Belum ada dokumen maupun ringkasan teks yang diunggah untuk dinilai pada aspek ini.",
        evidence_quotes: [],
        gaps: ["Dokumen rencana aksi / bukti dukung belum diunggah."],
        recommendation:
          "Unggah dokumen rencana aksi, laporan hasil, dan bukti dukung dalam format PDF/Word/Excel.",
      };
    }

    const code = c.code.toUpperCase();
    const nameLower = c.name.toLowerCase();

    // A1 / K1: Perencanaan Tematik (20%)
    if (code === "K1" || code === "A1" || nameLower.includes("perencanaan")) {
      const kwRatio =
        thematicKeywords.length > 0
          ? matchedThematic.length / Math.min(thematicKeywords.length, 5)
          : 0.5;
      const planMarkers = countMatches([
        "permasalahan",
        "sasaran",
        "indikator",
        "target",
        "rencana aksi",
      ]);
      const raw =
        50 +
        Math.min(25, Math.round(kwRatio * 25)) +
        Math.min(15, planMarkers * 3) +
        (hasNumbers ? 5 : 0);
      const score = clampScore(raw);
      return {
        criterion_id: c.id,
        score,
        reasoning: `Perencanaan memuat ${matchedThematic.length} kata kunci tematik relevan (${matchedThematic.slice(0, 5).join(", ") || "umum"}) serta struktur permasalahan, sasaran, indikator, dan target.`,
        evidence_quotes: findQuotes([
          ...matchedThematic.slice(0, 3),
          "sasaran",
          "indikator",
        ]),
        gaps:
          !hasNumbers
            ? ["Target indikator belum sepenuhnya dinyatakan secara kuantitatif."]
            : [],
        recommendation:
          score < 85
            ? "Pastikan seluruh indikator sasaran memiliki target kuantitatif dan keterkaitan eksplisit dengan dokumen Renstra/Renja."
            : "Perencanaan tematik selaras dengan tema prioritas nasional dan indikator terukur.",
      };
    }

    // A2 / K2: Pelaksanaan Rencana Aksi (30%)
    if (code === "K2" || code === "A2" || nameLower.includes("pelaksanaan")) {
      const execMarkers = countMatches([
        "realisasi",
        "laporan",
        "rakor",
        "rakortas",
        "monitoring",
        "tw i",
        "tw ii",
        "tw iii",
        "tw iv",
      ]);
      let raw = 45 + Math.min(20, execMarkers * 3);
      if (hasFullExecution) raw += 15;
      if (hasDriveLink || docs.length >= 2) raw += 10;
      if (hasDraftOnly) raw -= 8;
      const score = clampScore(raw);
      return {
        criterion_id: c.id,
        score,
        reasoning: `Pelaksanaan aksi TW I–IV tercatat${hasFullExecution ? " mencapai 100% sesuai target output" : ""} dengan dukungan ${docs.length} dokumen${hasDriveLink ? " serta tautan folder bukti dukung Google Drive" : ""}.${hasDraftOnly ? " Sebagian output masih berstatus draf." : ""}`,
        evidence_quotes: findQuotes(["realisasi", "laporan", "drive.google", "rakortas"]),
        gaps: [
          ...(hasDraftOnly
            ? ["Masih terdapat output yang berstatus draf dan perlu finalisasi/pengesahan."]
            : []),
          ...(!hasDriveLink && docs.length < 2
            ? ["Tautan atau lampiran bukti dukung per aksi perlu dilengkapi."]
            : []),
        ],
        recommendation:
          "Pastikan seluruh folder tautan bukti dukung berisi dokumen resmi bertanggal & bertanda tangan sesuai realisasi TW I–IV.",
      };
    }

    // A3 / K3: Capaian Outcome Tematik (30%)
    if (code === "K3" || code === "A3" || nameLower.includes("outcome")) {
      const outcomeMarkers = countMatches([
        "koordinasi",
        "lintas",
        "k/l",
        "regulasi",
        "integrasi",
        "kemitraan",
        "operasionalisasi",
      ]);
      let raw = 48 + Math.min(20, outcomeMarkers * 4);
      if (hasSubstantiveRegulation) raw += 15;
      if (hasBlankOutcomeRealization) raw -= 10;
      const score = clampScore(raw);
      return {
        criterion_id: c.id,
        score,
        reasoning: `${hasSubstantiveRegulation ? "Terdapat capaian substantif lintas sektor berupa produk regulasi/sistem terintegrasi." : "Capaian pelaksanaan masih didominasi output laporan rapat/koordinasi administratif."}${hasBlankOutcomeRealization ? " Namun kolom Realisasi Indikator & Capaian Indikator outcome masih kosong." : ""}`,
        evidence_quotes: findQuotes(["perpres", "pp ", "kepmenko", "integrasi", "rakortas"]),
        gaps: hasBlankOutcomeRealization
          ? [
              "Kolom Realisasi Indikator dan Capaian Indikator pada matriks belum diisi dengan angka capaian aktual.",
            ]
          : [],
        recommendation:
          "Lengkapi kolom Realisasi Indikator dengan data capaian kuantitatif lintas sektor (bukan hanya jumlah laporan rapat).",
      };
    }

    // A4 / K4: Dampak (Impact) Kebijakan (20%)
    const impactMarkers = countMatches([
      "dampak",
      "stabilisasi",
      "ketahanan pangan",
      "penurunan",
      "peningkatan",
      "swasembada",
      "nelayan",
      "masyarakat",
      "stunting",
      "kesejahteraan",
    ]);
    let raw = 48 + Math.min(28, impactMarkers * 4);
    if (hasSubstantiveRegulation) raw += 10;
    if (hasBlankOutcomeRealization) raw -= 5;
    const score = clampScore(raw);
    return {
      criterion_id: c.id,
      score,
      reasoning: `Dampak kebijakan terhadap sektor pangan dan masyarakat diuraikan (${impactMarkers} indikator dampak teridentifikasi)${hasSubstantiveRegulation ? " didukung instrumen kebijakan/implementasi nyata" : ""}.`,
      evidence_quotes: findQuotes(["dampak", "swasembada", "ketahanan pangan", "nelayan", "stunting"]),
      gaps: hasBlankOutcomeRealization
        ? ["Belum disertai data kuantitatif sebelum-sesudah (baseline vs realisasi dampak)."]
        : [],
      recommendation:
        "Sertakan indikator dampak terukur (misal data BPS/K/L terkait inflasi pangan, konsumsi ikan, NTN/NTP, atau serapan subsidi).",
    };
  });

  const avgWeighted = pillars.reduce((acc, p) => {
    const crit = p.criteria[0];
    const hit = crit ? results.find((r) => r.criterion_id === crit.id) : null;
    return acc + (hit ? (hit.score * p.weight) / 100 : 0);
  }, 0);

  const execSummary = !hasAnyText
    ? "Dokumen rencana aksi dan bukti dukung belum memiliki konten teks yang cukup untuk dianalisis otomatis."
    : `[Analisis Rubrik Resmi RB Tematik] Berdasarkan evaluasi ${docs.length} dokumen (${wordCount} kata terindeks) pada tematik "${assessment.thematic?.name || "-"}" dengan 4 aspek rubrik (Perencanaan 20%, Pelaksanaan 30%, Outcome 30%, Dampak 20%), diperoleh nilai awal ${avgWeighted.toFixed(2)} (setara skor ${toScale4(avgWeighted)} / 4,00).`;

  return {
    mode: "heuristic",
    executiveSummary: execSummary,
    criterionResults: results,
  };
}

function buildCompiledDocumentContext(assessment: AssessmentDetail): string {
  if (assessment.documents.length === 0) {
    return "(Tidak ada file dokumen yang diunggah. Penilaian hanya berdasarkan ringkasan pengajuan.)";
  }

  const MAX_TOTAL = 85000;
  let remaining = MAX_TOTAL;
  const parts: string[] = [];

  for (const doc of assessment.documents) {
    const header = `\n--- FILE: ${doc.original_name} [Jenis: ${getDocTypeLabel(
      doc.doc_type
    )} | Status Ekstraksi: ${doc.extraction_status}] ---\n`;
    const body = (doc.extracted_text || "[Tidak ada teks terekstrak]").slice(
      0,
      Math.max(1000, remaining)
    );
    parts.push(header + body);
    remaining -= body.length;
    if (remaining <= 0) break;
  }

  return parts.join("\n");
}

function clampScore(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
}
