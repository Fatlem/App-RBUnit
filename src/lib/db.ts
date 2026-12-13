import crypto from "node:crypto";
import { openDatabase, type Database } from "./database";
import { deleteStoredFile } from "./storage";
import {
  DEFAULT_RUBRIC_PILLARS,
  DEFAULT_THEMATICS,
  DEFAULT_UNITS,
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

declare global {
  // eslint-disable-next-line no-var
  var __rbDb: Promise<Database> | undefined;
}

export function getDb(): Promise<Database> {
  if (!globalThis.__rbDb) {
    globalThis.__rbDb = openDatabase()
      .then(async (db) => {
        await seedIfEmpty(db);
        return db;
      })
      .catch((err) => {
        globalThis.__rbDb = undefined;
        throw err;
      });
  }
  return globalThis.__rbDb;
}

async function seedIfEmpty(db: Database) {
  const now = new Date().toISOString();
  const unitCountRow = (await db
    .prepare("SELECT COUNT(*) as cnt FROM units")
    .get()) as { cnt: number };

  if (unitCountRow.cnt === 0) {
    const insertUnit = db.prepare(`
      INSERT INTO units (id, code, name, short_name, lead_role, description, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT DO NOTHING
    `);
    for (const u of DEFAULT_UNITS) {
      (await insertUnit.run(
        u.id,
        u.code,
        u.name,
        u.short_name,
        u.lead_role,
        u.description,
        now
      ));
    }
  }

  const themCountRow = (await db
    .prepare("SELECT COUNT(*) as cnt FROM thematics")
    .get()) as { cnt: number };

  if (themCountRow.cnt === 0) {
    const insertThem = db.prepare(`
      INSERT INTO thematics (id, code, name, category, description, keywords_json, expected_outcomes, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT DO NOTHING
    `);
    for (const t of DEFAULT_THEMATICS) {
      (await insertThem.run(
        t.id,
        t.code,
        t.name,
        t.category,
        t.description,
        JSON.stringify(t.keywords),
        t.expected_outcomes,
        now
      ));
    }
  }

  const pillarCountRow = (await db
    .prepare("SELECT COUNT(*) as cnt FROM rubric_pillars")
    .get()) as { cnt: number };

  if (pillarCountRow.cnt === 0) {
    const insertPillar = db.prepare(`
      INSERT INTO rubric_pillars (id, code, name, description, weight, sort_order)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
    `);
    const insertCriterion = db.prepare(`
      INSERT INTO rubric_criteria (id, pillar_id, code, name, description, weight, levels_json, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
    `);

    for (const p of DEFAULT_RUBRIC_PILLARS) {
      (await insertPillar.run(p.id, p.code, p.name, p.description, p.weight, p.sort_order));
      for (const c of p.criteria) {
        (await insertCriterion.run(
          c.id,
          p.id,
          c.code,
          c.name,
          c.description,
          c.weight,
          JSON.stringify(c.levels),
          c.sort_order
        ));
      }
    }
  }

  const settingsCount = (await db
    .prepare("SELECT COUNT(*) as cnt FROM app_settings")
    .get()) as { cnt: number };
  if (settingsCount.cnt === 0) {
    const insertSetting = db.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING"
    );
    (await insertSetting.run("gemini_model", "gemini-2.5-flash", now));
    (await insertSetting.run(
      "institution_name",
      "Kementerian Koordinator Bidang Pangan",
      now
    ));
    (await insertSetting.run("default_year", "2026", now));
  }
}

// ---------- Units ----------
function toPlain<T extends object>(row: T): T {
  return { ...row };
}

function toPlainList<T extends object>(rows: T[]): T[] {
  return rows.map((r) => ({ ...r }));
}

export async function listUnits(includeInactive = false): Promise<Unit[]> {
  const db = await getDb();
  const sql = includeInactive
    ? "SELECT * FROM units ORDER BY code ASC"
    : "SELECT * FROM units WHERE is_active = 1 ORDER BY code ASC";
  return toPlainList((await db.prepare(sql).all()) as unknown as Unit[]);
}

