"use client";

import Link from "next/link";
import { ArrowLeft, Printer, FileSpreadsheet } from "lucide-react";

export function PrintToolbar({ assessmentId }: { assessmentId: string }) {
  return (
    <div className="no-print bg-slate-900 text-white px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-20">
      <Link
        href={`/assessments/${assessmentId}`}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Workspace Review
      </Link>
      <div className="flex items-center gap-2.5">
        <a
          href={`/api/export/excel?id=${assessmentId}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
          Unduh LKE Excel
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
        >
          <Printer className="w-4 h-4" />
          Cetak / Simpan PDF
        </button>
      </div>
    </div>
  );
}
