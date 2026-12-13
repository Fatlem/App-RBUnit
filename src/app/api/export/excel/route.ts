import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getAssessmentDetail, getRubric, listAssessments } from "@/lib/db";
import {
  calculatePillarScores,
  getDocTypeLabel,
  getPredicate,
  getStatusMeta,
  toScale4,
} from "@/lib/rubric-utils";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Sistem Penilaian RB Tematik - Kemenko Bidang Pangan";
  workbook.created = new Date();

  if (id) {
    const detail = await getAssessmentDetail(id);
    if (!detail) {
      return NextResponse.json(
        { error: "Penilaian tidak ditemukan." },
        { status: 404 }
      );
    }

    const pillars = await getRubric();
    const pillarScores = calculatePillarScores(
      pillars,
      detail.scores,
      "evaluator"
    );
    const pred = getPredicate(
      detail.final_overall_score ?? detail.ai_overall_score
    );

    const sheet = workbook.addWorksheet("LKE Penilaian RB");
    sheet.columns = [
      { width: 10 },
      { width: 32 },
      { width: 12 },
      { width: 14 },
      { width: 14 },
      { width: 42 },
      { width: 36 },
    ];

    sheet.mergeCells("A1:G1");
    sheet.getCell("A1").value =
      "LEMBAR KERTAS KERJA EVALUASI (LKE) REFORMASI BIROKRASI TEMATIK";
    sheet.getCell("A1").font = { bold: true, size: 13, color: { argb: "FF064E3B" } };

    sheet.mergeCells("A2:G2");
    sheet.getCell("A2").value = "KEMENTERIAN KOORDINATOR BIDANG PANGAN";
    sheet.getCell("A2").font = { bold: true, size: 11, color: { argb: "FF065F46" } };

    const metaRows = [
      ["Judul Rencana Aksi", detail.title],
      ["Unit Kerja / Kedeputian", detail.unit_name || detail.unit_id],
      ["Tematik RB", `${detail.thematic_name} (${detail.thematic_category || ""})`],
      ["Periode Penilaian", `${detail.period_quarter} Tahun ${detail.period_year}`],
      ["Status Penilaian", getStatusMeta(detail.status).label],
      [
        "Skor Awal AI / Sistem",
        detail.ai_overall_score !== null ? detail.ai_overall_score : "-",
      ],
      [
        "Skor Final Evaluator",
        detail.final_overall_score !== null
          ? `${detail.final_overall_score} (Skala 0-4: ${toScale4(detail.final_overall_score)})`
          : "-",
      ],
      ["Predikat RB", `${pred.code} (${pred.label})`],
      ["Evaluator", detail.evaluator_name || "-"],
      ["Ringkasan Eksekutif", detail.ai_executive_summary || "-"],
      ["Catatan Final Evaluator", detail.evaluator_notes || "-"],
    ];

    let rowIdx = 4;
    for (const [label, val] of metaRows) {
      sheet.getCell(`A${rowIdx}`).value = label;
      sheet.getCell(`A${rowIdx}`).font = { bold: true };
      sheet.mergeCells(`A${rowIdx}:B${rowIdx}`);
      sheet.mergeCells(`C${rowIdx}:G${rowIdx}`);
      sheet.getCell(`C${rowIdx}`).value = val;
      sheet.getCell(`C${rowIdx}`).alignment = { wrapText: true };
      rowIdx++;
    }

    rowIdx += 1;
    sheet.getCell(`A${rowIdx}`).value = "REKAPITULASI PER PILAR RUBRIK";
    sheet.getCell(`A${rowIdx}`).font = { bold: true, size: 11 };
    rowIdx++;

    const pHead = sheet.getRow(rowIdx);
    pHead.values = ["Kode", "Nama Pilar", "Bobot (%)", "Skor Rata-Rata"];
    pHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
    for (let c = 1; c <= 4; c++) {
      pHead.getCell(c).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF065F46" },
      };
    }
    rowIdx++;

    for (const ps of pillarScores) {
      const r = sheet.getRow(rowIdx);
      r.values = [ps.code, ps.name, ps.weight, ps.score ?? "-"];
      rowIdx++;
    }

    rowIdx += 1;
    sheet.getCell(`A${rowIdx}`).value = "RINCIAN PENILAIAN PER KRITERIA";
    sheet.getCell(`A${rowIdx}`).font = { bold: true, size: 11 };
    rowIdx++;

    const cHead = sheet.getRow(rowIdx);
    cHead.values = [
      "Kode",
      "Kriteria Penilaian",
      "Bobot (%)",
      "Skor Awal",
      "Skor Final",
      "Alasan & Bukti Teridentifikasi",
      "Catatan / Rekomendasi Evaluator",
    ];
    cHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
    for (let c = 1; c <= 7; c++) {
      cHead.getCell(c).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF047857" },
      };
    }
    rowIdx++;

    for (const s of detail.scores) {
      const r = sheet.getRow(rowIdx);
      const evidenceBlock = [
        s.ai_reasoning,
        s.ai_evidence_quotes.length > 0
          ? `Kutipan Bukti: ${s.ai_evidence_quotes.join(" | ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const noteBlock = [
        s.evaluator_note ? `Catatan Evaluator: ${s.evaluator_note}` : "",
        s.ai_recommendation ? `Rekomendasi: ${s.ai_recommendation}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      r.values = [
        s.criterion_code || "",
        `${s.criterion_name || ""}\n(${s.pillar_name || ""})`,
        s.criterion_weight ?? 0,
        s.ai_score ?? "-",
        s.evaluator_score ?? s.ai_score ?? "-",
        evidenceBlock || "-",
        noteBlock || "-",
      ];
      r.alignment = { vertical: "top", wrapText: true };
      rowIdx++;
    }

    // Sheet 2: Dokumen
    const docSheet = workbook.addWorksheet("Daftar Dokumen");
    docSheet.columns = [
      { width: 26 },
      { width: 38 },
      { width: 16 },
      { width: 16 },
      { width: 42 },
    ];
    const dHead = docSheet.getRow(1);
    dHead.values = [
      "Jenis Dokumen",
      "Nama File",
      "Ukuran (Bytes)",
      "Status Ekstraksi",
      "Catatan",
    ];
    dHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
    for (let c = 1; c <= 5; c++) {
      dHead.getCell(c).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF065F46" },
      };
    }
    detail.documents.forEach((doc, idx) => {
      const r = docSheet.getRow(idx + 2);
      r.values = [
        getDocTypeLabel(doc.doc_type),
        doc.original_name,
        doc.file_size,
        doc.extraction_status,
        doc.notes || "-",
      ];
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const safeTitle = detail.unit_short_name?.replace(/[^\w\-]/g, "_") || detail.id;
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="LKE_RB_${safeTitle}_${detail.period_year}.xlsx"`,
      },
    });
  }

  // Rekapitulasi seluruh penilaian
  const all = await listAssessments();
  const sheet = workbook.addWorksheet("Rekap Penilaian RB Tematik");
  sheet.columns = [
    { width: 6 },
    { width: 34 },
    { width: 36 },
    { width: 30 },
    { width: 14 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
  ];

  sheet.mergeCells("A1:I1");
  sheet.getCell("A1").value =
    "REKAPITULASI PENILAIAN REFORMASI BIROKRASI TEMATIK - KEMENKO BIDANG PANGAN";
  sheet.getCell("A1").font = { bold: true, size: 13, color: { argb: "FF064E3B" } };

  const header = sheet.getRow(3);
  header.values = [
    "No",
    "Unit Kerja / Kedeputian",
    "Judul Rencana Aksi",
    "Tematik RB",
    "Periode",
    "Status",
    "Skor Awal",
    "Skor Final",
    "Predikat",
  ];
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  for (let c = 1; c <= 9; c++) {
    header.getCell(c).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF065F46" },
    };
  }

  all.forEach((a, i) => {
    const pred = getPredicate(a.final_overall_score ?? a.ai_overall_score);
    const r = sheet.getRow(i + 4);
    r.values = [
      i + 1,
      a.unit_name || a.unit_id,
      a.title,
      a.thematic_name || a.thematic_id,
      `${a.period_quarter} ${a.period_year}`,
      getStatusMeta(a.status).label,
      a.ai_overall_score ?? "-",
      a.final_overall_score ?? "-",
      `${pred.code} (${pred.label})`,
    ];
    r.alignment = { vertical: "top", wrapText: true };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Rekap_Penilaian_RB_Kemenko_Pangan.xlsx"`,
    },
  });
}
