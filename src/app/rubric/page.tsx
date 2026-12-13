import { getRubric } from "@/lib/db";
import { RubricEditor } from "@/components/RubricEditor";

export const dynamic = "force-dynamic";

export default async function RubricPage() {
  const pillars = await getRubric();
  return <RubricEditor initialPillars={pillars} />;
}
