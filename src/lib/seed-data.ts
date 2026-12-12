import type { RubricLevel } from "./types";

export const DEFAULT_UNITS = [
  {
    id: "unit-deputi-1",
    code: "D1",
    name: "Deputi Bidang Koordinasi Tata Niaga dan Distribusi Pangan",
    short_name: "Deputi I (Tata Niaga & Distribusi)",
    lead_role: "Deputi Bidang Koordinasi Tata Niaga dan Distribusi Pangan",
    description:
      "Mengkoordinasikan perumusan dan pelaksanaan kebijakan tata niaga, stabilisasi pasokan dan harga pangan pokok, cadangan pangan, perdagangan dalam negeri, dan operasionalisasi KDKMP.",
  },
  {
    id: "unit-deputi-2",
    code: "D2",
    name: "Deputi Bidang Koordinasi Usaha Pangan dan Pertanian",
    short_name: "Deputi II (Usaha Pangan & Pertanian)",
    lead_role: "Deputi Bidang Koordinasi Usaha Pangan dan Pertanian",
    description:
      "Mengkoordinasikan peningkatan daya saing usaha pangan dan tanaman pangan, pengembangan bioteknologi benih, penyuluhan pertanian, dan kelembagaan usaha tani.",
  },
  {
    id: "unit-deputi-3",
    code: "D3",
    name: "Deputi Bidang Koordinasi Keterjangkauan dan Keamanan Pangan",
    short_name: "Deputi III (Keterjangkauan & Keamanan)",
    lead_role: "Deputi Bidang Koordinasi Keterjangkauan dan Keamanan Pangan",
    description:
      "Mengkoordinasikan pengelolaan Cadangan Beras Pemerintah, bantuan pangan, ketahanan iklim pertanian, ekosistem mangrove & perhutanan sosial, ekonomi sirkular (PSEL), serta keamanan & mutu pangan (SLHS SPPG).",
  },
  {
    id: "unit-deputi-4",
    code: "D4",
    name: "Deputi Bidang Koordinasi Sumber Daya Maritim",
    short_name: "Deputi IV (Sumber Daya Maritim)",
    lead_role: "Deputi Bidang Koordinasi Sumber Daya Maritim",
    description:
      "Mengkoordinasikan kemitraan rantai pasok perikanan (UPI–SPPG/MBG), tata kelola pergaraman nasional, Kampung Nelayan Merah Putih (KNMP), dan integrasi data BBM subsidi nelayan.",
  },
];

export const DEFAULT_THEMATICS = [
  {
    id: "them-ketahanan-pangan",
    code: "RB-TEM-01",
    name: "Mendukung Ketahanan Pangan Nasional",
    category: "RB Tematik Prioritas Nasional",
    description:
      "Percepatan swasembada dan ketahanan pangan melalui stabilisasi harga pangan pokok/CPP, penguatan daya saing tanaman pangan & penyuluhan, adaptasi iklim & kehutanan sosial, kemitraan perikanan, serta swasembada garam.",
    keywords: [
      "ketahanan pangan",
      "swasembada",
      "stabilisasi harga",
      "cadangan pangan",
      "cadangan beras",
      "cbp",
      "cpp",
      "sphp",
      "benih",
      "bioteknologi",
      "penyuluhan",
      "perpres",
      "permenko",
      "perikanan",
      "gemarikan",
      "garam",
      "perhutanan sosial",
      "mangrove",
      "iklim",
    ],
    expected_outcomes:
      "Terjaganya stabilitas pasokan & harga pangan strategis, meningkatnya daya saing produksi pertanian & maritim, serta terbitnya regulasi/kebijakan lintas K/L yang terimplementasi.",
  },
  {
    id: "them-pengentasan-kemiskinan",
    code: "RB-TEM-02",
    name: "Pengentasan Kemiskinan",
    category: "RB Tematik KemenPANRB",
    description:
      "Intervensi pengentasan kemiskinan melalui operasionalisasi KDKMP di desa/kelurahan, penyaluran bantuan pangan tepat sasaran di 35 provinsi, pembangunan Kampung Nelayan Merah Putih (KNMP), serta tata kelola BBM subsidi nelayan.",
    keywords: [
      "kemiskinan",
      "kdkmp",
      "bantuan pangan",
      "nelayan",
      "knmp",
      "kampung nelayan",
      "bbm subsidi",
      "kusuka",
      "x-star",
      "ntn",
      "ntp",
      "rentan",
      "desa",
      "kelurahan",
      "stunting",
    ],
    expected_outcomes:
      "Meningkatnya akses pangan masyarakat rentan, beroperasinya kelembagaan ekonomi desa/nelayan, dan ketepatan sasaran subsidi serta bantuan pangan.",
  },
  {
    id: "them-peningkatan-investasi",
    code: "RB-TEM-03",
    name: "Peningkatan Investasi",
    category: "RB Tematik KemenPANRB",
    description:
      "Mendorong kepastian regulasi, kelembagaan, dan percepatan investasi infrastruktur lingkungan & ekonomi sirkular termasuk Pengolahan Sampah Menjadi Energi Listrik (PSEL).",
    keywords: [
      "investasi",
      "psel",
      "perpres 109",
      "energi listrik",
      "sampah",
      "ekonomi sirkular",
      "ground breaking",
      "petunjuk teknis",
      "offtaker",
      "regulasi",
    ],
    expected_outcomes:
      "Terbangunnya proyek PSEL di lokasi prioritas dan tersusunnya petunjuk teknis pelaksanaan investasi pengelolaan sampah menjadi energi.",
  },
  {
    id: "them-pendidikan",
    code: "RB-TEM-04",
    name: "Mendorong Peningkatan Akses, Kualitas, dan Mutu Pendidikan",
    category: "RB Tematik Prioritas Nasional",
    description:
      "Peningkatan literasi digital dan kapasitas SDM pengelola Koperasi Desa/Kelurahan Merah Putih (KDKMP) serta masyarakat agar tata kelola koperasi pangan berjalan profesional.",
    keywords: [
      "pendidikan",
      "literasi",
      "literasi digital",
      "kapasitas sdm",
      "kdkmp",
      "pelatihan",
      "koperasi",
      "masyarakat",
    ],
    expected_outcomes:
      "Meningkatnya kapasitas dan literasi digital SDM operasional KDKMP serta masyarakat penerima manfaat.",
  },
  {
    id: "them-kesehatan",
    code: "RB-TEM-05",
    name: "Mendorong Peningkatan Kualitas dan Akses Layanan Kesehatan",
    category: "RB Tematik Prioritas Nasional",
    description:
      "Penjaminan keamanan pangan dan pemenuhan Sertifikat Laik Higiene Sanitasi (SLHS) bagi Satuan Pelayanan Pemenuhan Gizi (SPPG) pada Program Makan Bergizi Gratis (MBG).",
    keywords: [
      "kesehatan",
      "keamanan pangan",
      "slhs",
      "sppg",
      "mbg",
      "makan bergizi gratis",
      "higiene",
      "sanitasi",
      "stunting",
      "gizi",
    ],
    expected_outcomes:
      "Meningkatnya kepatuhan SPPG terhadap standar SLHS di 35 provinsi sehingga pangan program MBG aman, higienis, dan mendukung penurunan stunting.",
  },
];

