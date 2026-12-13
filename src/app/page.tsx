import {
  getPublicSettings,
  listAssessments,
  listThematics,
  listUnits,
} from "@/lib/db";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const assessments = await listAssessments();
  const units = await listUnits();
  const thematics = await listThematics();
  const settings = await getPublicSettings();

  return (
    <DashboardClient
      initialAssessments={assessments}
      units={units}
      thematics={thematics}
      hasGeminiKey={settings.has_gemini_key}
    />
  );
}
