import { NextRequest, NextResponse } from "next/server";
import { getAssessmentDetail, removeAssessmentDocument } from "@/lib/db";
import { ingestUploadedBuffer } from "@/lib/document-ingest";
import type { AssessmentDocument, DocumentType } from "@/lib/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const assessment = getAssessmentDetail(id);
    if (!assessment) {
      return NextResponse.json(
        { error: "Penilaian tidak ditemukan." },
        { status: 404 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const docType = (formData.get("doc_type") as DocumentType) || "rencana_aksi";
    const notes = (formData.get("notes") as string) || "";

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada file yang dipilih untuk diunggah." },
        { status: 400 }
      );
    }

    const uploaded: AssessmentDocument[] = [];
    const skipped: string[] = [];
    let zipExtractedCount = 0;

    for (const file of files) {
      if (!(file instanceof File) || file.size === 0) continue;

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const outcome = await ingestUploadedBuffer({
        assessmentId: id,
        docType,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        buffer,
        customNote: notes || undefined,
      });

      uploaded.push(...outcome.added);
      skipped.push(...outcome.skipped);
      zipExtractedCount += outcome.zipExtractedCount;
    }

    return NextResponse.json(
      { uploaded, skipped, zipExtractedCount },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal mengunggah dokumen",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const docId = req.nextUrl.searchParams.get("docId");
  if (!docId) {
    return NextResponse.json(
      { error: "Parameter docId wajib disertakan." },
      { status: 400 }
    );
  }
  const ok = removeAssessmentDocument(docId);
  if (!ok) {
    return NextResponse.json(
      { error: "Dokumen tidak ditemukan." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
