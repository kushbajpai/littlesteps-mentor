import { createFileRoute } from "@tanstack/react-router";
import { Map } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/plans")({
  head: () => ({ meta: [{ title: "Learning Plans · LittleSteps" }, { name: "description", content: "Step-by-step plans to grow skills." }] }),
  component: () => <PagePlaceholder title="Learning Plans" subtitle="Step-by-step plans to grow skills." icon={Map} tone="blue" />,
});
