import type { LucideIcon } from "lucide-react";

const tones = {
  blue: "bg-blue text-blue-ink",
  mint: "bg-mint text-mint-ink",
  peach: "bg-peach text-peach-ink",
  lavender: "bg-lavender text-lavender-ink",
} as const;
export type Tone = keyof typeof tones;

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

export function PagePlaceholder({
  title, subtitle, icon: Icon, tone = "blue",
}: { title: string; subtitle: string; icon: LucideIcon; tone?: Tone }) {
  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} />
      <div className="card-soft flex flex-col items-center gap-4 px-6 py-12 text-center">
        <span className={`grid h-16 w-16 place-items-center rounded-2xl ${tones[tone]}`}>
          <Icon className="h-8 w-8" aria-hidden />
        </span>
        <p className="font-display text-xl font-semibold">Coming soon</p>
        <p className="max-w-sm text-muted-foreground">This space is being prepared for your family.</p>
      </div>
    </div>
  );
}
