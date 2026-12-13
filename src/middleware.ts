import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, isValidSession } from "@/lib/auth";

/** Halaman login. APP_PASSWORD wajib saat online, opsional saat lokal. */
export async function middleware(req: NextRequest) {
  if (!process.env.APP_PASSWORD) {
    if (process.env.VERCEL || process.env.NETLIFY || process.env.DATABASE_URL) {
      return new NextResponse("APP_PASSWORD belum diisi.", { status: 503 });
    }
    return NextResponse.next();
  }

  const { pathname, search } = req.nextUrl;
  if (pathname === "/login" || pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  if (await isValidSession(req.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Sesi berakhir. Muat ulang halaman lalu login kembali." },
      { status: 401 }
    );
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (pathname !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
