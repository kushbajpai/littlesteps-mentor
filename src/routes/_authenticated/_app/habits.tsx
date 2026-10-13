import { createFileRoute } from "@tanstack/react-router";
import { Leaf } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/habits")({
  head: () => ({ meta: [{ title: "Habits & Yoga · LittleSteps" }, { name: "description", content: "Gentle routines and movement." }] }),
  component: () => <PagePlaceholder title="Habits & Yoga" subtitle="Gentle routines and movement." icon={Leaf} tone="mint" />,
});
