import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { UPLOADS_DIR, addAssessmentDocument } from "./db";
import { parseUploadedDocument } from "./document-parser";
import { extractSupportedFilesFromZip } from "./zip-extractor";
import type { AssessmentDocument, DocumentType } from "./types";

export interface IngestBufferOutcome {
  added: AssessmentDocument[];
  skipped: string[];
  zipExtractedCount: number;
}

export async function ingestUploadedBuffer(params: {
  assessmentId: string;
  docType: DocumentType;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  customNote?: string;
}): Promise<IngestBufferOutcome> {
  const { assessmentId, docType, originalName, mimeType, buffer, customNote } =
    params;
  const ext = path.extname(originalName).toLowerCase();
  const isZip =
    ext === ".zip" ||
    mimeType === "application/zip" ||
    mimeType === "application/x-zip-compressed";

  if (isZip) {
    const { entries, skipped } = await extractSupportedFilesFromZip(buffer);
    const added: AssessmentDocument[] = [];
    for (const entry of entries) {
      const doc = await persistSingleDocument({
        assessmentId,
        docType,
        originalName: entry.originalName,
        mimeType: entry.mimeType,
        buffer: entry.buffer,
        customNote:
          customNote || `Diekstrak otomatis dari arsip ZIP (${originalName}).`,
      });
      added.push(doc);
    }
    return {
      added,
      skipped,
      zipExtractedCount: added.length,
    };
  }

  const doc = await persistSingleDocument({
    assessmentId,
    docType,
    originalName,
    mimeType,
    buffer,
    customNote,
  });

  return {
    added: [doc],
    skipped: [],
    zipExtractedCount: 0,
  };
}

async function persistSingleDocument(params: {
  assessmentId: string;
  docType: DocumentType;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  customNote?: string;
}): Promise<AssessmentDocument> {
  const { assessmentId, docType, originalName, mimeType, buffer, customNote } =
    params;
  const safeOriginal = originalName.replace(/[^\w.\-()\s]/g, "_");
  const storedName = `${assessmentId}-${crypto.randomUUID().slice(0, 8)}-${safeOriginal}`;
  const targetPath = path.join(UPLOADS_DIR, storedName);

  fs.writeFileSync(targetPath, buffer);

  const parsed = await parseUploadedDocument(buffer, originalName, mimeType);

  return addAssessmentDocument({
    assessment_id: assessmentId,
    doc_type: docType,
    original_name: originalName,
    stored_name: storedName,
    mime_type: mimeType,
    file_size: buffer.length,
    extracted_text: parsed.extractedText,
    extraction_status: parsed.status,
    notes: customNote ? `${customNote} (${parsed.note})` : parsed.note,
  });
}
