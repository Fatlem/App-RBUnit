import { NextRequest, NextResponse } from "next/server";
import { getRubric, saveRubric } from "@/lib/db";
import type { RubricPillar } from "@/lib/types";

export async function GET() {
  const pillars = await getRubric();
  return NextResponse.json({ pillars });
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as { pillars?: RubricPillar[] };
    if (!Array.isArray(body.pillars) || body.pillars.length === 0) {
      return NextResponse.json(
        { error: "Data rubrik tidak boleh kosong." },
        { status: 400 }
      );
    }

    const totalCriteriaWeight = body.pillars.reduce(
      (acc, p) =>
        acc + p.criteria.reduce((cAcc, c) => cAcc + Number(c.weight || 0), 0),
      0
    );

    if (Math.abs(totalCriteriaWeight - 100) > 0.01) {
      return NextResponse.json(
        {
          error: `Total bobot seluruh kriteria harus tepat 100% (saat ini: ${totalCriteriaWeight.toFixed(
            1
          )}%).`,
        },
        { status: 400 }
      );
    }

    const updated = await saveRubric(body.pillars);
    return NextResponse.json({ pillars: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan rubrik" },
      { status: 500 }
    );
  }
}
