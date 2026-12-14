/**
 * Lapisan database dengan dua mode:
 * - tanpa DATABASE_URL : SQLite lokal (data/rb_kemenko_pangan.db), seperti semula.
 * - dengan DATABASE_URL: Postgres Supabase.
 */
import fs from "node:fs";
import path from "node:path";

export const IS_CLOUD = Boolean(process.env.DATABASE_URL);

export interface Statement {
  get(...params: unknown[]): Promise<unknown>;
  all(...params: unknown[]): Promise<unknown[]>;
  run(...params: unknown[]): Promise<{ changes: number }>;
}

export interface Queryable {
  prepare(sql: string): Statement;
}

export interface Database extends Queryable {
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
}

export async function openDatabase(): Promise<Database> {
  if (IS_CLOUD) return openPostgres(process.env.DATABASE_URL!);
  if (process.env.VERCEL || process.env.NETLIFY) {
    throw new Error("DATABASE_URL belum diisi di environment variable hosting.");
  }
  return openSqlite();
}

/** Muat node:sqlite tanpa peringatan "experimental" (Next.js dev menampilkannya sebagai error). */
async function loadSqlite() {
  const original = process.emitWarning;
  process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
    if (String(warning).includes("SQLite is an experimental feature")) return;
    Reflect.apply(original, process, [warning, ...args]);
  }) as typeof process.emitWarning;
  try {
    return await import("node:sqlite");
  } finally {
    process.emitWarning = original;
  }
}

async function openSqlite(): Promise<Database> {
  const { DatabaseSync } = await loadSqlite();
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const raw = new DatabaseSync(path.join(dataDir, "rb_kemenko_pangan.db"));
  raw.exec("PRAGMA journal_mode = WAL;");
  raw.exec("PRAGMA foreign_keys = ON;");
  raw.exec(SQLITE_SCHEMA);

  // Antrean supaya query lain tidak menyelip di tengah transaksi.
  let chain: Promise<unknown> = Promise.resolve();
  function locked<T>(fn: () => T | Promise<T>): Promise<T> {
    const result = chain.then(fn);
    chain = result.catch(() => undefined);
    return result;
  }

  type Param = string | number | null;
  const direct = (sql: string): Statement => ({
    get: async (...p) => raw.prepare(sql).get(...(p as Param[])),
    all: async (...p) => raw.prepare(sql).all(...(p as Param[])),
    run: async (...p) => ({
      changes: Number(raw.prepare(sql).run(...(p as Param[])).changes),
    }),
  });

  return {
    prepare: (sql) => ({
      get: (...p) => locked(() => direct(sql).get(...p)),
      all: (...p) => locked(() => direct(sql).all(...p)),
      run: (...p) => locked(() => direct(sql).run(...p)),
    }),
    transaction: (fn) =>
      locked(async () => {
        raw.exec("BEGIN");
        try {
          const result = await fn({ prepare: direct });
          raw.exec("COMMIT");
          return result;
        } catch (err) {
          raw.exec("ROLLBACK");
          throw err;
        }
      }),
  };
}

async function openPostgres(url: string): Promise<Database> {
  const { default: postgres } = await import("postgres");
  const client = postgres(url, {
    // Wajib false untuk transaction pooler Supabase (port 6543).
    prepare: false,
    max: 3,
    idle_timeout: 20,
    // COUNT(*) bertipe bigint; jadikan number seperti di SQLite.
    types: {
      bigint: { to: 20, from: [20], parse: Number, serialize: String },
    },
    onnotice: () => undefined,
  });

  type Runner = Pick<typeof client, "unsafe">;
  const statements = (runner: Runner) => (sql: string): Statement => {
    let n = 0;
    const text = sql.replace(/\?/g, () => `$${++n}`);
    const exec = (params: unknown[]) =>
      runner.unsafe(text, params.map((v) => v ?? null) as never[]);
    return {
      get: async (...p) => (await exec(p))[0],
      all: async (...p) => Array.from(await exec(p)),
      run: async (...p) => ({ changes: (await exec(p)).count }),
    };
  };

  return {
    prepare: statements(client),
    transaction: <T>(fn: (tx: Queryable) => Promise<T>) =>
      client.begin((t) =>
        fn({ prepare: statements(t as unknown as Runner) })
      ) as Promise<T>,
  };
}

const SQLITE_SCHEMA = `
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
`;
