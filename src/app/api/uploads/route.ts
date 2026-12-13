import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { IS_CLOUD } from "@/lib/database";
import { createUploadUrl } from "@/lib/storage";

/** Online: beri URL upload langsung ke Supabase. Lokal: { direct: false }. */
export async function POST(req: NextRequest) {
  if (!IS_CLOUD) return NextResponse.json({ direct: false });
  try {
    const { names } = (await req.json()) as { names: string[] };
    const targets = await Promise.all(
      names.map(async (name) => {
        const ext = /\.[A-Za-z0-9]+$/.exec(name)?.[0] ?? "";
        const key = `tmp/${crypto.randomUUID()}${ext}`;
        return { key, url: await createUploadUrl(key) };
      })
    );
    return NextResponse.json({ direct: true, targets });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyiapkan upload" },
      { status: 500 }
    );
  }
}
