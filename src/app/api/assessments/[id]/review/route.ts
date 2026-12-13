import { NextRequest, NextResponse } from "next/server";
import { saveEvaluatorReview } from "@/lib/db";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await req.json()) as {
      evaluator_name?: string;
      evaluator_notes?: string;
      action_plan_summary?: string;
      outcome_summary?: string;
      finalize?: boolean;
      scores?: Array<{
        criterion_id: string;
        evaluator_score: number | null;
        evaluator_note: string;
      }>;
    };

    const updated = await saveEvaluatorReview({
      assessmentId: id,
      evaluatorName: body.evaluator_name || "Evaluator Tim RB",
      evaluatorNotes: body.evaluator_notes || "",
      actionPlanSummary: body.action_plan_summary,
      outcomeSummary: body.outcome_summary,
      finalize: Boolean(body.finalize),
      scores: Array.isArray(body.scores) ? body.scores : [],
    });

    return NextResponse.json({ assessment: updated });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan hasil review evaluator",
      },
      { status: 500 }
    );
  }
}
