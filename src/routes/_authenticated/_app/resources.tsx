import { createFileRoute } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/resources")({
  head: () => ({ meta: [{ title: "Parent Resources · LittleSteps" }, { name: "description", content: "Helpful reading for parents." }] }),
  component: () => <PagePlaceholder title="Parent Resources" subtitle="Helpful reading for parents." icon={BookOpen} tone="peach" />,
});