export async function createUnit(input: {
  code: string;
  name: string;
  short_name: string;
  lead_role?: string;
  description?: string;
}): Promise<Unit> {
  const db = await getDb();
  const id = `unit-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  (await db.prepare(`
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
  ));
  return toPlain(
    (await db.prepare("SELECT * FROM units WHERE id = ?").get(id)) as unknown as Unit
  );
}

export async function updateUnit(
  id: string,
  input: Partial<{
    code: string;
    name: string;
    short_name: string;
    lead_role: string;
    description: string;
    is_active: number;
  }>
): Promise<Unit | null> {
  const db = await getDb();
  const existing = (await db.prepare("SELECT * FROM units WHERE id = ?").get(id)) as
    | Unit
    | undefined;
  if (!existing) return null;

  (await db.prepare(`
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
  ));
  return toPlain(
    (await db.prepare("SELECT * FROM units WHERE id = ?").get(id)) as unknown as Unit
  );
}

// ---------- Thematics ----------
export async function listThematics(includeInactive = false): Promise<Thematic[]> {
  const db = await getDb();
  const sql = includeInactive
    ? "SELECT * FROM thematics ORDER BY code ASC"
    : "SELECT * FROM thematics WHERE is_active = 1 ORDER BY code ASC";
  const rows = (await db.prepare(sql).all()) as Array<
    Omit<Thematic, "keywords"> & { keywords_json: string }
  >;
  return rows.map((r) => ({
    ...r,
    keywords: safeJsonParse<string[]>(r.keywords_json, []),
  }));
}

export async function createThematic(input: {
  code: string;
  name: string;
  category: string;
  description: string;
  keywords: string[];
  expected_outcomes: string;
}): Promise<Thematic> {
  const db = await getDb();
  const id = `them-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  (await db.prepare(`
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
  ));
  const row = (await db.prepare("SELECT * FROM thematics WHERE id = ?").get(id)) as Omit<
    Thematic,
    "keywords"
  > & { keywords_json: string };
  return { ...row, keywords: safeJsonParse<string[]>(row.keywords_json, []) };
}

export async function updateThematic(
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
): Promise<Thematic | null> {
  const db = await getDb();
  const existing = (await db
    .prepare("SELECT * FROM thematics WHERE id = ?")
    .get(id)) as
    | (Omit<Thematic, "keywords"> & { keywords_json: string })
    | undefined;
  if (!existing) return null;

  (await db.prepare(`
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
  ));
  const row = (await db.prepare("SELECT * FROM thematics WHERE id = ?").get(id)) as Omit<
    Thematic,
    "keywords"
  > & { keywords_json: string };
  return { ...row, keywords: safeJsonParse<string[]>(row.keywords_json, []) };
}

// ---------- Rubric ----------
export async function getRubric(): Promise<RubricPillar[]> {
  const db = await getDb();
  const pillars = (await db
    .prepare("SELECT * FROM rubric_pillars ORDER BY sort_order ASC")
    .all()) as Array<Omit<RubricPillar, "criteria">>;
  const criteria = (await db
    .prepare("SELECT * FROM rubric_criteria ORDER BY sort_order ASC")
    .all()) as Array<Omit<RubricCriterion, "levels"> & { levels_json: string }>;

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

export async function saveRubric(pillars: RubricPillar[]): Promise<RubricPillar[]> {
  const database = await getDb();
  await database.transaction(async (db) => {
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

    for (const [pIdx, p] of pillars.entries()) {
      const pId = p.id || `pillar-${crypto.randomUUID().slice(0, 8)}`;
      incomingPillarIds.add(pId);
      const criteriaWeightSum = p.criteria.reduce(
        (acc, c) => acc + Number(c.weight || 0),
        0
      );
      const pillarWeight =
        criteriaWeightSum > 0 ? Number(criteriaWeightSum.toFixed(2)) : p.weight;

      (await upsertPillar.run(
        pId,
        p.code,
        p.name,
        p.description,
        pillarWeight,
        p.sort_order ?? pIdx + 1
      ));

      for (const [cIdx, c] of p.criteria.entries()) {
        const cId = c.id || `crit-${crypto.randomUUID().slice(0, 8)}`;
        incomingCriterionIds.add(cId);
        (await upsertCrit.run(
          cId,
          pId,
          c.code,
          c.name,
          c.description,
          Number(c.weight),
          JSON.stringify(c.levels || []),
          c.sort_order ?? cIdx + 1
        ));
      }
    }

    // Delete removed criteria and pillars only if not keeping them
    const existingCriteria = (await db
      .prepare("SELECT id FROM rubric_criteria")
      .all()) as Array<{ id: string }>;
    for (const row of existingCriteria) {
      if (!incomingCriterionIds.has(row.id)) {
        (await db.prepare("DELETE FROM rubric_criteria WHERE id = ?").run(row.id));
      }
    }
    const existingPillars = (await db
      .prepare("SELECT id FROM rubric_pillars")
      .all()) as Array<{ id: string }>;
    for (const row of existingPillars) {
      if (!incomingPillarIds.has(row.id)) {
        (await db.prepare("DELETE FROM rubric_pillars WHERE id = ?").run(row.id));
      }
    }

  });
  return await getRubric();
}

// ---------- Assessments ----------
export async function listAssessments(filters?: {
  unitId?: string;
  thematicId?: string;
  status?: string;
  year?: number;
}): Promise<Assessment[]> {
  const db = await getDb();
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

  const rows = (await db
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
    .all(...params)) as unknown as Assessment[];

  return toPlainList(rows);
}

export async function getAssessmentDetail(id: string): Promise<AssessmentDetail | null> {
  const db = await getDb();
  const asm = (await db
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
    .get(id)) as Assessment | undefined;

  if (!asm) return null;

  const documents = (await db
    .prepare(
      "SELECT * FROM assessment_documents WHERE assessment_id = ? ORDER BY uploaded_at ASC"
    )
    .all(id)) as unknown as AssessmentDocument[];

  const rawScores = (await db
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
    .all(id)) as Array<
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

  const unit = (await db
    .prepare("SELECT * FROM units WHERE id = ?")
    .get(asm.unit_id)) as Unit | undefined;
  const rawThem = (await db
    .prepare("SELECT * FROM thematics WHERE id = ?")
    .get(asm.thematic_id)) as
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

export async function createAssessment(input: {
  title: string;
  unit_id: string;
  thematic_id: string;
  period_year: number;
  period_quarter: string;
  action_plan_summary?: string;
  outcome_summary?: string;
}): Promise<AssessmentDetail> {
  const db = await getDb();
  const id = `asm-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();

  (await db.prepare(`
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
  ));

  // Initialize empty score rows for all rubric criteria
  const criteria = (await db
    .prepare("SELECT id FROM rubric_criteria ORDER BY sort_order ASC")
    .all()) as Array<{ id: string }>;
  const insertScore = db.prepare(`
    INSERT INTO assessment_scores (id, assessment_id, criterion_id, updated_at)
    VALUES (?, ?, ?, ?)
  `);
  for (const c of criteria) {
    (await insertScore.run(`scr-${crypto.randomUUID().slice(0, 10)}`, id, c.id, now));
  }

  return (await getAssessmentDetail(id))!;
}

export async function deleteAssessment(id: string): Promise<boolean> {
  const db = await getDb();
  const docs = (await db
    .prepare(
      "SELECT stored_name FROM assessment_documents WHERE assessment_id = ?"
    )
    .all(id)) as Array<{ stored_name: string }>;

  const result = (await db.prepare("DELETE FROM assessments WHERE id = ?").run(id));
  if (result.changes > 0) {
    for (const d of docs) await deleteFileIfUnused(d.stored_name);
    return true;
  }
  return false;
}

// Satu file bisa dipakai beberapa dokumen (mis. Excel Renaksi sumber).
async function deleteFileIfUnused(storedName: string) {
  const db = await getDb();
  const row = (await (await db
    .prepare("SELECT COUNT(*) as cnt FROM assessment_documents WHERE stored_name = ?")
    .get(storedName))) as { cnt: number };
  if (row.cnt === 0) await deleteStoredFile(storedName);
}

export async function addAssessmentDocument(input: {
  assessment_id: string;
  doc_type: DocumentType;
  original_name: string;
  stored_name: string;
  mime_type: string;
  file_size: number;
  extracted_text: string;
  extraction_status: "ok" | "empty" | "image_only" | "error";
  notes?: string;
}): Promise<AssessmentDocument> {
  const db = await getDb();
  const id = `doc-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();

  (await db.prepare(`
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
  ));

  (await db.prepare("UPDATE assessments SET updated_at = ? WHERE id = ?").run(
    now,
    input.assessment_id
  ));

  return toPlain(
    (await db
      .prepare("SELECT * FROM assessment_documents WHERE id = ?")
      .get(id)) as unknown as AssessmentDocument
  );
}

