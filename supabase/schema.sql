-- Aman dijalankan berulang: tidak menghapus apa pun.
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
  weight DOUBLE PRECISION NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rubric_criteria (
  id TEXT PRIMARY KEY,
  pillar_id TEXT NOT NULL REFERENCES rubric_pillars(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  weight DOUBLE PRECISION NOT NULL,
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
  ai_overall_score DOUBLE PRECISION,
  final_overall_score DOUBLE PRECISION,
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
  ai_score DOUBLE PRECISION,
  ai_reasoning TEXT NOT NULL DEFAULT '',
  ai_evidence_quotes_json TEXT NOT NULL DEFAULT '[]',
  ai_gaps_json TEXT NOT NULL DEFAULT '[]',
  ai_recommendation TEXT NOT NULL DEFAULT '',
  evaluator_score DOUBLE PRECISION,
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

-- Tutup akses lewat anon key; aplikasi terhubung lewat DATABASE_URL.
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE thematics ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubric_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubric_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Kode unit kerja dan tematik tidak boleh ganda.
create unique index if not exists units_code_unique on units (lower(trim(code)));
create unique index if not exists thematics_code_unique on thematics (lower(trim(code)));
