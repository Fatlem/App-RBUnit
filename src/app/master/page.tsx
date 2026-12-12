import { listThematics, listUnits } from "@/lib/db";
import { MasterDataManager } from "@/components/MasterDataManager";

export const dynamic = "force-dynamic";

export default function MasterPage() {
  const units = listUnits(true);
  const thematics = listThematics(true);
  return (
    <MasterDataManager initialUnits={units} initialThematics={thematics} />
  );
}
