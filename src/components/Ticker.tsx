export interface TickerItem {
  label: string;
  value: string;
  tone?: "amber" | "teal" | "plain" | "coral";
}

const toneClass: Record<string, string> = {
  amber: "text-amber2",
  teal: "text-teal2",
  coral: "text-coral",
  plain: "text-ink",
};

function Row({ items }: { items: TickerItem[] }) {
  return (
    <>
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-baseline gap-2 px-5 shrink-0">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-dim">
            {it.label}
          </span>
          <span className={`font-mono text-[0.78rem] font-medium ${toneClass[it.tone ?? "plain"]}`}>
            {it.value}
          </span>
          <span className="ml-4 inline-block h-1 w-1 rotate-45 bg-line2 align-middle" />
        </span>
      ))}
    </>
  );
}

export default function Ticker({ items }: { items: TickerItem[] }) {
  return (
    <div
      className="relative overflow-hidden border-y border-line bg-[#0d1a15]/80 py-2"
      aria-hidden
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-bg to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-bg to-transparent" />
      <div className="flex w-max whitespace-nowrap animate-ticker">
        <Row items={items} />
        <Row items={items} />
      </div>
    </div>
  );
}
