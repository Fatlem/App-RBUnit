"use client";

import React from "react";
import { Building2, Tags, Plus, CheckCircle2 } from "lucide-react";
import type { Thematic, Unit } from "@/lib/types";

export function MasterDataManager({
  initialUnits,
  initialThematics,
}: {
  initialUnits: Unit[];
  initialThematics: Thematic[];
}) {
  const [tab, setTab] = React.useState<"units" | "thematics">("units");
  const [units, setUnits] = React.useState<Unit[]>(initialUnits);
  const [thematics, setThematics] =
    React.useState<Thematic[]>(initialThematics);
  const [notice, setNotice] = React.useState<string | null>(null);

  // New Unit form
  const [unitCode, setUnitCode] = React.useState("");
  const [unitName, setUnitName] = React.useState("");
  const [unitShort, setUnitShort] = React.useState("");
  const [unitDesc, setUnitDesc] = React.useState("");

  // New Thematic form
  const [themCode, setThemCode] = React.useState("");
  const [themName, setThemName] = React.useState("");
  const [themCategory, setThemCategory] = React.useState(
    "RB Tematik Prioritas Aktual Presiden"
  );
  const [themDesc, setThemDesc] = React.useState("");
  const [themKeywords, setThemKeywords] = React.useState("");
  const [themOutcome, setThemOutcome] = React.useState("");

  async function handleAddUnit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: unitCode,
        name: unitName,
        short_name: unitShort,
        description: unitDesc,
      }),
    });
    const data = (await res.json()) as { unit?: Unit; error?: string };
    if (res.ok && data.unit) {
      setUnits((prev) => [...prev, data.unit!]);
      setUnitCode("");
      setUnitName("");
      setUnitShort("");
      setUnitDesc("");
      setNotice("Unit kerja / kedeputian baru berhasil ditambahkan.");
    } else {
      alert(data.error || "Gagal menambah unit.");
    }
  }

  async function toggleUnitActive(u: Unit) {
    const res = await fetch("/api/units", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: u.id,
        is_active: u.is_active ? 0 : 1,
      }),
    });
    const data = (await res.json()) as { unit?: Unit };
    if (res.ok && data.unit) {
      setUnits((prev) => prev.map((x) => (x.id === u.id ? data.unit! : x)));
    }
  }

  async function handleAddThematic(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const keywords = themKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const res = await fetch("/api/thematics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: themCode,
        name: themName,
        category: themCategory,
        description: themDesc,
        keywords,
        expected_outcomes: themOutcome,
      }),
    });
    const data = (await res.json()) as { thematic?: Thematic; error?: string };
    if (res.ok && data.thematic) {
      setThematics((prev) => [...prev, data.thematic!]);
      setThemCode("");
      setThemName("");
      setThemDesc("");
      setThemKeywords("");
      setThemOutcome("");
      setNotice("Tematik RB baru berhasil ditambahkan.");
    } else {
      alert(data.error || "Gagal menambah tematik.");
    }
  }

  async function toggleThematicActive(t: Thematic) {
    const res = await fetch("/api/thematics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: t.id,
        is_active: t.is_active ? 0 : 1,
      }),
    });
    const data = (await res.json()) as { thematic?: Thematic };
    if (res.ok && data.thematic) {
      setThematics((prev) =>
        prev.map((x) => (x.id === t.id ? data.thematic! : x))
      );
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Master Data Unit Kerja & Tematik RB
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola daftar Kedeputian / Unit Kerja Kemenko Bidang Pangan dan
            tema Reformasi Birokrasi Tematik.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab("units")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === "units"
                ? "bg-white text-emerald-800 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Building2 className="w-4 h-4" />
            Unit Kerja / Kedeputian ({units.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("thematics")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === "thematics"
                ? "bg-white text-emerald-800 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Tags className="w-4 h-4" />
            Tematik RB ({thematics.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {tab === "units" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 shadow-2xs">
            {units.map((u) => (
              <div
                key={u.id}
                className="p-4 flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-xs font-bold">
                      {u.code}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">
                      {u.name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500">
                    Label singkat: {u.short_name}
                  </p>
                  {u.description && (
                    <p className="text-xs text-slate-600">{u.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleUnitActive(u)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                    u.is_active
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {u.is_active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddUnit}
            className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3.5"
          >
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700" />
              Tambah Unit Kerja / Kedeputian
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Unit *
              </label>
              <input
                required
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value)}
                placeholder="Misal: DEP-V atau BIRO-HUKUM"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap Unit Kerja *
              </label>
              <input
                required
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder="Nama resmi unit/kedeputian"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Singkat *
              </label>
              <input
                required
                value={unitShort}
                onChange={(e) => setUnitShort(e.target.value)}
                placeholder="Misal: Biro Perencanaan & Hukum"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tugas & Fungsi Singkat
              </label>
              <textarea
                rows={2}
                value={unitDesc}
                onChange={(e) => setUnitDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
            >
              Simpan Unit Kerja
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 shadow-2xs">
            {thematics.map((t) => (
              <div
                key={t.id}
                className="p-4 flex items-start justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-bold">
                      {t.code}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700">
                      {t.category}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{t.name}</h3>
                  <p className="text-xs text-slate-600">{t.description}</p>
                  <p className="text-xs text-emerald-800">
                    <strong>Outcome:</strong> {t.expected_outcomes}
                  </p>
                  {t.keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {t.keywords.map((kw, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleThematicActive(t)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                    t.is_active
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {t.is_active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddThematic}
            className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3.5"
          >
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700" />
              Tambah Tematik RB
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode *
                </label>
                <input
                  required
                  value={themCode}
                  onChange={(e) => setThemCode(e.target.value)}
                  placeholder="RB-PANGAN-03"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kategori
                </label>
                <input
                  value={themCategory}
                  onChange={(e) => setThemCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Tematik RB *
              </label>
              <input
                required
                value={themName}
                onChange={(e) => setThemName(e.target.value)}
                placeholder="Misal: Percepatan Makan Bergizi Gratis"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deskripsi Ruang Lingkup *
              </label>
              <textarea
                required
                rows={2}
                value={themDesc}
                onChange={(e) => setThemDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Outcome yang Diharapkan
              </label>
              <textarea
                rows={2}
                value={themOutcome}
                onChange={(e) => setThemOutcome(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Kunci Domain (pisahkan dengan koma)
              </label>
              <input
                value={themKeywords}
                onChange={(e) => setThemKeywords(e.target.value)}
                placeholder="gizi, pangan lokal, sekolah, umkm"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
            >
              Simpan Tematik RB
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
