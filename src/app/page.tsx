import {
  getPublicSettings,
  listAssessments,
  listThematics,
  listUnits,
} from "@/lib/db";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const assessments = listAssessments();
  const units = listUnits();
  const thematics = listThematics();
  const settings = getPublicSettings();

  return (
    <DashboardClient
      initialAssessments={assessments}
      units={units}
      thematics={thematics}
      hasGeminiKey={settings.has_gemini_key}
    />
  );
}
