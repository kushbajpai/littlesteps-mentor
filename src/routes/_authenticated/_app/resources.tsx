import { createFileRoute } from "@tanstack/react-router";
import { Copy, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ls/bits";
import { CONFIG, RESOURCES } from "@/content";

export const Route = createFileRoute("/_authenticated/_app/resources")({
  head: () => ({
    meta: [
      { title: "Parent Resources · LittleSteps" },
      { name: "description", content: "Short, practical guides for parents." },
    ],
  }),
  component: Resources,
});

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`Copied ${text}`);
  } catch {
    toast.error("Couldn't copy. Please note the number down.");
  }
}

function Resources() {
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h1 className="text-3xl">Parent Resources</h1>
        <p className="mt-1 text-muted-foreground">
          Short, practical guides. General information, not medical advice.
        </p>
      </section>
      <Card className="flex flex-col gap-2">
        <h3 className="text-lg">Helplines (India)</h3>
        {CONFIG.emergency.map((e) => (
          <div
            key={e.number}
            className="flex items-center justify-between gap-2 border-b py-1.5 last:border-0"
          >
            <span>{e.label}</span>
            <span className="flex items-center gap-1">
              <a
                href={`tel:${e.number}`}
                className="inline-flex min-h-11 items-center gap-1 px-2 font-bold text-primary"
              >
                <Phone className="h-4 w-4" aria-hidden />
                {e.number}
              </a>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Copy ${e.number}`}
                onClick={() => copy(e.number)}
              >
                <Copy aria-hidden />
              </Button>
            </span>
          </div>
        ))}
        <p className="text-sm text-muted-foreground">
          Outside India, use your local emergency number.
        </p>
      </Card>
      {RESOURCES.map((r) => (
        <details key={r.id} className="card-soft p-5" id={`res-${r.id}`}>
          <summary className="cursor-pointer font-semibold">{r.title}</summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            {r.body.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
