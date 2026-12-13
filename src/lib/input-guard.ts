/** Pemeriksaan isian data master: tolak tag HTML, isian kepanjangan, dan kode ganda. */
const TAG_PATTERN = /<\s*[/!?]?\s*[a-z]/i;

const MAX_LENGTH: Record<string, number> = { code: 40, short_name: 100, name: 200 };

export function invalidInput(body: object): string | null {
  for (const [field, value] of Object.entries(body)) {
    if (value === undefined || value === null || field === "id" || field === "is_active") continue;
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      if (typeof item !== "string") return `Isian "${field}" harus berupa teks.`;
      if (TAG_PATTERN.test(item)) return `Isian "${field}" tidak boleh berisi tag HTML.`;
      if (item.length > (MAX_LENGTH[field] ?? 3000)) return `Isian "${field}" terlalu panjang.`;
    }
  }
  return null;
}

export function duplicateCode(
  rows: { id: string; code: string }[],
  code: string | undefined,
  ownId?: string
) {
  const wanted = code?.trim().toLowerCase();
  if (!wanted) return false;
  return rows.some((r) => r.id !== ownId && r.code.trim().toLowerCase() === wanted);
}
