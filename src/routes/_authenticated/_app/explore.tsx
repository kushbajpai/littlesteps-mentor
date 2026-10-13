import { createFileRoute } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/explore")({
  head: () => ({ meta: [{ title: "Explore · LittleSteps" }, { name: "description", content: "Browse play-based activities for every day." }] }),
  component: () => <PagePlaceholder title="Explore" subtitle="Browse play-based activities for every day." icon={Compass} tone="blue" />,
});
