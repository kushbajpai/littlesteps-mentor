import { createFileRoute } from "@tanstack/react-router";
import { Sprout } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/journey")({
  head: () => ({ meta: [{ title: "Growth Journey · LittleSteps" }, { name: "description", content: "Your private growth journal." }] }),
  component: () => <PagePlaceholder title="Growth Journey" subtitle="Your private growth journal." icon={Sprout} tone="mint" />,
});
