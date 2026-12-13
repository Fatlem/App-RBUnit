import { NextRequest, NextResponse } from "next/server";
import { getAssessmentDetail } from "@/lib/db";
import { IS_CLOUD } from "@/lib/database";
import { getDownloadUrl, readLocalFile } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  const { id, docId } = await params;
  const detail = await getAssessmentDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const doc = detail.documents.find((d) => d.id === docId);
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
  if (IS_CLOUD) {
    const url = await getDownloadUrl(doc.stored_name);
    return url
      ? NextResponse.redirect(url)
      : NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }

  const fileBuffer = readLocalFile(doc.stored_name);
  if (!fileBuffer) {
    return NextResponse.json({ error: "File missing on disk" }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(fileBuffer), {
    headers: {
      "Content-Type": doc.mime_type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(
        doc.original_name
      )}"`,
    },
  });
}
