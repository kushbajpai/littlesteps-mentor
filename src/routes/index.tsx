import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { BrandMark } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LittleSteps — Your Parenting Mentor" },
      { name: "description", content: "Small daily actions. Strong foundations for life. Play-based daily activities and calm guidance for parents of young children." },
      { property: "og:title", content: "LittleSteps — Your Parenting Mentor" },
      { property: "og:description", content: "Small daily actions. Strong foundations for life." },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) =>
      navigate({ to: data.session ? "/today" : "/auth", replace: true }),
    );
  }, [navigate]);
  return (
    <main className="grid min-h-screen place-items-center">
      <BrandMark className="animate-pulse" />
    </main>
  );
}
