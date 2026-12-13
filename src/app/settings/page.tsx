import { getPublicSettings } from "@/lib/db";
import { SettingsClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getPublicSettings();
  return <SettingsClient initialSettings={settings} />;
}
