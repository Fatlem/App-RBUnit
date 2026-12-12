export interface FetchedDriveFile {
  originalName: string;
  buffer: Buffer;
  mimeType: string;
  sourceUrl: string;
}

export interface DriveFetchResult {
  files: FetchedDriveFile[];
  errors: string[];
  isPrivate: boolean;
}

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

const MAX_FILES_PER_FOLDER = 25;

export function extractDriveUrlsFromText(text: string): string[] {
  const regex =
    /https?:\/\/(?:drive\.google\.com|docs\.google\.com)\/[^\s)\]"'<>]+/gi;
  const matches = text.match(regex) || [];
  const cleaned = matches.map((u) => u.replace(/[.,;]+$/, ""));
  return Array.from(new Set(cleaned));
}

export async function fetchFilesFromGoogleDriveUrl(
  rawUrl: string
): Promise<DriveFetchResult> {
  const url = rawUrl.trim();
  const parsed = classifyGoogleUrl(url);

  if (!parsed) {
    return {
      files: [],
      errors: [`URL tidak dikenali sebagai tautan Google Drive/Docs: ${url}`],
      isPrivate: false,
    };
  }

  if (parsed.kind === "folder") {
    return fetchPublicFolder(parsed.id, url);
  }

  return fetchSingleGoogleResource(parsed, url);
}

type ParsedGoogleUrl =
  | { kind: "folder"; id: string }
  | { kind: "file"; id: string }
  | { kind: "doc"; id: string }
  | { kind: "sheet"; id: string }
  | { kind: "slide"; id: string };

function classifyGoogleUrl(url: string): ParsedGoogleUrl | null {
  const folderMatch = url.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/i);
  if (folderMatch) return { kind: "folder", id: folderMatch[1] };

  const fileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch) return { kind: "file", id: fileMatch[1] };

  const openIdMatch = url.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (openIdMatch) return { kind: "file", id: openIdMatch[1] };

  const docMatch = url.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/i);
  if (docMatch) return { kind: "doc", id: docMatch[1] };

  const sheetMatch = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/i);
  if (sheetMatch) return { kind: "sheet", id: sheetMatch[1] };

  const slideMatch = url.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/i);
  if (slideMatch) return { kind: "slide", id: slideMatch[1] };

  return null;
}

