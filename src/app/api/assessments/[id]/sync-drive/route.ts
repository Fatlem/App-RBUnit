import { NextRequest, NextResponse } from "next/server";
import { getAssessmentDetail } from "@/lib/db";
import {
  extractDriveUrlsFromText,
  fetchFilesFromGoogleDriveUrl,
} from "@/lib/drive-fetcher";
import { ingestUploadedBuffer } from "@/lib/document-ingest";
import type { AssessmentDocument, DocumentType } from "@/lib/types";

export const maxDuration = 60;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const assessment = await getAssessmentDetail(id);
    if (!assessment) {
      return NextResponse.json(
        { error: "Penilaian tidak ditemukan." },
        { status: 404 }
      );
    }

    let body: { urls?: string[]; doc_type?: DocumentType } = {};
    try {
      body = (await req.json()) as { urls?: string[]; doc_type?: DocumentType };
    } catch {
      // empty body -> auto-detect from assessment documents
    }

    const docType: DocumentType = body.doc_type || "bukti_dukung";

    let targetUrls = Array.isArray(body.urls)
      ? body.urls.map((u) => u.trim()).filter(Boolean)
      : [];

    if (targetUrls.length === 0) {
      const combinedText = [
        assessment.action_plan_summary,
        assessment.outcome_summary,
        ...assessment.documents.map((d) => d.extracted_text),
      ].join("\n");
      targetUrls = extractDriveUrlsFromText(combinedText);
    }

    if (targetUrls.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ditemukan tautan Google Drive/Docs pada dokumen penilaian ini. Masukkan URL secara manual jika ingin menarik file.",
        },
        { status: 400 }
      );
    }

    const existingNames = new Set(
      assessment.documents.map((d) => d.original_name.toLowerCase())
    );

    const added: AssessmentDocument[] = [];
    const skippedExisting: string[] = [];
    const skippedUnsupported: string[] = [];
    const failedUrls: Array<{ url: string; reason: string; isPrivate: boolean }> =
      [];

    for (const url of targetUrls) {
      const result = await fetchFilesFromGoogleDriveUrl(url);

      if (result.errors.length > 0 && result.files.length === 0) {
        failedUrls.push({
          url,
          reason: result.errors.join("; "),
          isPrivate: result.isPrivate,
        });
        continue;
      }

      for (const file of result.files) {
        if (existingNames.has(file.originalName.toLowerCase())) {
          skippedExisting.push(file.originalName);
          continue;
        }

        const outcome = await ingestUploadedBuffer({
          assessmentId: id,
          docType,
          originalName: file.originalName,
          mimeType: file.mimeType,
          buffer: file.buffer,
          customNote: `Diambil dari Google Drive (${url})`,
        });

        for (const doc of outcome.added) {
          existingNames.add(doc.original_name.toLowerCase());
          added.push(doc);
        }
        skippedUnsupported.push(...outcome.skipped);
      }

      if (result.errors.length > 0) {
        failedUrls.push({
          url,
          reason: result.errors.join("; "),
          isPrivate: result.isPrivate,
        });
      }
    }

    const updated = (await getAssessmentDetail(id))!;

    return NextResponse.json({
      assessment: updated,
      targetUrls,
      addedCount: added.length,
      addedNames: added.map((a) => a.original_name),
      skippedExisting,
      skippedUnsupported,
      failedUrls,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menarik bukti dukung dari Google Drive",
      },
      { status: 500 }
    );
  }
}
