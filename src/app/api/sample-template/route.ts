import { NextResponse } from "next/server";
import ExcelJS from "exceljs";

export async function GET() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Matriks Rencana Aksi RB");
  sheet.columns = [
    { width: 6 },
    { width: 28 },
    { width: 30 },
    { width: 24 },
    { width: 22 },
    { width: 16 },
    { width: 16 },
    { width: 26 },
    { width: 28 },
  ];

  sheet.mergeCells("A1:I1");
  sheet.getCell("A1").value =
    "TEMPLATE MATRIKS RENCANA AKSI & CAPAIAN RB TEMATIK - KEMENKO BIDANG PANGAN";
  sheet.getCell("A1").font = { bold: true, size: 12, color: { argb: "FF064E3B" } };

  sheet.getCell("A2").value = "Unit Kerja / Kedeputian:";
  sheet.getCell("B2").value = "[Isi Nama Kedeputian / Unit Kerja]";
  sheet.getCell("A3").value = "Tematik RB yang Diambil:";
  sheet.getCell("B3").value = "[Misal: Swasembada & Ketahanan Pangan Nasional]";
  sheet.getCell("A4").value = "Periode:";
  sheet.getCell("B4").value = "TW II Tahun 2026";

  const head = sheet.getRow(6);
  head.values = [
    "No",
    "Akar Masalah / Isu Strategis",
    "Rencana Aksi & Terobosan",
    "Keterkaitan Lintas K/L / Unit",
    "Indikator Output & Outcome (SMART)",
    "Target",
    "Realisasi",
    "Dampak Nyata (Impact)",
    "Nomor & Daftar Bukti Dukung",
  ];
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  for (let c = 1; c <= 9; c++) {
    head.getCell(c).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF065F46" },
    };
  }

  const sampleRow = sheet.getRow(7);
  sampleRow.values = [
    1,
    "Belum sinkronnya data pasokan pupuk bersubsidi dan luas tanam antar K/L teknis sehingga distribusi terlambat di 12 provinsi sentra.",
    "Pembentukan Satgas & Dashboard Integrasi Data Pupuk-Tanam Lintas K/L serta penyusunan SKB Percepatan Penyaluran.",
    "Kementan, Kemenko Perekonomian, PT Pupuk Indonesia, Pemerintah Daerah",
    "Outcome: Persentase ketepatan waktu distribusi pupuk bersubsidi pada musim tanam II (%)",
    "90%",
    "92%",
    "Waktu proses verifikasi alokasi pupuk berkurang dari 21 hari menjadi 7 hari kerja.",
    "SK Pokja No. 12/DEP.III/2026, Risalah Rakor 14 Mei 2026, Laporan Realisasi Penyaluran Kementan-Pupuk Indonesia.",
  ];
  sampleRow.alignment = { vertical: "top", wrapText: true };

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Template_Rencana_Aksi_RB_Kemenko_Pangan.xlsx"`,
    },
  });
}