async function fetchPublicFolder(
  folderId: string,
  originalUrl: string,
  depth = 0
): Promise<DriveFetchResult> {
  const files: FetchedDriveFile[] = [];
  const errors: string[] = [];

  try {
    const embedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(
      folderId
    )}#list`;
    const res = await fetch(embedUrl, {
      headers: REQUEST_HEADERS,
      redirect: "follow",
    });

    if (res.url.includes("accounts.google.com") || res.status === 401 || res.status === 403) {
      return {
        files: [],
        errors: [
          `Folder Google Drive bersifat privat/terbatas (memerlukan login akun). Ubah akses folder ke "Anyone with the link" atau unduh folder sebagai .zip lalu unggah lewat menu Tambah File.`,
        ],
        isPrivate: true,
      };
    }

    const html = await res.text();
    if (
      html.includes("accounts.google.com/ServiceLogin") ||
      html.includes("You need access") ||
      html.includes("Anda memerlukan akses")
    ) {
      return {
        files: [],
        errors: [
          `Folder Google Drive memerlukan izin akses/login. Silakan buka link di browser, klik Download (.zip), lalu unggah file .zip tersebut ke aplikasi.`,
        ],
        isPrivate: true,
      };
    }

    // Parse entries from embeddedfolderview
    const discoveredItems = parseEmbeddedFolderHtml(html);

    // Fallback: inspect standard folder page if embedded view returned 0
    if (discoveredItems.length === 0) {
      const folderPageRes = await fetch(
        `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`,
        { headers: REQUEST_HEADERS, redirect: "follow" }
      );
      if (folderPageRes.url.includes("accounts.google.com")) {
        return {
          files: [],
          errors: [
            `Folder Google Drive bersifat privat/memerlukan login (${originalUrl}).`,
          ],
          isPrivate: true,
        };
      }
      const folderHtml = await folderPageRes.text();
      if (
        folderHtml.includes("You need access") ||
        folderHtml.includes("ServiceLogin")
      ) {
        return {
          files: [],
          errors: [
            `Folder Google Drive bersifat privat/memerlukan login (${originalUrl}).`,
          ],
          isPrivate: true,
        };
      }

      // Extract file links if present in HTML
      const fallbackFileIds = Array.from(
        new Set(
          Array.from(
            folderHtml.matchAll(/\/file\/d\/([a-zA-Z0-9_-]{15,})/g)
          ).map((m) => m[1])
        )
      );
      for (const fid of fallbackFileIds.slice(0, MAX_FILES_PER_FOLDER)) {
        discoveredItems.push({
          id: fid,
          title: `drive-file-${fid}`,
          isFolder: false,
          url: `https://drive.google.com/file/d/${fid}/view`,
        });
      }
    }

    if (discoveredItems.length === 0) {
      return {
        files: [],
        errors: [
          `Tidak ditemukan file yang dapat diakses publik pada folder (${originalUrl}). Pastikan folder tidak kosong dan izin berbagi disetel ke "Anyone with the link".`,
        ],
        isPrivate: false,
      };
    }

    for (const item of discoveredItems) {
      if (files.length >= MAX_FILES_PER_FOLDER) break;

      if (item.isFolder && depth < 1) {
        const sub = await fetchPublicFolder(item.id, item.url, depth + 1);
        for (const sf of sub.files) {
          if (files.length < MAX_FILES_PER_FOLDER) files.push(sf);
        }
        errors.push(...sub.errors);
        continue;
      }

      if (!item.isFolder) {
        const rawParsed = classifyGoogleUrl(item.url);
        const parsedItem =
          rawParsed && rawParsed.kind !== "folder"
            ? rawParsed
            : { kind: "file" as const, id: item.id };
        const single = await fetchSingleGoogleResource(
          parsedItem,
          item.url,
          item.title
        );
        files.push(...single.files);
        errors.push(...single.errors);
      }
    }

    return { files, errors, isPrivate: false };
  } catch (err) {
    return {
      files: [],
      errors: [
        `Gagal mengakses Google Drive (${originalUrl}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      ],
      isPrivate: false,
    };
  }
}

function parseEmbeddedFolderHtml(html: string): Array<{
  id: string;
  title: string;
  isFolder: boolean;
  url: string;
}> {
  const results: Array<{
    id: string;
    title: string;
    isFolder: boolean;
    url: string;
  }> = [];
  const seen = new Set<string>();

  // Match each flip-entry block
  const entryRegex =
    /<div class="flip-entry"[^>]*id="entry-([^"]+)"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1];
    const block = match[2];
    if (seen.has(id)) continue;
    seen.add(id);

    const hrefMatch = block.match(/href="([^"]+)"/i);
    const titleMatch = block.match(
      /<div class="flip-entry-title">([^<]+)<\/div>/i
    );
    const href = hrefMatch ? decodeHtmlEntities(hrefMatch[1]) : "";
    const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : id;
    const isFolder = href.includes("/folders/");

    results.push({
      id,
      title,
      isFolder,
      url: href || `https://drive.google.com/file/d/${id}/view`,
    });
  }

  // Secondary regex in case markup layout varies slightly
  if (results.length === 0) {
    const linkRegex =
      /href="(https:\/\/(?:drive|docs)\.google\.com\/[^"]+)"[^>]*>[\s\S]*?flip-entry-title">([^<]+)</gi;
    while ((match = linkRegex.exec(html)) !== null) {
      const href = decodeHtmlEntities(match[1]);
      const title = decodeHtmlEntities(match[2]).trim();
      const parsed = classifyGoogleUrl(href);
      if (!parsed || seen.has(parsed.id)) continue;
      seen.add(parsed.id);
      results.push({
        id: parsed.id,
        title,
        isFolder: parsed.kind === "folder",
        url: href,
      });
    }
  }

  return results;
}

