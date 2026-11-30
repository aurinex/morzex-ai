type Props = {
  items: string[];
  tone?: "lime" | "pink" | "cyan" | "ink";
  reverse?: boolean;
  speed?: number;
  compact?: boolean;
};

const TONES: Record<string, string> = {
  lime: "bg-accent-2 text-ink",
  pink: "bg-accent text-white",
  cyan: "bg-accent-3 text-ink",
  ink: "bg-ink text-accent-2",
};

export function Ticker({ items, tone = "lime", reverse = false, speed = 46, compact = false }: Props) {
  const row = [...items, ...items];
  return (
    <div className={`ticker ${TONES[tone]} ${compact ? "py-1.5" : "py-2.5"}`} aria-hidden="true">
      <div className="ticker-track" style={{ animationDuration: `${speed}s`, animationDirection: reverse ? "reverse" : "normal" }}>
        {row.map((t, i) => (
          <span key={i} className={`flex items-center gap-4 px-5 font-mono uppercase tracking-[0.12em] ${compact ? "text-[0.6875rem]" : "text-[0.75rem]"} font-bold`}>
            {t} <span className="text-[0.875rem]">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
