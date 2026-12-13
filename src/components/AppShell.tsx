"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FilePlus2,
  ClipboardCheck,
  Building2,
  Settings,
  ShieldCheck,
  Menu,
  X,
  LogOut,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard & Penilaian", icon: LayoutDashboard },
  { href: "/assessments/new", label: "Pengajuan Baru", icon: FilePlus2 },
  { href: "/rubric", label: "Rubrik & Kriteria", icon: ClipboardCheck },
  { href: "/master", label: "Unit Kerja & Tematik", icon: Building2 },
  { href: "/settings", label: "Pengaturan AI & Sistem", icon: Settings },
];

function LogoutButton() {
  return (
    <form method="post" action="/api/auth/logout">
      <button
        type="submit"
        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-emerald-200/85 hover:bg-red-500/15 hover:text-red-200 transition-colors"
      >
        <LogOut className="w-4.5 h-4.5 shrink-0" />
        <span>Keluar</span>
      </button>
    </form>
  );
}

export function AppShell({
  children,
  authEnabled = false,
}: {
  children: React.ReactNode;
  authEnabled?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const isReportView = pathname?.endsWith("/report");
  if (isReportView || pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-emerald-950 text-emerald-50 border-r border-emerald-900">
        <div className="px-5 py-5 border-b border-emerald-900/80 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
              Kemenko Bidang Pangan
            </p>
            <h1 className="text-sm font-bold text-white leading-tight truncate">
              Evaluasi RB Tematik
            </h1>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" ||
                  (pathname?.startsWith("/assessments/") &&
                    pathname !== "/assessments/new")
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-800/90 text-white shadow-sm border border-emerald-700/60"
                    : "text-emerald-200/85 hover:bg-emerald-900/60 hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4.5 h-4.5 shrink-0 ${
                    active ? "text-amber-400" : "text-emerald-300/80"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {authEnabled && (
          <div className="px-3 pb-3">
            <LogoutButton />
          </div>
        )}

        <div className="p-4 border-t border-emerald-900/80 text-xs text-emerald-300/80 space-y-1">
          <p className="font-semibold text-emerald-100">
            Sistem Penilaian Hybrid
          </p>
          <p className="leading-relaxed">
            Analisis kesesuaian rencana aksi, output/outcome, dan bukti dukung
            berbasis rubrik RB Tematik.
          </p>
        </div>
      </aside>

      {/* Mobile Topbar */}
      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-4 lg:px-8 h-15 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div>
              <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wide">
                Kementerian Koordinator Bidang Pangan
              </p>
              <p className="text-xs text-slate-500 hidden sm:block">
                Penilaian Reformasi Birokrasi Tematik Unit Kerja / Kedeputian
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/api/sample-template"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Unduh Template Excel
            </a>
            <Link
              href="/assessments/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Pengajuan Baru
            </Link>
            {authEnabled && (
              <form method="post" action="/api/auth/logout" className="lg:hidden">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Keluar</span>
                  <span className="sr-only sm:hidden">Keluar</span>
                </button>
              </form>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="no-print lg:hidden bg-emerald-950 text-white px-4 py-3 space-y-1 border-b border-emerald-900">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-emerald-100 hover:bg-emerald-900"
                >
                  <Icon className="w-4 h-4 text-amber-400" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
