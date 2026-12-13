import { NextRequest, NextResponse } from "next/server";
import { createThematic, listThematics, updateThematic } from "@/lib/db";
import { duplicateCode, invalidInput } from "@/lib/input-guard";

export async function GET(req: NextRequest) {
  const includeInactive =
    req.nextUrl.searchParams.get("includeInactive") === "true";
  const thematics = await listThematics(includeInactive);
  return NextResponse.json({ thematics });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      code?: string;
      name?: string;
      category?: string;
      description?: string;
      keywords?: string[];
      expected_outcomes?: string;
    };
    if (!body.code || !body.name || !body.description) {
      return NextResponse.json(
        { error: "Kode, nama, dan deskripsi tematik wajib diisi." },
        { status: 400 }
      );
    }
    const problem = invalidInput(body);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    if (duplicateCode(await listThematics(true), body.code)) {
      return NextResponse.json({ error: "Kode tematik sudah dipakai." }, { status: 409 });
    }
    const thematic = await createThematic({
      code: body.code,
      name: body.name,
      category: body.category || "RB Tematik Kemenko Bidang Pangan",
      description: body.description,
      keywords: Array.isArray(body.keywords) ? body.keywords : [],
      expected_outcomes: body.expected_outcomes || "",
    });
    return NextResponse.json({ thematic }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menambah tematik" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      code?: string;
      name?: string;
      category?: string;
      description?: string;
      keywords?: string[];
      expected_outcomes?: string;
      is_active?: number;
    };
    if (!body.id) {
      return NextResponse.json(
        { error: "ID tematik wajib diisi." },
        { status: 400 }
      );
    }
    const problem = invalidInput(body);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    if (duplicateCode(await listThematics(true), body.code, body.id)) {
      return NextResponse.json({ error: "Kode tematik sudah dipakai." }, { status: 409 });
    }
    const thematic = await updateThematic(body.id, body);
    if (!thematic) {
      return NextResponse.json(
        { error: "Tematik tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ thematic });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui tematik" },
      { status: 500 }
    );
  }
}
