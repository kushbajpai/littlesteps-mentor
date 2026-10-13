export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect x="2" y="20" width="9" height="9" rx="2.5" className="fill-mint" />
        <rect x="11.5" y="13" width="9" height="16" rx="2.5" className="fill-blue" />
        <rect x="21" y="6" width="9" height="23" rx="2.5" className="fill-peach" />
        <circle cx="25.5" cy="3.5" r="2.5" className="fill-star" />
      </svg>
      <span className="font-display text-xl font-bold leading-none text-foreground">LittleSteps</span>
    </span>
  );
}

export function HeroIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 220" className={className} role="img" aria-label="A child happily climbing small steps">
      <ellipse cx="160" cy="205" rx="140" ry="10" className="fill-secondary" />
      <rect x="40" y="150" width="70" height="52" rx="12" className="fill-mint" />
      <rect x="110" y="112" width="70" height="90" rx="12" className="fill-blue" />
      <rect x="180" y="74" width="70" height="128" rx="12" className="fill-peach" />
      <rect x="250" y="40" width="40" height="162" rx="12" className="fill-lavender" />
      <path d="M270 14 l4 9 10 1 -7.5 6.5 2.5 10 -9 -5.5 -9 5.5 2.5 -10 -7.5 -6.5 10 -1z" className="fill-star" />
      {/* child */}
      <g transform="translate(128 34)">
        <path d="M14 76 l-6 26" strokeWidth="7" strokeLinecap="round" className="stroke-blue-ink" fill="none" />
        <path d="M30 76 l14 4" strokeWidth="7" strokeLinecap="round" className="stroke-blue-ink" fill="none" />
        <rect x="6" y="38" width="32" height="42" rx="14" className="fill-star" />
        <path d="M36 50 l18 -14" strokeWidth="6" strokeLinecap="round" className="stroke-peach-ink" fill="none" />
        <path d="M8 52 l-12 10" strokeWidth="6" strokeLinecap="round" className="stroke-peach-ink" fill="none" />
        <circle cx="22" cy="22" r="17" className="fill-peach-ink" />
        <circle cx="22" cy="25" r="14" className="fill-peach" />
        <circle cx="17" cy="24" r="1.8" className="fill-foreground" />
        <circle cx="27" cy="24" r="1.8" className="fill-foreground" />
        <path d="M17 30 q5 4 10 0" strokeWidth="2" strokeLinecap="round" className="stroke-foreground" fill="none" />
      </g>
    </svg>
  );
}
