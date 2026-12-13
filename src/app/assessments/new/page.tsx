import { getPublicSettings, listThematics, listUnits } from "@/lib/db";
import { NewAssessmentForm } from "@/components/NewAssessmentForm";

export const dynamic = "force-dynamic";

export default async function NewAssessmentPage() {
  const units = await listUnits();
  const thematics = await listThematics();
  const settings = await getPublicSettings();

  return (
    <NewAssessmentForm
      units={units}
      thematics={thematics}
      defaultYear={settings.default_year}
      hasGeminiKey={settings.has_gemini_key}
    />
  );
}