export async function removeAssessmentDocument(docId: string): Promise<boolean> {
  const db = await getDb();
  const doc = (await db
    .prepare("SELECT * FROM assessment_documents WHERE id = ?")
    .get(docId)) as AssessmentDocument | undefined;
  if (!doc) return false;

  (await db.prepare("DELETE FROM assessment_documents WHERE id = ?").run(docId));
  await deleteFileIfUnused(doc.stored_name);
  return true;
}

export async function saveAiAnalysisResult(input: {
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
}): Promise<AssessmentDetail> {
  const db = await getDb();
  const now = new Date().toISOString();
  const pillars = await getRubric();

  await db.transaction(async (tx) => {
    const upsertScore = tx.prepare(`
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
      (await upsertScore.run(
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
      ));
    }

  });

  const detail = (await getAssessmentDetail(input.assessmentId))!;
  const aiOverall = calculateWeightedOverallScore(pillars, detail.scores, "ai");
  const finalOverall = calculateWeightedOverallScore(
    pillars,
    detail.scores,
    "evaluator"
  );
  const pred = getPredicate(finalOverall);

  const nextStatus: AssessmentStatus =
    detail.status === "finalized" ? "finalized" : "ai_analyzed";

  (await db.prepare(`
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
  ));

  return (await getAssessmentDetail(input.assessmentId))!;
}

export async function saveEvaluatorReview(input: {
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
}): Promise<AssessmentDetail> {
  const db = await getDb();
  const now = new Date().toISOString();
  const pillars = await getRubric();
  const existingDetail = await getAssessmentDetail(input.assessmentId);
  if (!existingDetail) {
    throw new Error("Penilaian tidak ditemukan.");
  }

  await db.transaction(async (tx) => {
    const updateScore = tx.prepare(`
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
      (await updateScore.run(
        s.evaluator_score,
        s.evaluator_note,
        isOverridden,
        now,
        input.assessmentId,
        s.criterion_id
      ));
    }

  });

  const refreshed = (await getAssessmentDetail(input.assessmentId))!;
  const finalOverall = calculateWeightedOverallScore(
    pillars,
    refreshed.scores,
    "evaluator"
  );
  const pred = getPredicate(finalOverall);

  const nextStatus: AssessmentStatus = input.finalize
    ? "finalized"
    : "in_review";

  (await db.prepare(`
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
  ));

  return (await getAssessmentDetail(input.assessmentId))!;
}

// ---------- Settings ----------
export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = (await db
    .prepare("SELECT value FROM app_settings WHERE key = ?")
    .get(key)) as { value: string } | undefined;
  return row ? row.value : null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  (await db.prepare(`
    INSERT INTO app_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, value, now));
}

export async function getPublicSettings() {
  const dbKey = await getSetting("gemini_api_key");
  const envKey = process.env.GEMINI_API_KEY;
  const effectiveKey = dbKey || envKey || "";
  return {
    has_gemini_key: Boolean(effectiveKey),
    gemini_key_source: dbKey ? "database" : envKey ? "env" : "none",
    gemini_key_masked: effectiveKey
      ? `${effectiveKey.slice(0, 6)}••••••${effectiveKey.slice(-4)}`
      : "",
    gemini_model: await getSetting("gemini_model") || "gemini-2.5-flash",
    institution_name:
      await getSetting("institution_name") || "Kementerian Koordinator Bidang Pangan",
    default_year: Number(await getSetting("default_year") || "2026"),
  };
}

export async function getEffectiveGeminiApiKey(): Promise<string | null> {
  return await getSetting("gemini_api_key") || process.env.GEMINI_API_KEY || null;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
