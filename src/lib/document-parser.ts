import path from "node:path";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { extractText } from "unpdf";

export interface ParsedDocumentResult {
  extractedText: string;
  status: "ok" | "empty" | "image_only" | "error";
  note: string;
}

export async function parseUploadedDocument(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<ParsedDocumentResult> {
  const ext = path.extname(originalName).toLowerCase();

  try {
    if (ext === ".txt" || ext === ".csv" || ext === ".md") {
      const text = buffer.toString("utf8").trim();
      return {
        extractedText: text,
        status: text.length > 0 ? "ok" : "empty",
        note: text.length > 0 ? "Teks berhasil dibaca." : "File teks kosong.",
      };
    }

    if (ext === ".docx") {
      const result = await mammoth.extractRawText({ buffer });
      const text = (result.value || "").trim();
      return {
        extractedText: text,
        status: text.length > 0 ? "ok" : "empty",
        note:
          text.length > 0
            ? "Dokumen Word (.docx) berhasil diekstrak."
            : "Dokumen Word tidak mengandung teks.",
      };
    }

    if (ext === ".xlsx") {
      const workbook = new ExcelJS.Workbook();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await workbook.xlsx.load(buffer as any);
      const chunks: string[] = [];

      workbook.eachSheet((sheet) => {
        const rows: string[] = [];
        sheet.eachRow({ includeEmpty: false }, (row) => {
          const vals = Array.isArray(row.values)
            ? row.values
                .slice(1)
                .map((cell) => formatExcelCell(cell))
                .filter((v) => v !== "")
            : [];
          if (vals.length > 0) {
            rows.push(vals.join(" | "));
          }
        });
        if (rows.length > 0) {
          chunks.push(`[Sheet: ${sheet.name}]\n${rows.join("\n")}`);
        }
      });

      const text = chunks.join("\n\n").trim();
      return {
        extractedText: text,
        status: text.length > 0 ? "ok" : "empty",
        note:
          text.length > 0
            ? `Spreadsheet Excel berhasil diekstrak (${workbook.worksheets.length} sheet).`
            : "Spreadsheet Excel kosong.",
      };
    }

    if (ext === ".pdf" || mimeType === "application/pdf") {
      const { text } = await extractText(new Uint8Array(buffer), {
        mergePages: true,
      });
      const cleaned = (text || "").replace(/\s+\n/g, "\n").trim();
      if (cleaned.length < 20) {
        return {
          extractedText: cleaned,
          status: "image_only",
          note: "PDF terdeteksi sebagai hasil scan/gambar dengan sedikit atau tanpa lapisan teks. Evaluator perlu meninjau file PDF asli secara langsung.",
        };
      }
      return {
        extractedText: cleaned,
        status: "ok",
        note: "Dokumen PDF berhasil diekstrak.",
      };
    }

    if (
      [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ||
      mimeType.startsWith("image/")
    ) {
      return {
        extractedText: `[Lampiran Gambar / Dokumentasi: ${originalName}]`,
        status: "image_only",
        note: "File gambar/foto dokumentasi disimpan sebagai bukti visual.",
      };
    }

    // Fallback: try UTF-8 if small text-like file
    const fallbackText = buffer.toString("utf8").replace(/\0/g, "").trim();
    if (fallbackText && /^[\x20-\x7E\s\u00A0-\u024F]+$/.test(fallbackText.slice(0, 500))) {
      return {
        extractedText: fallbackText,
        status: "ok",
        note: "Dokumen dibaca sebagai teks.",
      };
    }

    return {
      extractedText: "",
      status: "empty",
      note: `Format file ${ext || mimeType} disimpan sebagai lampiran tanpa ekstraksi teks otomatis.`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown parse error";
    return {
      extractedText: "",
      status: "error",
      note: `Gagal mengekstrak teks otomatis (${message}). File asli tetap tersimpan.`,
    };
  }
}

function formatExcelCell(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "object") {
    const obj = cell as Record<string, unknown>;
    if ("result" in obj && obj.result !== undefined) {
      return String(obj.result).trim();
    }
    if ("text" in obj && obj.text !== undefined) {
      return String(obj.text).trim();
    }
    if ("richText" in obj && Array.isArray(obj.richText)) {
      return obj.richText
        .map((rt: { text?: string }) => rt.text || "")
        .join("")
        .trim();
    }
    if (cell instanceof Date) {
      return cell.toISOString().slice(0, 10);
    }
  }
  return String(cell).trim();
}
