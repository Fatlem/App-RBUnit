import { NextRequest, NextResponse } from "next/server";

/** Kata sandi sederhana (Basic Auth). Wajib saat online, opsional saat lokal. */
export function middleware(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    if (process.env.VERCEL || process.env.NETLIFY || process.env.DATABASE_URL) {
      return new NextResponse("APP_PASSWORD belum diisi.", { status: 503 });
    }
    return NextResponse.next();
  }

  const [scheme, encoded] = (req.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && encoded) {
    let decoded = "";
    try {
      decoded = atob(encoded);
    } catch {
      // header rusak
    }
    const user = process.env.APP_USERNAME || "admin";
    if (decoded === `${user}:${password}`) return NextResponse.next();
  }

  return new NextResponse("Butuh login.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Penilaian RB", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
