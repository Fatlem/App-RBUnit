import { getPublicSettings } from "@/lib/db";
import { SettingsClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const settings = getPublicSettings();
  return <SettingsClient initialSettings={settings} />;
}
