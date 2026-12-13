import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_HOURS,
  createSession,
  safeEqual,
  safeNextPath,
} from "@/lib/auth";

/** Redirect relatif agar host yang dipakai pengguna tidak berubah. */
function redirect(location: string) {
  return new NextResponse(null, { status: 303, headers: { Location: location } });
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const username = String(form?.get("username") ?? "").trim();
  const password = String(form?.get("password") ?? "");
  const next = safeNextPath(String(form?.get("next") ?? "/"));

  const expected = process.env.APP_PASSWORD;
  const userOk = safeEqual(username, process.env.APP_USERNAME || "admin");
  const passOk = !!expected && safeEqual(password, expected);

  if (!userOk || !passOk) {
    // Perlambat percobaan tebak-tebakan.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const query = new URLSearchParams({ error: "1" });
    if (next !== "/") query.set("next", next);
    return redirect(`/login?${query}`);
  }

  const res = redirect(next);
  res.cookies.set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    sameSite: "lax",
    secure:
      req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return res;
}
