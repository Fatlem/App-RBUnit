"use client";

import React from "react";
import {
  Sparkles,
  KeyRound,
  Save,
  CheckCircle2,
  Trash2,
  Shield,
} from "lucide-react";

interface PublicSettings {
  has_gemini_key: boolean;
  gemini_key_source: string;
  gemini_key_masked: string;
  gemini_model: string;
  institution_name: string;
  default_year: number;
}

export function SettingsClient({
  initialSettings,
}: {
  initialSettings: PublicSettings;
}) {
  const [settings, setSettings] = React.useState(initialSettings);
  const [apiKeyInput, setApiKeyInput] = React.useState("");
  const [geminiModel, setGeminiModel] = React.useState(
    initialSettings.gemini_model
  );
  const [institutionName, setInstitutionName] = React.useState(
    initialSettings.institution_name
  );
  const [defaultYear, setDefaultYear] = React.useState(
    initialSettings.default_year
  );
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gemini_api_key: apiKeyInput.trim() || undefined,
          gemini_model: geminiModel,
          institution_name: institutionName,
          default_year: Number(defaultYear),
        }),
      });
      const data = (await res.json()) as { settings?: PublicSettings };
      if (res.ok && data.settings) {
        setSettings(data.settings);
        setApiKeyInput("");
        setNotice("Pengaturan sistem & integrasi AI berhasil disimpan.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleClearKey() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clear_gemini_key: true }),
      });
      const data = (await res.json()) as { settings?: PublicSettings };
      if (res.ok && data.settings) {
        setSettings(data.settings);
        setNotice("API Key tersimpan di database telah dihapus.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <h1 className="text-xl font-bold text-slate-900">
          Pengaturan Sistem & Integrasi AI
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Konfigurasikan Gemini API Key untuk mengaktifkan pembacaan dokumen
          berbasis LLM secara mendalam, atau gunakan mode Analisis Rubrik
          Otomatis tanpa API key.
        </p>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-5"
      >
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Status Mesin Penilaian AI
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                settings.has_gemini_key
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {settings.has_gemini_key
                ? "Gemini AI Aktif"
                : "Mode Rule-Based (Tanpa API Key)"}
            </span>
          </div>
          {settings.has_gemini_key ? (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Key aktif ({settings.gemini_key_source}):{" "}
                <code className="px-1.5 py-0.5 bg-white rounded border border-slate-200">
                  {settings.gemini_key_masked}
                </code>
              </span>
              {settings.gemini_key_source === "database" && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Key
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              Aplikasi tetap berjalan penuh menggunakan Analisis Rubrik Otomatis
              (Rule-Based) dan Review Evaluator. Masukkan Gemini API Key di
              bawah jika ingin analisis semantik penuh terhadap PDF/Word/Excel.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
              Gemini API Key (Opsional — disimpan lokal di SQLite server)
            </span>
          </label>
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={
              settings.has_gemini_key
                ? "Kosongkan jika tidak ingin mengganti API key saat ini"
                : "AIzaSy..."
            }
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
          />
          <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
            <Shield className="w-3 h-3 text-slate-400" />
            API key hanya digunakan di server route Next.js dan tidak pernah
            dikirim ulang ke browser.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Model Gemini
            </label>
            <select
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="gemini-2.5-flash">
                gemini-2.5-flash (Cepat & Akurat - Direkomendasikan)
              </option>
              <option value="gemini-2.5-pro">
                gemini-2.5-pro (Analisis Mendalam Dokumen Kompleks)
              </option>
              <option value="gemini-2.0-flash">gemini-2.0-flash</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tahun Penilaian Default
            </label>
            <input
              type="number"
              value={defaultYear}
              onChange={(e) => setDefaultYear(Number(e.target.value))}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Instansi (Untuk Kop Laporan LHE & LKE)
          </label>
          <input
            type="text"
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </div>
      </form>
    </div>
  );
}