// Rubrik Resmi berdasarkan RUBRIK PENILAIAN RB TEMATIK.pdf
const LEVELS_A1: RubricLevel[] = [
  {
    min: 88,
    max: 100,
    label: "Skor 4 (Sangat Baik)",
    description:
      "Rencana aksi RB Tematik selaras penuh dengan tema prioritas nasional, terintegrasi dalam Renstra/Renja, dan memiliki indikator outcome yang jelas.",
  },
  {
    min: 68,
    max: 87,
    label: "Skor 3 (Baik)",
    description:
      "Rencana aksi selaras dengan tema RB Tematik dan tercantum dalam dokumen perencanaan, namun indikator outcome belum sepenuhnya terukur.",
  },
  {
    min: 45,
    max: 67,
    label: "Skor 2 (Cukup)",
    description:
      "Rencana aksi ada namun keterkaitannya dengan tema RB Tematik masih umum.",
  },
  {
    min: 20,
    max: 44,
    label: "Skor 1 (Kurang)",
    description: "Rencana aksi kurang relevan dengan tema RB Tematik.",
  },
  {
    min: 0,
    max: 19,
    label: "Skor 0 (Tidak Ada)",
    description: "Tidak terdapat rencana aksi RB Tematik.",
  },
];

const LEVELS_A2: RubricLevel[] = [
  {
    min: 88,
    max: 100,
    label: "Skor 4 (Sangat Baik)",
    description:
      "Seluruh rencana aksi (100%) terealisasi tepat waktu dan sesuai perencanaan, didukung bukti lengkap.",
  },
  {
    min: 68,
    max: 87,
    label: "Skor 3 (Baik)",
    description: "Sebagian besar rencana aksi (≥75%) terealisasi dengan baik.",
  },
  {
    min: 45,
    max: 67,
    label: "Skor 2 (Cukup)",
    description:
      "Rencana aksi terealisasi <75% atau terdapat keterlambatan signifikan.",
  },
  {
    min: 20,
    max: 44,
    label: "Skor 1 (Kurang)",
    description: "Pelaksanaan rencana aksi sangat terbatas.",
  },
  {
    min: 0,
    max: 19,
    label: "Skor 0 (Tidak Ada)",
    description: "Tidak ada pelaksanaan rencana aksi.",
  },
];

const LEVELS_A3: RubricLevel[] = [
  {
    min: 88,
    max: 100,
    label: "Skor 4 (Sangat Baik)",
    description:
      "Outcome tematik terukur, relevan, dan menunjukkan perbaikan nyata lintas sektor.",
  },
  {
    min: 68,
    max: 87,
    label: "Skor 3 (Baik)",
    description:
      "Outcome tematik tercapai namun dampak lintas sektor masih terbatas.",
  },
  {
    min: 45,
    max: 67,
    label: "Skor 2 (Cukup)",
    description:
      "Outcome bersifat output administratif, belum menunjukkan hasil nyata.",
  },
  {
    min: 20,
    max: 44,
    label: "Skor 1 (Kurang)",
    description: "Outcome tidak jelas atau tidak relevan.",
  },
  {
    min: 0,
    max: 19,
    label: "Skor 0 (Tidak Ada)",
    description: "Tidak terdapat outcome.",
  },
];

