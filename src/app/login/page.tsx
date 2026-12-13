import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Lock, ShieldCheck, User } from "lucide-react";
import { safeNextPath } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Masuk | Evaluasi RB Tematik" };

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  // Tanpa APP_PASSWORD (pemakaian lokal) tidak perlu login.
  if (!process.env.APP_PASSWORD) redirect("/");
  const { error, next } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-950 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mb-4">
            <ShieldCheck className="w-8 h-8 text-amber-400" />
          </div>
          <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
            Kementerian Koordinator Bidang Pangan
          </p>
          <h1 className="text-xl font-bold text-white mt-1">Evaluasi RB Tematik</h1>
          <p className="text-sm text-emerald-200/80 mt-1">
            Penilaian Reformasi Birokrasi Tematik Unit Kerja
          </p>
        </div>

        <form
          method="post"
          action="/api/auth/login"
          className="rounded-2xl bg-white p-6 shadow-xl space-y-4"
        >
          <input type="hidden" name="next" value={safeNextPath(next)} />

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error === "locked"
                ? "Terlalu banyak percobaan gagal. Coba lagi 15 menit lagi."
                : "Username atau password salah."}
            </p>
          )}

          <div>
            <label htmlFor="username" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="username"
                name="username"
                required
                autoFocus
                autoComplete="username"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className={inputClass}
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
          >
            Masuk
          </button>
        </form>
      </div>
    </div>
  );
}
