import { getPublicSettings, listThematics, listUnits } from "@/lib/db";
import { NewAssessmentForm } from "@/components/NewAssessmentForm";

export const dynamic = "force-dynamic";

export default function NewAssessmentPage() {
  const units = listUnits();
  const thematics = listThematics();
  const settings = getPublicSettings();

  return (
    <NewAssessmentForm
      units={units}
      thematics={thematics}
      defaultYear={settings.default_year}
      hasGeminiKey={settings.has_gemini_key}
    />
  );
}
