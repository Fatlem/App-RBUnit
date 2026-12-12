import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  DEFAULT_RUBRIC_PILLARS,
  DEFAULT_THEMATICS,
  DEFAULT_UNITS,
  SAMPLE_DEMO_ASSESSMENT,
} from "./seed-data";
import type {
  AnalysisMode,
  Assessment,
  AssessmentDetail,
  AssessmentDocument,
  AssessmentScore,
  AssessmentStatus,
  DocumentType,
  RubricCriterion,
  RubricLevel,
  RubricPillar,
  Thematic,
  Unit,
} from "./types";
import {
  calculateWeightedOverallScore,
  getPredicate,
} from "./rubric-utils";

const DATA_DIR = path.join(process.cwd(), "data");
export const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const DB_PATH = path.join(DATA_DIR, "rb_kemenko_pangan.db");

declare global {
  // eslint-disable-next-line no-var
  var __rbDb: DatabaseSync | undefined;
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function getDb(): DatabaseSync {
  if (globalThis.__rbDb) {
    return globalThis.__rbDb;
  }

  ensureDirs();
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      lead_role TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS thematics (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      keywords_json TEXT NOT NULL,
      expected_outcomes TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rubric_pillars (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      weight REAL NOT NULL,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rubric_criteria (
      id TEXT PRIMARY KEY,
      pillar_id TEXT NOT NULL REFERENCES rubric_pillars(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      weight REAL NOT NULL,
      levels_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      unit_id TEXT NOT NULL REFERENCES units(id),
      thematic_id TEXT NOT NULL REFERENCES thematics(id),
      period_year INTEGER NOT NULL,
      period_quarter TEXT NOT NULL,
      action_plan_summary TEXT NOT NULL DEFAULT '',
      outcome_summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      analysis_mode TEXT,
      ai_overall_score REAL,
      final_overall_score REAL,
      predicate TEXT,
      ai_executive_summary TEXT NOT NULL DEFAULT '',
      evaluator_name TEXT NOT NULL DEFAULT '',
      evaluator_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      finalized_at TEXT
    );

    CREATE TABLE IF NOT EXISTS assessment_documents (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      extracted_text TEXT NOT NULL DEFAULT '',
      extraction_status TEXT NOT NULL DEFAULT 'ok',
      notes TEXT NOT NULL DEFAULT '',
      uploaded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessment_scores (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      criterion_id TEXT NOT NULL REFERENCES rubric_criteria(id) ON DELETE CASCADE,
      ai_score REAL,
      ai_reasoning TEXT NOT NULL DEFAULT '',
      ai_evidence_quotes_json TEXT NOT NULL DEFAULT '[]',
      ai_gaps_json TEXT NOT NULL DEFAULT '[]',
      ai_recommendation TEXT NOT NULL DEFAULT '',
      evaluator_score REAL,
      evaluator_note TEXT NOT NULL DEFAULT '',
      is_overridden INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(assessment_id, criterion_id)
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  seedIfEmpty(db);
  globalThis.__rbDb = db;
  return db;
}

function seedIfEmpty(db: DatabaseSync) {
  const now = new Date().toISOString();
  const unitCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM units")
    .get() as { cnt: number };

  if (unitCountRow.cnt === 0) {
    const insertUnit = db.prepare(`
      INSERT INTO units (id, code, name, short_name, lead_role, description, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const u of DEFAULT_UNITS) {
      insertUnit.run(
        u.id,
        u.code,
        u.name,
        u.short_name,
        u.lead_role,
        u.description,
        now
      );
    }
  }

  const themCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM thematics")
    .get() as { cnt: number };

  if (themCountRow.cnt === 0) {
    const insertThem = db.prepare(`
      INSERT INTO thematics (id, code, name, category, description, keywords_json, expected_outcomes, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const t of DEFAULT_THEMATICS) {
      insertThem.run(
        t.id,
        t.code,
        t.name,
        t.category,
        t.description,
        JSON.stringify(t.keywords),
        t.expected_outcomes,
        now
      );
    }
  }

  const pillarCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM rubric_pillars")
    .get() as { cnt: number };

  if (pillarCountRow.cnt === 0) {
    const insertPillar = db.prepare(`
      INSERT INTO rubric_pillars (id, code, name, description, weight, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertCriterion = db.prepare(`
      INSERT INTO rubric_criteria (id, pillar_id, code, name, description, weight, levels_json, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of DEFAULT_RUBRIC_PILLARS) {
      insertPillar.run(p.id, p.code, p.name, p.description, p.weight, p.sort_order);
      for (const c of p.criteria) {
        insertCriterion.run(
          c.id,
          p.id,
          c.code,
          c.name,
          c.description,
          c.weight,
          JSON.stringify(c.levels),
          c.sort_order
        );
      }
    }
  }

  const settingsCount = db
    .prepare("SELECT COUNT(*) as cnt FROM app_settings")
    .get() as { cnt: number };
  if (settingsCount.cnt === 0) {
    const insertSetting = db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)"
    );
    insertSetting.run("gemini_model", "gemini-2.5-flash", now);
    insertSetting.run(
      "institution_name",
      "Kementerian Koordinator Bidang Pangan",
      now
    );
    insertSetting.run("default_year", "2026", now);
  }
}

function seedDemoAssessment(db: DatabaseSync, now: string) {
  const demo = SAMPLE_DEMO_ASSESSMENT;
  const doc1File = `${demo.id}-rencana-aksi.txt`;
  const doc2File = `${demo.id}-bukti-dukung.txt`;
  fs.writeFileSync(
    path.join(UPLOADS_DIR, doc1File),
    demo.sample_doc_text,
    "utf8"
  );
  fs.writeFileSync(
    path.join(UPLOADS_DIR, doc2File),
    demo.sample_evidence_text,
    "utf8"
  );

  db.prepare(`
    INSERT INTO assessments (
      id, title, unit_id, thematic_id, period_year, period_quarter,
      action_plan_summary, outcome_summary, status, analysis_mode,
      ai_overall_score, final_overall_score, predicate,
      ai_executive_summary, evaluator_name, evaluator_notes,
      created_at, updated_at, finalized_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    demo.id,
    demo.title,
    demo.unit_id,
    demo.thematic_id,
    demo.period_year,
    demo.period_quarter,
    demo.action_plan_summary,
    demo.outcome_summary,
    "finalized",
    "heuristic",
    86.5,
    87.0,
    "A",
    "Rencana aksi Deputi I sangat selaras dengan tematik Pengendalian Inflasi & Stabilisasi Harga Pangan. Dokumen menunjukkan identifikasi akar masalah disparitas stok/harga, koordinasi lintas 4 K/L & BULOG, indikator outcome terukur (inflasi volatile food 2,18% vs target <=2,50%), serta bukti dukung SK Pokja, Risalah Rakortas, dan data rilis BPS.",
    "Tim Evaluator RB Kemenko Bidang Pangan",
    "Penilaian awal tervalidasi. Seluruh bukti dukung SK Pokja dan data rilis BPS telah diperiksa dan dinyatakan autentik. Disarankan memperluas integrasi data harga harian tingkat kabupaten/kota pada TW III.",
    now,
    now,
    now
  );

  const insertDoc = db.prepare(`
    INSERT INTO assessment_documents (
      id, assessment_id, doc_type, original_name, stored_name,
      mime_type, file_size, extracted_text, extraction_status, notes, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ok', ?, ?)
  `);
  insertDoc.run(
    "doc-demo-1",
    demo.id,
    "rencana_aksi",
    demo.sample_doc_title,
    doc1File,
    "text/plain",
    Buffer.byteLength(demo.sample_doc_text, "utf8"),
    demo.sample_doc_text,
    "Matriks rencana aksi & capaian TW II",
    now
  );
  insertDoc.run(
    "doc-demo-2",
    demo.id,
    "bukti_dukung",
    demo.sample_evidence_title,
    doc2File,
    "text/plain",
    Buffer.byteLength(demo.sample_evidence_text, "utf8"),
    demo.sample_evidence_text,
    "Kompilasi verifikasi SK, risalah rakortas, dan data BPS",
    now
  );

  const demoScores: Array<{
    criterion_id: string;
    ai_score: number;
    evaluator_score: number;
    reasoning: string;
    quotes: string[];
    gaps: string[];
    rec: string;
    note: string;
  }> = [
    {
      criterion_id: "crit-1-1",
      ai_score: 88,
      evaluator_score: 90,
      reasoning:
        "Rencana aksi menyasar langsung akar masalah kesenjangan data stok antar K/L dan disparitas harga di wilayah Timur.",
      quotes: [
        "Kesenjangan data stok pangan antara Kementan, Kemendag, Bapanas, dan Perum BULOG",
        "Disparitas harga beras medium dan minyak goreng di wilayah timur Indonesia",
      ],
      gaps: ["Perlu pemetaan risiko pasokan komoditas hortikultura musiman."],
      rec: "Tambahkan analisis akar masalah untuk komoditas cabai dan bawang merah pada periode berikutnya.",
      note: "Sangat relevan dengan mandat pengendalian volatile food.",
    },
    {
      criterion_id: "crit-1-2",
      ai_score: 90,
      evaluator_score: 90,
      reasoning:
        "Menunjukkan peran koordinasi lintas 5 instansi (Kementan, Kemendag, Bapanas, BULOG, Kemendagri) dan TPID Provinsi.",
      quotes: [
        "Pembentukan Pokja Lintas K/L Sinkronisasi Neraca Pangan Mingguan",
        "Pengendalian Harga Daerah dengan TPID Provinsi",
      ],
      gaps: [],
      rec: "Pertahankan mekanisme pelaporan tindak lanjut oleh masing-masing PIC K/L.",
      note: "Sinergi lintas K/L terbukti melalui risalah rakortas.",
    },
    {
      criterion_id: "crit-1-3",
      ai_score: 85,
      evaluator_score: 85,
      reasoning:
        "Milestone April, Mei, Juni 2026 serta PIC tingkat Asisten Deputi tercantum jelas.",
      quotes: [
        "PIC: Asdep Tata Niaga Pangan Dalam Negeri, Target: April 2026",
        "PIC: Asdep Distribusi dan Logistik Pangan, Target: Mei 2026",
      ],
      gaps: ["Detail tanggal target mingguan belum seluruhnya dijabarkan."],
      rec: "Sertakan jadwal mingguan pada lampiran rencana kerja Pokja.",
      note: "",
    },
    {
      criterion_id: "crit-2-1",
      ai_score: 88,
      evaluator_score: 88,
      reasoning:
        "Indikator sudah membedakan output dan outcome secara kuantitatif (persentase tindak lanjut, tingkat inflasi volatile food, dan disparitas HET).",
      quotes: [
        "Tingkat inflasi komponen bergejolak (volatile food) nasional -> Target: <= 2,50% (YoY)",
        "Penurunan disparitas harga beras medium di wilayah Indonesia Timur -> Target: turun menjadi <= 5%",
      ],
      gaps: [],
      rec: "Indikator sudah memenuhi kaidah SMART.",
      note: "",
    },
    {
      criterion_id: "crit-2-2",
      ai_score: 87,
      evaluator_score: 88,
      reasoning:
        "Realisasi melampaui atau memenuhi target pada seluruh indikator (100% tindak lanjut, inflasi 2,18% vs target <=2,50%).",
      quotes: [
        "Realisasi TW II 2026: 2,18% (berdasarkan rilis resmi BPS Juni 2026)",
        "Realisasi: 100% (4 rekomendasi telah diterbitkan surat tindak lanjut)",
      ],
      gaps: [],
      rec: "Lampirkan tren capaian bulanan April-Juni secara terpisah.",
      note: "Angka realisasi terkonfirmasi dengan rilis BPS.",
    },
    {
      criterion_id: "crit-2-3",
      ai_score: 86,
      evaluator_score: 86,
      reasoning:
        "Dampak terukur berupa penurunan disparitas harga beras wilayah Timur dari 8,4% menjadi 4,7% di atas HET.",
      quotes: [
        "rata-rata disparitas turun dari 8,4% menjadi 4,7%",
      ],
      gaps: ["Belum menampilkan estimasi jumlah rumah tangga/wilayah penerima manfaat langsung SPHP."],
      rec: "Sajikan cakupan kabupaten/kota penerima manfaat operasi pasar.",
      note: "",
    },
    {
      criterion_id: "crit-3-1",
      ai_score: 85,
      evaluator_score: 85,
      reasoning:
        "Tersedia 4 jenis bukti dukung utama: SK Pokja, Risalah Rakortas, Matriks Tindak Lanjut, dan Data BPS.",
      quotes: [
        "SK Pokja Sinkronisasi Neraca Pangan No. 18/DEP.I/04/2026",
        "Notulensi & Daftar Hadir Rakortas Lintas K/L",
      ],
      gaps: ["Lampiran file PDF asli SK bertanda tangan dapat diunggah terpisah untuk arsip digital penuh."],
      rec: "Unggah salinan pindai/PDF SK dan risalah lengkap pada folder bukti dukung.",
      note: "",
    },
    {
      criterion_id: "crit-3-2",
      ai_score: 85,
      evaluator_score: 85,
      reasoning:
        "Substansi bukti selaras langsung dengan rencana aksi dan indikator yang dilaporkan.",
      quotes: [
        "Matriks Tindak Lanjut Rekomendasi Rakortas (Status: 4/4 selesai dilaksanakan)",
      ],
      gaps: [],
      rec: "Pertahankan ketertelusuran tiap indikator terhadap nomor dokumen bukti.",
      note: "",
    },
    {
      criterion_id: "crit-3-3",
      ai_score: 82,
      evaluator_score: 84,
      reasoning:
        "Dokumen mencantumkan nomor nota dinas, tanggal Juni 2026, serta penandatangan resmi tingkat Deputi.",
      quotes: [
        "Nomor Dokumen: ND-112/DEP.I/06/2026",
        "Tanggal: 29 Juni 2026",
      ],
      gaps: [],
      rec: "Pastikan seluruh lampiran daftar hadir menyertakan tanda tangan elektronik/basah.",
      note: "Nomor surat dan periode sesuai TW II 2026.",
    },
  ];

  const insertScore = db.prepare(`
    INSERT INTO assessment_scores (
      id, assessment_id, criterion_id, ai_score, ai_reasoning,
      ai_evidence_quotes_json, ai_gaps_json, ai_recommendation,
      evaluator_score, evaluator_note, is_overridden, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of demoScores) {
    insertScore.run(
      `score-demo-${s.criterion_id}`,
      demo.id,
      s.criterion_id,
      s.ai_score,
      s.reasoning,
      JSON.stringify(s.quotes),
      JSON.stringify(s.gaps),
      s.rec,
      s.evaluator_score,
      s.note,
      s.ai_score !== s.evaluator_score ? 1 : 0,
      now
    );
  }
}

// ---------- Units ----------
function toPlain<T extends object>(row: T): T {
  return { ...row };
}

function toPlainList<T extends object>(rows: T[]): T[] {
  return rows.map((r) => ({ ...r }));
}

export function listUnits(includeInactive = false): Unit[] {
  const db = getDb();
  const sql = includeInactive
    ? "SELECT * FROM units ORDER BY code ASC"
    : "SELECT * FROM units WHERE is_active = 1 ORDER BY code ASC";
  return toPlainList(db.prepare(sql).all() as unknown as Unit[]);
}

export function createUnit(input: {
  code: string;
  name: string;
  short_name: string;
  lead_role?: string;
  description?: string;
}): Unit {
  const db = getDb();
  const id = `unit-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO units (id, code, name, short_name, lead_role, description, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    input.code.trim(),
    input.name.trim(),
    input.short_name.trim(),
    (input.lead_role || "").trim(),
    (input.description || "").trim(),
    now
  );
  return toPlain(
    db.prepare("SELECT * FROM units WHERE id = ?").get(id) as unknown as Unit
  );
}

export function updateUnit(
  id: string,
  input: Partial<{
    code: string;
    name: string;
    short_name: string;
    lead_role: string;
    description: string;
    is_active: number;
  }>
): Unit | null {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM units WHERE id = ?").get(id) as
    | Unit
    | undefined;
  if (!existing) return null;

  db.prepare(`
    UPDATE units
    SET code = ?, name = ?, short_name = ?, lead_role = ?, description = ?, is_active = ?
    WHERE id = ?
  `).run(
    input.code ?? existing.code,
    input.name ?? existing.name,
    input.short_name ?? existing.short_name,
    input.lead_role ?? existing.lead_role,
    input.description ?? existing.description,
    input.is_active ?? existing.is_active,
    id
  );
  return toPlain(
    db.prepare("SELECT * FROM units WHERE id = ?").get(id) as unknown as Unit
  );
}

// ---------- Thematics ----------
export function listThematics(includeInactive = false): Thematic[] {
  const db = getDb();
  const sql = includeInactive
    ? "SELECT * FROM thematics ORDER BY code ASC"
    : "SELECT * FROM thematics WHERE is_active = 1 ORDER BY code ASC";
  const rows = db.prepare(sql).all() as Array<
    Omit<Thematic, "keywords"> & { keywords_json: string }
  >;
  return rows.map((r) => ({
    ...r,
    keywords: safeJsonParse<string[]>(r.keywords_json, []),
  }));
}

export function createThematic(input: {
  code: string;
  name: string;
  category: string;
  description: string;
  keywords: string[];
  expected_outcomes: string;
}): Thematic {
  const db = getDb();
  const id = `them-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO thematics (id, code, name, category, description, keywords_json, expected_outcomes, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    input.code.trim(),
    input.name.trim(),
    input.category.trim(),
    input.description.trim(),
    JSON.stringify(input.keywords),
    input.expected_outcomes.trim(),
    now
  );
  const row = db.prepare("SELECT * FROM thematics WHERE id = ?").get(id) as Omit<
    Thematic,
    "keywords"
  > & { keywords_json: string };
  return { ...row, keywords: safeJsonParse<string[]>(row.keywords_json, []) };
}

export function updateThematic(
  id: string,
  input: Partial<{
    code: string;
    name: string;
    category: string;
    description: string;
    keywords: string[];
    expected_outcomes: string;
    is_active: number;
  }>
): Thematic | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM thematics WHERE id = ?")
    .get(id) as
    | (Omit<Thematic, "keywords"> & { keywords_json: string })
    | undefined;
  if (!existing) return null;

  db.prepare(`
    UPDATE thematics
    SET code = ?, name = ?, category = ?, description = ?, keywords_json = ?, expected_outcomes = ?, is_active = ?
    WHERE id = ?
  `).run(
    input.code ?? existing.code,
    input.name ?? existing.name,
    input.category ?? existing.category,
    input.description ?? existing.description,
    input.keywords ? JSON.stringify(input.keywords) : existing.keywords_json,
    input.expected_outcomes ?? existing.expected_outcomes,
    input.is_active ?? existing.is_active,
    id
  );
  const row = db.prepare("SELECT * FROM thematics WHERE id = ?").get(id) as Omit<
    Thematic,
    "keywords"
  > & { keywords_json: string };
  return { ...row, keywords: safeJsonParse<string[]>(row.keywords_json, []) };
}

// ---------- Rubric ----------
export function getRubric(): RubricPillar[] {
  const db = getDb();
  const pillars = db
    .prepare("SELECT * FROM rubric_pillars ORDER BY sort_order ASC")
    .all() as Array<Omit<RubricPillar, "criteria">>;
  const criteria = db
    .prepare("SELECT * FROM rubric_criteria ORDER BY sort_order ASC")
    .all() as Array<Omit<RubricCriterion, "levels"> & { levels_json: string }>;

  return pillars.map((p) => ({
    ...p,
    criteria: criteria
      .filter((c) => c.pillar_id === p.id)
      .map((c) => ({
        id: c.id,
        pillar_id: c.pillar_id,
        code: c.code,
        name: c.name,
        description: c.description,
        weight: c.weight,
        sort_order: c.sort_order,
        levels: safeJsonParse<RubricLevel[]>(c.levels_json, []),
      })),
  }));
}

export function saveRubric(pillars: RubricPillar[]): RubricPillar[] {
  const db = getDb();
  db.exec("BEGIN TRANSACTION;");
  try {
    const upsertPillar = db.prepare(`
      INSERT INTO rubric_pillars (id, code, name, description, weight, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        code = excluded.code,
        name = excluded.name,
        description = excluded.description,
        weight = excluded.weight,
        sort_order = excluded.sort_order
    `);

    const upsertCrit = db.prepare(`
      INSERT INTO rubric_criteria (id, pillar_id, code, name, description, weight, levels_json, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        pillar_id = excluded.pillar_id,
        code = excluded.code,
        name = excluded.name,
        description = excluded.description,
        weight = excluded.weight,
        levels_json = excluded.levels_json,
        sort_order = excluded.sort_order
    `);

    const incomingPillarIds = new Set<string>();
    const incomingCriterionIds = new Set<string>();

    pillars.forEach((p, pIdx) => {
      const pId = p.id || `pillar-${crypto.randomUUID().slice(0, 8)}`;
      incomingPillarIds.add(pId);
      const criteriaWeightSum = p.criteria.reduce(
        (acc, c) => acc + Number(c.weight || 0),
        0
      );
      const pillarWeight =
        criteriaWeightSum > 0 ? Number(criteriaWeightSum.toFixed(2)) : p.weight;

      upsertPillar.run(
        pId,
        p.code,
        p.name,
        p.description,
        pillarWeight,
        p.sort_order ?? pIdx + 1
      );

      p.criteria.forEach((c, cIdx) => {
        const cId = c.id || `crit-${crypto.randomUUID().slice(0, 8)}`;
        incomingCriterionIds.add(cId);
        upsertCrit.run(
          cId,
          pId,
          c.code,
          c.name,
          c.description,
          Number(c.weight),
          JSON.stringify(c.levels || []),
          c.sort_order ?? cIdx + 1
        );
      });
    });

    // Delete removed criteria and pillars only if not keeping them
    const existingCriteria = db
      .prepare("SELECT id FROM rubric_criteria")
      .all() as Array<{ id: string }>;
    for (const row of existingCriteria) {
      if (!incomingCriterionIds.has(row.id)) {
        db.prepare("DELETE FROM rubric_criteria WHERE id = ?").run(row.id);
      }
    }
    const existingPillars = db
      .prepare("SELECT id FROM rubric_pillars")
      .all() as Array<{ id: string }>;
    for (const row of existingPillars) {
      if (!incomingPillarIds.has(row.id)) {
        db.prepare("DELETE FROM rubric_pillars WHERE id = ?").run(row.id);
      }
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
  return getRubric();
}

// ---------- Assessments ----------
export function listAssessments(filters?: {
  unitId?: string;
  thematicId?: string;
  status?: string;
  year?: number;
}): Assessment[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.unitId) {
    conditions.push("a.unit_id = ?");
    params.push(filters.unitId);
  }
  if (filters?.thematicId) {
    conditions.push("a.thematic_id = ?");
    params.push(filters.thematicId);
  }
  if (filters?.status) {
    conditions.push("a.status = ?");
    params.push(filters.status);
  }
  if (filters?.year) {
    conditions.push("a.period_year = ?");
    params.push(filters.year);
  }

  const whereSql =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = db
    .prepare(
      `
      SELECT
        a.*,
        u.name AS unit_name,
        u.short_name AS unit_short_name,
        t.name AS thematic_name,
        t.category AS thematic_category,
        (SELECT COUNT(*) FROM assessment_documents d WHERE d.assessment_id = a.id) AS doc_count
      FROM assessments a
      LEFT JOIN units u ON u.id = a.unit_id
      LEFT JOIN thematics t ON t.id = a.thematic_id
      ${whereSql}
      ORDER BY a.updated_at DESC
    `
    )
    .all(...params) as unknown as Assessment[];

  return toPlainList(rows);
}

export function getAssessmentDetail(id: string): AssessmentDetail | null {
  const db = getDb();
  const asm = db
    .prepare(
      `
      SELECT
        a.*,
        u.name AS unit_name,
        u.short_name AS unit_short_name,
        t.name AS thematic_name,
        t.category AS thematic_category
      FROM assessments a
      LEFT JOIN units u ON u.id = a.unit_id
      LEFT JOIN thematics t ON t.id = a.thematic_id
      WHERE a.id = ?
    `
    )
    .get(id) as Assessment | undefined;

  if (!asm) return null;

  const documents = db
    .prepare(
      "SELECT * FROM assessment_documents WHERE assessment_id = ? ORDER BY uploaded_at ASC"
    )
    .all(id) as unknown as AssessmentDocument[];

  const rawScores = db
    .prepare(
      `
      SELECT
        s.*,
        c.code AS criterion_code,
        c.name AS criterion_name,
        c.weight AS criterion_weight,
        c.pillar_id AS pillar_id,
        p.name AS pillar_name
      FROM assessment_scores s
      JOIN rubric_criteria c ON c.id = s.criterion_id
      JOIN rubric_pillars p ON p.id = c.pillar_id
      WHERE s.assessment_id = ?
      ORDER BY p.sort_order ASC, c.sort_order ASC
    `
    )
    .all(id) as Array<
    Omit<
      AssessmentScore,
      "ai_evidence_quotes" | "ai_gaps" | "is_overridden"
    > & {
      ai_evidence_quotes_json: string;
      ai_gaps_json: string;
      is_overridden: number;
    }
  >;

  const scores: AssessmentScore[] = rawScores.map((r) => ({
    ...r,
    ai_evidence_quotes: safeJsonParse<string[]>(r.ai_evidence_quotes_json, []),
    ai_gaps: safeJsonParse<string[]>(r.ai_gaps_json, []),
    is_overridden: Boolean(r.is_overridden),
  }));

  const unit = db
    .prepare("SELECT * FROM units WHERE id = ?")
    .get(asm.unit_id) as Unit | undefined;
  const rawThem = db
    .prepare("SELECT * FROM thematics WHERE id = ?")
    .get(asm.thematic_id) as
    | (Omit<Thematic, "keywords"> & { keywords_json: string })
    | undefined;
  const thematic = rawThem
    ? {
        ...rawThem,
        keywords: safeJsonParse<string[]>(rawThem.keywords_json, []),
      }
    : undefined;

  return {
    ...toPlain(asm),
    documents: toPlainList(documents),
    scores,
    unit: unit ? toPlain(unit) : undefined,
    thematic,
  };
}

export function createAssessment(input: {
  title: string;
  unit_id: string;
  thematic_id: string;
  period_year: number;
  period_quarter: string;
  action_plan_summary?: string;
  outcome_summary?: string;
}): AssessmentDetail {
  const db = getDb();
  const id = `asm-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO assessments (
      id, title, unit_id, thematic_id, period_year, period_quarter,
      action_plan_summary, outcome_summary, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
  `).run(
    id,
    input.title.trim(),
    input.unit_id,
    input.thematic_id,
    input.period_year,
    input.period_quarter,
    (input.action_plan_summary || "").trim(),
    (input.outcome_summary || "").trim(),
    now,
    now
  );

  // Initialize empty score rows for all rubric criteria
  const criteria = db
    .prepare("SELECT id FROM rubric_criteria ORDER BY sort_order ASC")
    .all() as Array<{ id: string }>;
  const insertScore = db.prepare(`
    INSERT INTO assessment_scores (id, assessment_id, criterion_id, updated_at)
    VALUES (?, ?, ?, ?)
  `);
  for (const c of criteria) {
    insertScore.run(`scr-${crypto.randomUUID().slice(0, 10)}`, id, c.id, now);
  }

  return getAssessmentDetail(id)!;
}

export function deleteAssessment(id: string): boolean {
  const db = getDb();
  const docs = db
    .prepare(
      "SELECT stored_name FROM assessment_documents WHERE assessment_id = ?"
    )
    .all(id) as Array<{ stored_name: string }>;

  const result = db.prepare("DELETE FROM assessments WHERE id = ?").run(id);
  if (result.changes > 0) {
    for (const d of docs) {
      const filePath = path.join(UPLOADS_DIR, d.stored_name);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
    return true;
  }
  return false;
}

export function addAssessmentDocument(input: {
  assessment_id: string;
  doc_type: DocumentType;
  original_name: string;
  stored_name: string;
  mime_type: string;
  file_size: number;
  extracted_text: string;
  extraction_status: "ok" | "empty" | "image_only" | "error";
  notes?: string;
}): AssessmentDocument {
  const db = getDb();
  const id = `doc-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO assessment_documents (
      id, assessment_id, doc_type, original_name, stored_name,
      mime_type, file_size, extracted_text, extraction_status, notes, uploaded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.assessment_id,
    input.doc_type,
    input.original_name,
    input.stored_name,
    input.mime_type,
    input.file_size,
    input.extracted_text,
    input.extraction_status,
    input.notes || "",
    now
  );

  db.prepare("UPDATE assessments SET updated_at = ? WHERE id = ?").run(
    now,
    input.assessment_id
  );

  return toPlain(
    db
      .prepare("SELECT * FROM assessment_documents WHERE id = ?")
      .get(id) as unknown as AssessmentDocument
  );
}

export function removeAssessmentDocument(docId: string): boolean {
  const db = getDb();
  const doc = db
    .prepare("SELECT * FROM assessment_documents WHERE id = ?")
    .get(docId) as AssessmentDocument | undefined;
  if (!doc) return false;

  db.prepare("DELETE FROM assessment_documents WHERE id = ?").run(docId);
  const filePath = path.join(UPLOADS_DIR, doc.stored_name);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
  return true;
}

export function saveAiAnalysisResult(input: {
  assessmentId: string;
  mode: AnalysisMode;
  executiveSummary: string;
  criterionResults: Array<{
    criterion_id: string;
    score: number;
    reasoning: string;
    evidence_quotes: string[];
    gaps: string[];
    recommendation: string;
  }>;
}): AssessmentDetail {
  const db = getDb();
  const now = new Date().toISOString();
  const pillars = getRubric();

  db.exec("BEGIN TRANSACTION;");
  try {
    const upsertScore = db.prepare(`
      INSERT INTO assessment_scores (
        id, assessment_id, criterion_id, ai_score, ai_reasoning,
        ai_evidence_quotes_json, ai_gaps_json, ai_recommendation,
        evaluator_score, is_overridden, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      ON CONFLICT(assessment_id, criterion_id) DO UPDATE SET
        ai_score = excluded.ai_score,
        ai_reasoning = excluded.ai_reasoning,
        ai_evidence_quotes_json = excluded.ai_evidence_quotes_json,
        ai_gaps_json = excluded.ai_gaps_json,
        ai_recommendation = excluded.ai_recommendation,
        evaluator_score = CASE
          WHEN assessment_scores.is_overridden = 1 THEN assessment_scores.evaluator_score
          ELSE excluded.ai_score
        END,
        updated_at = excluded.updated_at
    `);

    for (const r of input.criterionResults) {
      upsertScore.run(
        `scr-${crypto.randomUUID().slice(0, 10)}`,
        input.assessmentId,
        r.criterion_id,
        r.score,
        r.reasoning,
        JSON.stringify(r.evidence_quotes),
        JSON.stringify(r.gaps),
        r.recommendation,
        r.score,
        now
      );
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }

  const detail = getAssessmentDetail(input.assessmentId)!;
  const aiOverall = calculateWeightedOverallScore(pillars, detail.scores, "ai");
  const finalOverall = calculateWeightedOverallScore(
    pillars,
    detail.scores,
    "evaluator"
  );
  const pred = getPredicate(finalOverall);

  const nextStatus: AssessmentStatus =
    detail.status === "finalized" ? "finalized" : "ai_analyzed";

  db.prepare(`
    UPDATE assessments
    SET
      status = ?,
      analysis_mode = ?,
      ai_overall_score = ?,
      final_overall_score = ?,
      predicate = ?,
      ai_executive_summary = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    nextStatus,
    input.mode,
    aiOverall,
    finalOverall,
    pred.code,
    input.executiveSummary,
    now,
    input.assessmentId
  );

  return getAssessmentDetail(input.assessmentId)!;
}

export function saveEvaluatorReview(input: {
  assessmentId: string;
  evaluatorName: string;
  evaluatorNotes: string;
  actionPlanSummary?: string;
  outcomeSummary?: string;
  finalize?: boolean;
  scores: Array<{
    criterion_id: string;
    evaluator_score: number | null;
    evaluator_note: string;
  }>;
}): AssessmentDetail {
  const db = getDb();
  const now = new Date().toISOString();
  const pillars = getRubric();
  const existingDetail = getAssessmentDetail(input.assessmentId);
  if (!existingDetail) {
    throw new Error("Penilaian tidak ditemukan.");
  }

  db.exec("BEGIN TRANSACTION;");
  try {
    const updateScore = db.prepare(`
      UPDATE assessment_scores
      SET evaluator_score = ?, evaluator_note = ?, is_overridden = ?, updated_at = ?
      WHERE assessment_id = ? AND criterion_id = ?
    `);

    for (const s of input.scores) {
      const prev = existingDetail.scores.find(
        (x) => x.criterion_id === s.criterion_id
      );
      const isOverridden =
        prev && prev.ai_score !== null && s.evaluator_score !== null
          ? Math.abs(prev.ai_score - s.evaluator_score) > 0.01
            ? 1
            : 0
          : s.evaluator_score !== null
            ? 1
            : 0;
      updateScore.run(
        s.evaluator_score,
        s.evaluator_note,
        isOverridden,
        now,
        input.assessmentId,
        s.criterion_id
      );
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }

  const refreshed = getAssessmentDetail(input.assessmentId)!;
  const finalOverall = calculateWeightedOverallScore(
    pillars,
    refreshed.scores,
    "evaluator"
  );
  const pred = getPredicate(finalOverall);

  const nextStatus: AssessmentStatus = input.finalize
    ? "finalized"
    : "in_review";

  db.prepare(`
    UPDATE assessments
    SET
      status = ?,
      final_overall_score = ?,
      predicate = ?,
      evaluator_name = ?,
      evaluator_notes = ?,
      action_plan_summary = COALESCE(?, action_plan_summary),
      outcome_summary = COALESCE(?, outcome_summary),
      updated_at = ?,
      finalized_at = CASE WHEN ? = 1 THEN ? ELSE finalized_at END
    WHERE id = ?
  `).run(
    nextStatus,
    finalOverall,
    pred.code,
    input.evaluatorName,
    input.evaluatorNotes,
    input.actionPlanSummary ?? null,
    input.outcomeSummary ?? null,
    now,
    input.finalize ? 1 : 0,
    now,
    input.assessmentId
  );

  return getAssessmentDetail(input.assessmentId)!;
}

// ---------- Settings ----------
export function getSetting(key: string): string | null {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM app_settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO app_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, value, now);
}

export function getPublicSettings() {
  const dbKey = getSetting("gemini_api_key");
  const envKey = process.env.GEMINI_API_KEY;
  const effectiveKey = dbKey || envKey || "";
  return {
    has_gemini_key: Boolean(effectiveKey),
    gemini_key_source: dbKey ? "database" : envKey ? "env" : "none",
    gemini_key_masked: effectiveKey
      ? `${effectiveKey.slice(0, 6)}••••••${effectiveKey.slice(-4)}`
      : "",
    gemini_model: getSetting("gemini_model") || "gemini-2.5-flash",
    institution_name:
      getSetting("institution_name") || "Kementerian Koordinator Bidang Pangan",
    default_year: Number(getSetting("default_year") || "2026"),
  };
}

export function getEffectiveGeminiApiKey(): string | null {
  return getSetting("gemini_api_key") || process.env.GEMINI_API_KEY || null;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
