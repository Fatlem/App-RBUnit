import { listThematics, listUnits } from "@/lib/db";
import { MasterDataManager } from "@/components/MasterDataManager";

export const dynamic = "force-dynamic";

export default async function MasterPage() {
  const units = await listUnits(true);
  const thematics = await listThematics(true);
  return (
    <MasterDataManager initialUnits={units} initialThematics={thematics} />
  );
}
