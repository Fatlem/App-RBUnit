import { NextRequest, NextResponse } from "next/server";
import { getAssessmentDetail, removeAssessmentDocument } from "@/lib/db";
import { ingestUploadedBuffer } from "@/lib/document-ingest";
import { deleteStoredFile, downloadFile } from "@/lib/storage";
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

    const incoming: Array<{ name: string; type: string; buffer: Buffer }> = [];
    const tempKeys: string[] = [];
    let docType: DocumentType;
    let notes: string;

    if (req.headers.get("content-type")?.includes("application/json")) {
      // Online: file sudah ada di Supabase Storage.
      const body = (await req.json()) as {
        doc_type?: DocumentType;
        notes?: string;
        files?: Array<{ key: string; name: string; type: string }>;
      };
      docType = body.doc_type || "rencana_aksi";
      notes = body.notes || "";
      for (const f of body.files ?? []) {
        // Hanya folder sementara yang boleh diproses.
        if (!/^tmp\/[\w-]+(\.[A-Za-z0-9]+)?$/.test(f.key)) continue;
        tempKeys.push(f.key);
        incoming.push({ name: f.name, type: f.type, buffer: await downloadFile(f.key) });
      }
    } else {
      const formData = await req.formData();
      docType = (formData.get("doc_type") as DocumentType) || "rencana_aksi";
      notes = (formData.get("notes") as string) || "";
      for (const file of formData.getAll("files") as File[]) {
        if (!(file instanceof File)) continue;
        incoming.push({
          name: file.name,
          type: file.type,
          buffer: Buffer.from(await file.arrayBuffer()),
        });
      }
    }

    if (incoming.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada file yang dipilih untuk diunggah." },
        { status: 400 }
      );
    }

    const uploaded: AssessmentDocument[] = [];
    const skipped: string[] = [];
    let zipExtractedCount = 0;

    for (const file of incoming) {
      if (file.buffer.length === 0) continue;

      const outcome = await ingestUploadedBuffer({
        assessmentId: id,
        docType,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        buffer: file.buffer,
        customNote: notes || undefined,
      });

      uploaded.push(...outcome.added);
      skipped.push(...outcome.skipped);
      zipExtractedCount += outcome.zipExtractedCount;
    }

    for (const key of tempKeys) await deleteStoredFile(key);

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
  const ok = await removeAssessmentDocument(docId);
  if (!ok) {
    return NextResponse.json(
      { error: "Dokumen tidak ditemukan." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