async function fetchSingleGoogleResource(
  parsed: Exclude<ParsedGoogleUrl, { kind: "folder" }>,
  sourceUrl: string,
  hintTitle?: string
): Promise<DriveFetchResult> {
  try {
    let downloadUrl = "";
    let fallbackExt = "";
    let fallbackMime = "application/octet-stream";

    if (parsed.kind === "doc") {
      downloadUrl = `https://docs.google.com/document/d/${parsed.id}/export?format=docx`;
      fallbackExt = ".docx";
      fallbackMime =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    } else if (parsed.kind === "sheet") {
      downloadUrl = `https://docs.google.com/spreadsheets/d/${parsed.id}/export?format=xlsx`;
      fallbackExt = ".xlsx";
      fallbackMime =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    } else if (parsed.kind === "slide") {
      downloadUrl = `https://docs.google.com/presentation/d/${parsed.id}/export?format=pdf`;
      fallbackExt = ".pdf";
      fallbackMime = "application/pdf";
    } else {
      downloadUrl = `https://drive.google.com/uc?export=download&id=${parsed.id}`;
    }

    let res = await fetch(downloadUrl, {
      headers: REQUEST_HEADERS,
      redirect: "follow",
    });

    if (res.url.includes("accounts.google.com") || res.status === 401 || res.status === 403) {
      return {
        files: [],
        errors: [
          `File "${hintTitle || parsed.id}" bersifat privat/memerlukan login Google.`,
        ],
        isPrivate: true,
      };
    }

    let contentType = (res.headers.get("content-type") || "").toLowerCase();

    // Handle Google Drive virus scan confirmation page for larger files
    if (contentType.includes("text/html") && parsed.kind === "file") {
      const html = await res.text();
      if (html.includes("accounts.google.com") || html.includes("You need access")) {
        return {
          files: [],
          errors: [
            `File "${hintTitle || parsed.id}" bersifat privat/memerlukan izin akses.`,
          ],
          isPrivate: true,
        };
      }
      const confirmUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
        parsed.id
      )}&export=download&confirm=t`;
      res = await fetch(confirmUrl, {
        headers: REQUEST_HEADERS,
        redirect: "follow",
      });
      contentType = (res.headers.get("content-type") || "").toLowerCase();
    }

    if (!res.ok) {
      return {
        files: [],
        errors: [
          `Gagal mengunduh "${hintTitle || sourceUrl}" (HTTP ${res.status}).`,
        ],
        isPrivate: res.status === 401 || res.status === 403,
      };
    }

    if (contentType.includes("text/html")) {
      return {
        files: [],
        errors: [
          `Tautan "${hintTitle || sourceUrl}" mengembalikan halaman HTML/login alih-alih file.`,
        ],
        isPrivate: true,
      };
    }

    const arrayBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length === 0) {
      return {
        files: [],
        errors: [`File "${hintTitle || sourceUrl}" kosong (0 byte).`],
        isPrivate: false,
      };
    }

    const dispName = parseContentDispositionFilename(
      res.headers.get("content-disposition")
    );
    let finalName = dispName || hintTitle || `gdrive-${parsed.id}`;
    if (fallbackExt && !finalName.toLowerCase().endsWith(fallbackExt)) {
      finalName += fallbackExt;
    } else if (!finalName.includes(".")) {
      finalName += inferExtensionFromMime(contentType);
    }

    return {
      files: [
        {
          originalName: finalName,
          buffer,
          mimeType: contentType.split(";")[0] || fallbackMime,
          sourceUrl,
        },
      ],
      errors: [],
      isPrivate: false,
    };
  } catch (err) {
    return {
      files: [],
      errors: [
        `Gagal mengunduh "${hintTitle || sourceUrl}": ${
          err instanceof Error ? err.message : String(err)
        }`,
      ],
      isPrivate: false,
    };
  }
}

function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const normalMatch = header.match(/filename="?([^";]+)"?/i);
  return normalMatch ? normalMatch[1].trim() : null;
}

function inferExtensionFromMime(mime: string): string {
  if (mime.includes("pdf")) return ".pdf";
  if (mime.includes("wordprocessingml")) return ".docx";
  if (mime.includes("spreadsheetml")) return ".xlsx";
  if (mime.includes("zip")) return ".zip";
  if (mime.includes("png")) return ".png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return ".jpg";
  if (mime.includes("text/plain")) return ".txt";
  if (mime.includes("csv")) return ".csv";
  return "";
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
