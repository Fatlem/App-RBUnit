/**
 * Penyimpanan file: folder uploads/ (lokal) atau Supabase Storage (online).
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { IS_CLOUD } from "./database";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

function bucket() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi.");
  }
  return createClient(url, key, { auth: { persistSession: false } }).storage.from(
    process.env.SUPABASE_BUCKET || "rb-documents"
  );
}

// Supabase menolak sebagian karakter pada nama objek.
// Harus sama dengan yang ada di scripts/migrate-to-supabase.mjs.
function objectKey(name: string) {
  return name.replace(/[^\w.\-/]/g, "_");
}

export async function saveFile(name: string, data: Buffer, mimeType: string) {
  if (IS_CLOUD) {
    const { error } = await bucket().upload(objectKey(name), data, {
      contentType: mimeType,
      upsert: true,
    });
    if (error) throw new Error(`Gagal menyimpan file: ${error.message}`);
    return;
  }
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), data);
}

export function readLocalFile(name: string): Buffer | null {
  const filePath = path.join(UPLOADS_DIR, name);
  return fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
}

/** URL sementara, supaya file besar tidak lewat fungsi server. */
export async function getDownloadUrl(name: string): Promise<string | null> {
  const { data } = await bucket().createSignedUrl(objectKey(name), 300);
  return data?.signedUrl ?? null;
}

export async function createUploadUrl(name: string): Promise<string> {
  const { data, error } = await bucket().createSignedUploadUrl(objectKey(name));
  if (error) throw new Error(`Gagal menyiapkan upload: ${error.message}`);
  return data.signedUrl;
}

export async function downloadFile(name: string): Promise<Buffer> {
  const { data, error } = await bucket().download(objectKey(name));
  if (error) throw new Error(`File tidak ditemukan: ${error.message}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteStoredFile(name: string) {
  try {
    if (IS_CLOUD) await bucket().remove([objectKey(name)]);
    else fs.rmSync(path.join(UPLOADS_DIR, name), { force: true });
  } catch {
    // gagal bersih-bersih tidak membatalkan penghapusan data
  }
}