const LEVELS_A4: RubricLevel[] = [
  {
    min: 88,
    max: 100,
    label: "Skor 4 (Sangat Baik)",
    description:
      "Dampak kebijakan nyata dan berkontribusi langsung pada perbaikan kondisi ketahanan pangan.",
  },
  {
    min: 68,
    max: 87,
    label: "Skor 3 (Baik)",
    description: "Dampak kebijakan ada namun belum signifikan.",
  },
  {
    min: 45,
    max: 67,
    label: "Skor 2 (Cukup)",
    description: "Dampak bersifat tidak langsung atau jangka panjang.",
  },
  {
    min: 20,
    max: 44,
    label: "Skor 1 (Kurang)",
    description: "Dampak tidak dapat ditunjukkan.",
  },
  {
    min: 0,
    max: 19,
    label: "Skor 0 (Tidak Ada)",
    description: "Tidak ada dampak.",
  },
];

export const DEFAULT_RUBRIC_PILLARS = [
  {
    id: "pillar-1",
    code: "A1",
    name: "Perencanaan Tematik",
    description:
      "Menilai keselarasan rencana aksi RB Tematik dengan tema prioritas nasional, keterpaduan dalam dokumen perencanaan, serta kejelasan indikator outcome.",
    weight: 20,
    sort_order: 1,
    criteria: [
      {
        id: "crit-1",
        code: "K1",
        name: "Keselarasan Perencanaan Tematik & Indikator Outcome",
        description:
          "Kesesuaian rencana aksi dengan tema prioritas nasional, kejelasan rumusan permasalahan, sasaran, dan ketajaman indikator outcome yang terukur.",
        weight: 20,
        sort_order: 1,
        levels: LEVELS_A1,
      },
    ],
  },
  {
    id: "pillar-2",
    code: "A2",
    name: "Pelaksanaan Rencana Aksi",
    description:
      "Menilai tingkat realisasi pelaksanaan rencana aksi (TW I–IV), ketepatan waktu, realisasi anggaran, dan kelengkapan bukti dukung.",
    weight: 30,
    sort_order: 2,
    criteria: [
      {
        id: "crit-2",
        code: "K2",
        name: "Realisasi Rencana Aksi, Ketepatan Waktu, & Kelengkapan Bukti",
        description:
          "Persentase realisasi rencana aksi sepanjang TW I–IV, ketercapaian output sesuai target, serta ketersediaan dan validitas tautan/dokumen bukti dukung.",
        weight: 30,
        sort_order: 1,
        levels: LEVELS_A2,
      },
    ],
  },
  {
    id: "pillar-3",
    code: "A3",
    name: "Capaian Outcome Tematik",
    description:
      "Menilai keterukuran dan ketercapaian indikator outcome tematik (bukan sekadar output administratif rapat/laporan) serta perbaikan lintas sektor.",
    weight: 30,
    sort_order: 3,
    criteria: [
      {
        id: "crit-3",
        code: "K3",
        name: "Ketercapaian & Kualitas Outcome Tematik Lintas Sektor",
        description:
          "Ketersediaan angka realisasi indikator outcome, kualitas capaian lintas K/L (regulasi/sistem/implementasi nyata), melampaui output administratif semata.",
        weight: 30,
        sort_order: 1,
        levels: LEVELS_A3,
      },
    ],
  },
  {
    id: "pillar-4",
    code: "A4",
    name: "Dampak (Impact) Kebijakan",
    description:
      "Menilai kontribusi nyata dampak kebijakan terhadap ketahanan pangan nasional, pengentasan kemiskinan, investasi, pendidikan, atau kesehatan masyarakat.",
    weight: 20,
    sort_order: 4,
    criteria: [
      {
        id: "crit-4",
        code: "K4",
        name: "Dampak Nyata Kebijakan terhadap Sektor Pangan & Publik",
        description:
          "Apakah dampak kebijakan bersifat langsung dan nyata dirasakan oleh pemangku kepentingan/masyarakat sektor pangan, bukan sekadar dampak tidak langsung.",
        weight: 20,
        sort_order: 1,
        levels: LEVELS_A4,
      },
    ],
  },
];

export const SAMPLE_DEMO_ASSESSMENT = {
  id: "asm-demo-1",
  title: "Rencana Aksi RB Tematik",
  unit_id: "unit-deputi-1",
  thematic_id: "them-ketahanan-pangan",
  period_year: 2026,
  period_quarter: "Tahunan",
  action_plan_summary: "",
  outcome_summary: "",
  sample_doc_title: "",
  sample_doc_text: "",
  sample_evidence_title: "",
  sample_evidence_text: "",
};
