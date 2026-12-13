import { NextRequest, NextResponse } from "next/server";
import { createAssessment, listAssessments } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const yearStr = sp.get("year");
  const assessments = await listAssessments({
    unitId: sp.get("unitId") || undefined,
    thematicId: sp.get("thematicId") || undefined,
    status: sp.get("status") || undefined,
    year: yearStr ? Number(yearStr) : undefined,
  });
  return NextResponse.json({ assessments });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      unit_id?: string;
      thematic_id?: string;
      period_year?: number;
      period_quarter?: string;
      action_plan_summary?: string;
      outcome_summary?: string;
    };

    if (!body.title || !body.unit_id || !body.thematic_id) {
      return NextResponse.json(
        {
          error:
            "Judul rencana aksi, unit kerja/kedeputian, dan tematik RB wajib dipilih.",
        },
        { status: 400 }
      );
    }

    const assessment = await createAssessment({
      title: body.title,
      unit_id: body.unit_id,
      thematic_id: body.thematic_id,
      period_year: Number(body.period_year) || 2026,
      period_quarter: body.period_quarter || "TW II",
      action_plan_summary: body.action_plan_summary || "",
      outcome_summary: body.outcome_summary || "",
    });

    return NextResponse.json({ assessment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal membuat pengajuan penilaian",
      },
      { status: 500 }
    );
  }
}
