/**
 * Upload dokumen dari browser. Online, file dikirim langsung ke Supabase
 * Storage (melewati batas 4,5 MB Vercel); lokal tetap lewat form seperti biasa.
 */
export async function uploadDocuments(
  assessmentId: string,
  files: File[],
  docType: string
): Promise<Response> {
  const endpoint = `/api/assessments/${assessmentId}/documents`;
  const prep = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ names: files.map((f) => f.name) }),
  });
  if (!prep.ok) return prep;
  const plan = (await prep.json()) as {
    direct: boolean;
    targets?: Array<{ key: string; url: string }>;
  };

  if (!plan.direct) {
    const fd = new FormData();
    fd.append("doc_type", docType);
    for (const f of files) fd.append("files", f);
    return fetch(endpoint, { method: "POST", body: fd });
  }

  const uploaded: Array<{ key: string; name: string; type: string }> = [];
  for (const [i, file] of files.entries()) {
    const { key, url } = plan.targets![i];
    const put = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    });
    if (!put.ok) throw new Error(`Gagal mengunggah ${file.name}`);
    uploaded.push({ key, name: file.name, type: file.type });
  }
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doc_type: docType, files: uploaded }),
  });
}
