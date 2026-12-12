import path from "node:path";
import JSZip from "jszip";

export interface ExtractedZipEntry {
  originalName: string;
  buffer: Buffer;
  mimeType: string;
}

export interface ZipExtractResult {
  entries: ExtractedZipEntry[];
  skipped: string[];
}

const ALLOWED_EXTS = new Set([
  ".pdf",
  ".docx",
  ".xlsx",
  ".csv",
  ".txt",
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
]);

const MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".csv": "text/csv",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const MAX_FILES_PER_ZIP = 50;
const MAX_ENTRY_BYTES = 25 * 1024 * 1024;

export async function extractSupportedFilesFromZip(
  zipBuffer: Buffer
): Promise<ZipExtractResult> {
  const zip = await JSZip.loadAsync(zipBuffer);
  const entries: ExtractedZipEntry[] = [];
  const skipped: string[] = [];

  const filePaths = Object.keys(zip.files);

  for (const entryPath of filePaths) {
    const file = zip.files[entryPath];
    if (file.dir) continue;

    const baseName = path.basename(entryPath);
    if (
      entryPath.includes("__MACOSX/") ||
      baseName.startsWith("._") ||
      baseName.startsWith("~$") ||
      baseName === ".DS_Store" ||
      baseName.toLowerCase() === "thumbs.db"
    ) {
      continue;
    }

    const ext = path.extname(baseName).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      skipped.push(`${baseName} (format tidak didukung)`);
      continue;
    }

    if (entries.length >= MAX_FILES_PER_ZIP) {
      skipped.push(`${baseName} (melebihi batas ${MAX_FILES_PER_ZIP} file/zip)`);
      continue;
    }

    const buf = await file.async("nodebuffer");
    if (buf.length === 0) {
      skipped.push(`${baseName} (file kosong)`);
      continue;
    }
    if (buf.length > MAX_ENTRY_BYTES) {
      skipped.push(`${baseName} (ukuran > 25 MB)`);
      continue;
    }

    entries.push({
      originalName: baseName,
      buffer: buf,
      mimeType: MIME_MAP[ext] || "application/octet-stream",
    });
  }

  return { entries, skipped };
}
