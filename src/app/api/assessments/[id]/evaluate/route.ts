import { NextRequest, NextResponse } from "next/server";
import {
  getAssessmentDetail,
  getEffectiveGeminiApiKey,
  getRubric,
  getSetting,
  saveAiAnalysisResult,
} from "@/lib/db";
import { runHybridEvaluation } from "@/lib/evaluator-engine";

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

    let preferHeuristic = false;
    try {
      const body = (await req.json()) as { mode?: string };
      if (body?.mode === "heuristic") {
        preferHeuristic = true;
      }
    } catch {
      // empty body is fine
    }

    const pillars = await getRubric();
    const geminiApiKey = await getEffectiveGeminiApiKey();
    const geminiModel = await getSetting("gemini_model") || "gemini-2.5-flash";

    const result = await runHybridEvaluation({
      assessment,
      pillars,
      geminiApiKey,
      geminiModel,
      preferHeuristic,
    });

    const updated = await saveAiAnalysisResult({
      assessmentId: id,
      mode: result.mode,
      executiveSummary: result.executiveSummary,
      criterionResults: result.criterionResults,
    });

    return NextResponse.json({
      assessment: updated,
      mode: result.mode,
      warning: result.warning || null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menjalankan analisis penilaian",
      },
      { status: 500 }
    );
  }
}
