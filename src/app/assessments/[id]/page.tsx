import { notFound } from "next/navigation";
import { getAssessmentDetail, getPublicSettings, getRubric } from "@/lib/db";
import { AssessmentWorkspace } from "@/components/AssessmentWorkspace";

export const dynamic = "force-dynamic";

export default async function AssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const assessment = await getAssessmentDetail(id);
  if (!assessment) {
    notFound();
  }
  const pillars = await getRubric();
  const settings = await getPublicSettings();

  return (
    <AssessmentWorkspace
      initialAssessment={assessment}
      pillars={pillars}
      hasGeminiKey={settings.has_gemini_key}
      geminiModel={settings.gemini_model}
    />
  );
}
