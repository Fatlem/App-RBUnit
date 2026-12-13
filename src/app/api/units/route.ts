import { NextRequest, NextResponse } from "next/server";
import { createUnit, listUnits, updateUnit } from "@/lib/db";

export async function GET(req: NextRequest) {
  const includeInactive =
    req.nextUrl.searchParams.get("includeInactive") === "true";
  const units = await listUnits(includeInactive);
  return NextResponse.json({ units });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      code?: string;
      name?: string;
      short_name?: string;
      lead_role?: string;
      description?: string;
    };
    if (!body.code || !body.name || !body.short_name) {
      return NextResponse.json(
        { error: "Kode, nama lengkap, dan nama singkat unit kerja wajib diisi." },
        { status: 400 }
      );
    }
    const unit = await createUnit({
      code: body.code,
      name: body.name,
      short_name: body.short_name,
      lead_role: body.lead_role,
      description: body.description,
    });
    return NextResponse.json({ unit }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menambah unit kerja" },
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
      short_name?: string;
      lead_role?: string;
      description?: string;
      is_active?: number;
    };
    if (!body.id) {
      return NextResponse.json({ error: "ID unit wajib diisi." }, { status: 400 });
    }
    const unit = await updateUnit(body.id, body);
    if (!unit) {
      return NextResponse.json(
        { error: "Unit kerja tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ unit });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui unit kerja" },
      { status: 500 }
    );
  }
}
