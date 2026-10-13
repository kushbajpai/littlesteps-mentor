// Small shared pieces of the LittleSteps UI.
import type { ReactNode } from "react";
import { AlertTriangle, Info, ShieldCheck, CheckCircle2, type LucideIcon } from "lucide-react";
import { categoryById, type CategoryColor } from "@/content";
import { mdLite } from "@/lib/engine";

export const TONE: Record<CategoryColor, string> = {
  blue: "bg-blue text-blue-ink",
  mint: "bg-mint text-mint-ink",
  peach: "bg-peach text-peach-ink",
  lavender: "bg-lavender text-lavender-ink",
};

export function Pill({
  children,
  tone,
  className = "",
}: {
  children: ReactNode;
  tone?: CategoryColor | undefined;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone ? TONE[tone] : "bg-secondary text-muted-foreground"} ${className}`}
    >
      {children}
    </span>
  );
}

export function CatPill({ id }: { id: string }) {
  const c = categoryById(id);
  return <Pill tone={c.color}>{c.short}</Pill>;
}

const NOTICE_STYLE = {
  info: { cls: "bg-blue text-blue-ink", Icon: Info },
  warn: { cls: "bg-peach text-peach-ink", Icon: AlertTriangle },
  danger: {
    cls: "bg-[#fde2e2] text-[#9b1c1c] dark:bg-[#4a1f22] dark:text-[#ffb4b4]",
    Icon: AlertTriangle,
  },
  calm: { cls: "bg-mint text-mint-ink", Icon: CheckCircle2 },
  safety: { cls: "bg-peach text-peach-ink", Icon: ShieldCheck },
} as const;

export function Notice({
  kind = "info",
  title,
  children,
  icon,
}: {
  kind?: keyof typeof NOTICE_STYLE;
  title?: string;
  children?: ReactNode;
  icon?: LucideIcon;
}) {
  const { cls, Icon } = NOTICE_STYLE[kind];
  const I = icon ?? Icon;
  return (
    <div
      role={kind === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-[0.95rem] ${cls}`}
    >
      <I className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function Card({
  children,
  className = "",
  soft,
}: {
  children: ReactNode;
  className?: string;
  soft?: boolean;
}) {
  return (
    <section
      className={`${soft ? "rounded-[var(--radius)] bg-secondary" : "card-soft"} flex min-w-0 flex-col gap-3 p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function Empty({ icon: I, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-6 text-center text-muted-foreground">
      <I className="h-8 w-8" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

// Coach answers and other model text: escaped first, then a tiny Markdown subset (no links or HTML).
export function Markdown({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`ls-md ${className}`} dangerouslySetInnerHTML={{ __html: mdLite(text) }} />
  );
}

export function StarText({ n }: { n: number }) {
  return (
    <span className="tracking-widest text-star" aria-label={`${n} out of 5`}>
      {"★".repeat(n)}
      <span className="text-border">{"★".repeat(5 - n)}</span>
    </span>
  );
}

export function Ring({ done, total, label }: { done: number; total: number; label?: string }) {
  const r = 32,
    C = 2 * Math.PI * r,
    f = total ? Math.min(1, done / total) : 0;
  return (
    <svg
      viewBox="0 0 76 76"
      className="h-[76px] w-[76px] shrink-0"
      role="img"
      aria-label={label ?? `${done} of ${total}`}
    >
      <circle cx="38" cy="38" r={r} fill="none" strokeWidth="9" className="stroke-secondary" />
      <circle
        cx="38"
        cy="38"
        r={r}
        fill="none"
        strokeWidth="9"
        strokeLinecap="round"
        className="stroke-primary"
        strokeDasharray={`${(C * f).toFixed(1)} ${C.toFixed(1)}`}
        transform="rotate(-90 38 38)"
      />
      <text
        x="38"
        y="44"
        textAnchor="middle"
        className="fill-foreground font-display text-[20px] font-semibold"
      >
        {done}/{total}
      </text>
    </svg>
  );
}

export function Bars({
  rows,
}: {
  rows: { label: string; value: number; max: number; display: string }[];
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div
          key={r.label}
          className="grid grid-cols-[minmax(0,9rem)_1fr_2.4rem] items-center gap-2.5 text-sm"
        >
          <span className="truncate">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
            <span
              className="block h-full rounded-full bg-primary/75"
              style={{ width: `${r.max ? (r.value / r.max) * 100 : 0}%` }}
            />
          </span>
          <b className="text-right tabular-nums">{r.display}</b>
        </div>
      ))}
    </div>
  );
}

export const DIFF_LABEL = ["", "Gentle", "Moderate", "Stretch"] as const;
