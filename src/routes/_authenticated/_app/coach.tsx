import { createFileRoute } from "@tanstack/react-router";
import { MessageCircleHeart } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/_app/coach")({
  head: () => ({ meta: [{ title: "Child Coach · LittleSteps" }, { name: "description", content: "A calm coach for tricky moments." }] }),
  component: () => <PagePlaceholder title="Child Coach" subtitle="A calm coach for tricky moments." icon={MessageCircleHeart} tone="lavender" />,
});
