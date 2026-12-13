import { notFound } from "next/navigation";
import { getAssessmentDetail, getPublicSettings, getRubric } from "@/lib/db";
import {
  calculatePillarScores,
  getDocTypeLabel,
  getPredicate,
  getStatusMeta,
  toScale4,
} from "@/lib/rubric-utils";
import { PrintToolbar } from "@/components/PrintToolbar";

export const dynamic = "force-dynamic";

export default async function AssessmentReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getAssessmentDetail(id);
  if (!detail) {
    notFound();
  }

  const pillars = await getRubric();
  const settings = await getPublicSettings();
  const pillarScores = calculatePillarScores(pillars, detail.scores, "evaluator");
  const finalScore = detail.final_overall_score ?? detail.ai_overall_score;
  const pred = getPredicate(finalScore);
  const statusMeta = getStatusMeta(detail.status);

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      <PrintToolbar assessmentId={detail.id} />

      <div className="print-only-container max-w-[210mm] mx-auto mt-6 bg-white p-8 sm:p-10 shadow-md border border-slate-200 text-slate-900 space-y-6">
        {/* Kop Surat Resmi */}
        <div className="border-b-4 border-double border-slate-900 pb-4 text-center space-y-1">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-700">
            Republik Indonesia
          </p>
          <h1 className="text-base sm:text-lg font-extrabold uppercase tracking-wide">
            {settings.institution_name}
          </h1>
          <p className="text-xs text-slate-600">
            Tim Evaluator Reformasi Birokrasi Tematik Unit Kerja / Kedeputian
          </p>
        </div>

        <div className="text-center space-y-1">
          <h2 className="text-sm sm:text-base font-bold uppercase underline underline-offset-4">
            Lembar Hasil Evaluasi (LHE) Reformasi Birokrasi Tematik
          </h2>
          <p className="text-xs text-slate-600">
            Periode {detail.period_quarter} Tahun {detail.period_year} • Status:{" "}
            {statusMeta.label}
          </p>
        </div>

        {/* Identitas */}
        <table className="w-full text-xs border border-slate-300 border-collapse">
          <tbody>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold w-48">
                Unit Kerja / Kedeputian
              </td>
              <td className="border border-slate-300 px-3 py-2">
                {detail.unit_name}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                Tematik RB yang Diambil
              </td>
              <td className="border border-slate-300 px-3 py-2">
                {detail.thematic_name} ({detail.thematic_category})
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                Judul Rencana Aksi
              </td>
              <td className="border border-slate-300 px-3 py-2 font-medium">
                {detail.title}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-semibold">
                Skor Akhir & Predikat
              </td>
              <td className="border border-slate-300 px-3 py-2">
                <strong className="text-sm tabular-nums">
                  {finalScore !== null ? finalScore.toFixed(2) : "-"}
                </strong>{" "}
                {finalScore !== null && (
                  <span className="text-slate-600 tabular-nums">
                    (Skala 0–4: {toScale4(finalScore)?.toFixed(2)})
                  </span>
                )}{" "}
                — Predikat <strong>{pred.code}</strong> ({pred.label})
              </td>
            </tr>
          </tbody>
        </table>

        {/* Nilai Per Pilar */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            I. Rekapitulasi Nilai per Pilar Rubrik
          </h3>
          <table className="w-full text-xs border border-slate-300 border-collapse">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-3 py-2 text-left">
                  Kode
                </th>
                <th className="border border-slate-300 px-3 py-2 text-left">
                  Pilar Penilaian
                </th>
                <th className="border border-slate-300 px-3 py-2 text-center">
                  Bobot
                </th>
                <th className="border border-slate-300 px-3 py-2 text-center">
                  Nilai
                </th>
              </tr>
            </thead>
            <tbody>
              {pillarScores.map((ps) => (
                <tr key={ps.pillarId}>
                  <td className="border border-slate-300 px-3 py-2 font-semibold">
                    {ps.code}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">{ps.name}</td>
                  <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                    {ps.weight}%
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-center font-bold tabular-nums">
                    {ps.score !== null ? ps.score.toFixed(2) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Rincian Kriteria */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            II. Rincian Penilaian Kriteria & Verifikasi Bukti Dukung
          </h3>
          <table className="w-full text-[11px] border border-slate-300 border-collapse">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2.5 py-2 text-left w-14">
                  Kode
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-left">
                  Kriteria Penilaian
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-center w-14">
                  Bobot
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-center w-16">
                  Skor
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-left">
                  Temuan & Catatan Evaluator
                </th>
              </tr>
            </thead>
            <tbody>
              {detail.scores.map((s) => (
                <tr key={s.id}>
                  <td className="border border-slate-300 px-2.5 py-2 font-bold align-top">
                    {s.criterion_code}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 align-top">
                    <p className="font-semibold">{s.criterion_name}</p>
                    <p className="text-[10px] text-slate-500">{s.pillar_name}</p>
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center align-top tabular-nums">
                    {s.criterion_weight}%
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center font-bold align-top tabular-nums">
                    {(s.evaluator_score ?? s.ai_score) !== null
                      ? (s.evaluator_score ?? s.ai_score)
                      : "-"}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 align-top space-y-1">
                    {s.ai_reasoning && <p>{s.ai_reasoning}</p>}
                    {s.evaluator_note && (
                      <p className="font-semibold text-slate-800">
                        Catatan Evaluator: {s.evaluator_note}
                      </p>
                    )}
                    {s.ai_recommendation && (
                      <p className="text-slate-600">
                        Rekomendasi: {s.ai_recommendation}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Dokumen Terlampir */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            III. Daftar Dokumen & Bukti Dukung yang Diverifikasi (
            {detail.documents.length} File)
          </h3>
          <ul className="list-disc pl-5 text-xs space-y-1">
            {detail.documents.length === 0 ? (
              <li className="text-slate-500">Tidak ada lampiran dokumen.</li>
            ) : (
              detail.documents.map((d) => (
                <li key={d.id}>
                  <strong>[{getDocTypeLabel(d.doc_type)}]</strong>{" "}
                  {d.original_name}
                </li>
              ))
            )}
          </ul>
        </div>

        {/* Ringkasan & Catatan Final */}
        <div className="space-y-2 border border-slate-300 rounded p-3.5 bg-slate-50/70 text-xs">
          <p className="font-bold uppercase text-slate-800">
            IV. Kesimpulan & Rekomendasi Akhir
          </p>
          {detail.ai_executive_summary && (
            <p className="leading-relaxed">{detail.ai_executive_summary}</p>
          )}
          {detail.evaluator_notes && (
            <p className="leading-relaxed font-medium pt-1 border-t border-slate-200">
              Catatan Pengesahan Evaluator: {detail.evaluator_notes}
            </p>
          )}
        </div>

        {/* Tanda Tangan */}
        <div className="pt-4 flex justify-end text-xs">
          <div className="w-72 text-center space-y-14">
            <div>
              <p>Jakarta, {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</p>
              <p className="font-semibold">Tim Evaluator RB Tematik</p>
            </div>
            <div>
              <p className="font-bold underline underline-offset-4">
                {detail.evaluator_name || "Tim Evaluator RB Kemenko Bidang Pangan"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
