import { getRubric } from "@/lib/db";
import { RubricEditor } from "@/components/RubricEditor";

export const dynamic = "force-dynamic";

export default function RubricPage() {
  const pillars = getRubric();
  return <RubricEditor initialPillars={pillars} />;
}
