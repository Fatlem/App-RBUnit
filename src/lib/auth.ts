/** Sesi login bertanda tangan (HMAC). Dipakai middleware dan route auth. */
export const SESSION_COOKIE = "rb_session";
export const SESSION_HOURS = 12;

const encoder = new TextEncoder();

function secret() {
  // Mengganti password (atau secret key) otomatis mengeluarkan semua sesi lama.
  return [
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    process.env.APP_USERNAME || "admin",
    process.env.APP_PASSWORD ?? "",
  ].join(":");
}

async function sign(data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Perbandingan waktu-konstan. */
export function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export async function createSession() {
  const expires = String(Date.now() + SESSION_HOURS * 3600 * 1000);
  return `${expires}.${await sign(expires)}`;
}

export async function isValidSession(token: string | undefined) {
  if (!token) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig || !(Number(expires) > Date.now())) return false;
  return safeEqual(sig, await sign(expires));
}

/** Hanya izinkan tujuan di dalam aplikasi ini. */
export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f]/.test(value) || value.startsWith("/login")) return "/";
  return value;
}
