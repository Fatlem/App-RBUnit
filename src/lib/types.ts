export type AssessmentStatus =
  | "draft"
  | "ai_analyzed"
  | "in_review"
  | "finalized";

export type AnalysisMode = "gemini" | "heuristic" | "manual" | null;

export type DocumentType = "rencana_aksi" | "laporan_hasil" | "bukti_dukung";

export interface Unit {
  id: string;
  code: string;
  name: string;
  short_name: string;
  lead_role: string;
  description: string;
  is_active: number;
  created_at: string;
}

export interface Thematic {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string;
  keywords: string[];
  expected_outcomes: string;
  is_active: number;
  created_at: string;
}

export interface RubricLevel {
  min: number;
  max: number;
  label: string;
  description: string;
}

export interface RubricCriterion {
  id: string;
  pillar_id: string;
  code: string;
  name: string;
  description: string;
  weight: number;
  levels: RubricLevel[];
  sort_order: number;
}

export interface RubricPillar {
  id: string;
  code: string;
  name: string;
  description: string;
  weight: number;
  sort_order: number;
  criteria: RubricCriterion[];
}

export interface AssessmentDocument {
  id: string;
  assessment_id: string;
  doc_type: DocumentType;
  original_name: string;
  stored_name: string;
  mime_type: string;
  file_size: number;
  extracted_text: string;
  extraction_status: "ok" | "empty" | "image_only" | "error";
  notes: string;
  uploaded_at: string;
}

export interface AssessmentScore {
  id: string;
  assessment_id: string;
  criterion_id: string;
  criterion_code?: string;
  criterion_name?: string;
  criterion_weight?: number;
  pillar_id?: string;
  pillar_name?: string;
  ai_score: number | null;
  ai_reasoning: string;
  ai_evidence_quotes: string[];
  ai_gaps: string[];
  ai_recommendation: string;
  evaluator_score: number | null;
  evaluator_note: string;
  is_overridden: boolean;
  updated_at: string;
}

export interface Assessment {
  id: string;
  title: string;
  unit_id: string;
  unit_name?: string;
  unit_short_name?: string;
  thematic_id: string;
  thematic_name?: string;
  thematic_category?: string;
  period_year: number;
  period_quarter: string;
  action_plan_summary: string;
  outcome_summary: string;
  status: AssessmentStatus;
  analysis_mode: AnalysisMode;
  ai_overall_score: number | null;
  final_overall_score: number | null;
  predicate: string | null;
  ai_executive_summary: string;
  evaluator_name: string;
  evaluator_notes: string;
  created_at: string;
  updated_at: string;
  finalized_at: string | null;
  doc_count?: number;
}

export interface AssessmentDetail extends Assessment {
  documents: AssessmentDocument[];
  scores: AssessmentScore[];
  unit?: Unit;
  thematic?: Thematic;
}

export interface PredicateInfo {
  code: string;
  label: string;
  description: string;
  colorClass: string;
  badgeClass: string;
}
