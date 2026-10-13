import { createFileRoute } from "@tanstack/react-router";
import { School } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/school")({
  head: () => ({ meta: [{ title: "School · LittleSteps" }, { name: "description", content: "School made simpler." }] }),
  component: () => <PagePlaceholder title="School" subtitle="School made simpler." icon={School} tone="peach" />,
});
