/**
 * Menyalin data lokal ke Supabase. Data lokal TIDAK diubah:
 * database dibaca dari salinan sementara.
 *
 * Jalankan sekali:  npm run migrate:supabase   (butuh file .env.supabase)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";

const { DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const BUCKET = process.env.SUPABASE_BUCKET || "rb-documents";
for (const [k, v] of Object.entries({ DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY })) {
  if (!v) throw new Error(`${k} belum diisi di .env.supabase`);
}

// Urutan penting karena foreign key.
const TABLES = [
  "units",
  "thematics",
  "rubric_pillars",
  "rubric_criteria",
  "assessments",
  "assessment_documents",
  "assessment_scores",
  "app_settings",
];

// Sama dengan objectKey() di src/lib/storage.ts
const objectKey = (name) => name.replace(/[^\w.\-/]/g, "_");

const source = path.join("data", "rb_kemenko_pangan.db");
if (!fs.existsSync(source)) throw new Error(`${source} tidak ditemukan`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rb-migrate-"));
for (const suffix of ["", "-wal"]) {
  if (fs.existsSync(source + suffix)) {
    fs.copyFileSync(source + suffix, path.join(tmp, "copy.db" + suffix));
  }
}
const local = new DatabaseSync(path.join(tmp, "copy.db"));
const sql = postgres(DATABASE_URL, { prepare: false, onnotice: () => {} });

try {
  await sql.unsafe(fs.readFileSync("supabase/schema.sql", "utf8"));
  const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM assessments`;
  if (count > 0) {
    throw new Error(`Supabase sudah berisi ${count} penilaian. Dibatalkan supaya tidak tertimpa.`);
  }

  // File diupload dulu; kalau gagal, database belum tersentuh.
  const storage = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  }).storage;
  const { error: bucketError } = await storage.createBucket(BUCKET, { public: false });
  if (bucketError && !/already exists/i.test(bucketError.message)) throw bucketError;

  const docs = local
    .prepare("SELECT DISTINCT stored_name, mime_type FROM assessment_documents")
    .all();
  const missing = [];
  for (const d of docs) {
    const file = path.join("uploads", d.stored_name);
    if (!fs.existsSync(file)) {
      missing.push(d.stored_name);
      continue;
    }
    const { error } = await storage
      .from(BUCKET)
      .upload(objectKey(d.stored_name), fs.readFileSync(file), {
        contentType: d.mime_type,
        upsert: true,
      });
    if (error) throw new Error(`Upload ${d.stored_name}: ${error.message}`);
  }
  console.log(`File terupload: ${docs.length - missing.length}/${docs.length}`);
  if (missing.length) console.warn("Tidak ada di folder uploads:", missing);

  await sql.begin(async (tx) => {
    // Hanya data awal (seed) yang dibersihkan; penilaian dipastikan kosong di atas.
    for (const table of [...TABLES].reverse()) await tx`DELETE FROM ${tx(table)}`;
    for (const table of TABLES) {
      for (const row of local.prepare(`SELECT * FROM ${table}`).all()) {
        await tx`INSERT INTO ${tx(table)} ${tx({ ...row })}`;
      }
    }
  });

  for (const table of TABLES) {
    const before = local.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
    const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM ${sql(table)}`;
    console.log(`${before === n ? "OK " : "BEDA"} ${table}: lokal ${before}, Supabase ${n}`);
    if (before !== n) process.exitCode = 1;
  }
} finally {
  await sql.end();
  local.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
