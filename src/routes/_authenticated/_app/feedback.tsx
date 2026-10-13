import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/feedback")({
  head: () => ({ meta: [{ title: "Feedback · LittleSteps" }, { name: "description", content: "Tell us what would help your family." }] }),
  component: () => <PagePlaceholder title="Feedback" subtitle="Tell us what would help your family." icon={MessageSquare} tone="lavender" />,
});
