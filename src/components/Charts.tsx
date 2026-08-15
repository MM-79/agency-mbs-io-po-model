import { useMemo, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { useLerpedSeries, useMeasure } from "../hooks/useAnimated";
import {
  MonthRow,
  ScenarioStats,
  fmtCompactUSD,
  fmtNum,
  fmtPct,
  fmtUSD0,
  niceMax,
} from "../lib/model";

const AMBER = "#f0b445";
const TEAL = "#43d3a6";
const CORAL = "#e2694f";
const GRID = "rgba(233,239,228,0.08)";
const AXIS = "#5f7a6b";

const yearTicks = (n: number) => {
  const step = n > 240 ? 60 : n > 120 ? 36 : 12;
  const ticks: number[] = [];
  for (let m = 0; m <= n; m += step) ticks.push(m);
  return ticks;
};

function ChartFrame({
  width,
  height,
  padL,
  padR,
  padT,
  padB,
  yMax,
  nMonths,
  children,
}: {
  width: number;
  height: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  yMax: number;
  nMonths: number;
  children: ReactNode;
}) {
  const iw = width - padL - padR;
  const ih = height - padT - padB;
  return (
    <>
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = padT + ih - ih * f;
        return (
          <g key={f}>
            <line x1={padL} x2={width - padR} y1={y} y2={y} stroke={GRID} strokeDasharray="3 4" />
            <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fontFamily="IBM Plex Mono" fill={AXIS}>
              {fmtCompactUSD(yMax * f)}
            </text>
          </g>
        );
      })}
      <line x1={padL} x2={width - padR} y1={padT + ih} y2={padT + ih} stroke="rgba(233,239,228,0.16)" />
      {yearTicks(nMonths).map((m) => {
        const x = padL + (m / Math.max(1, nMonths - 1)) * iw;
        return (
          <text key={m} x={x} y={height - 8} textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono" fill={AXIS}>
            {m === 0 ? "0" : `Y${Math.round(m / 12)}`}
          </text>
        );
      })}
      {children}
    </>
  );
}

function useHoverIndex(width: number, padL: number, padR: number, n: number) {
  const [idx, setIdx] = useState<number | null>(null);
  const onMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const iw = width - padL - padR;
    if (iw <= 0) return;
    const t = (x - padL) / iw;
    if (t < -0.02 || t > 1.02) return setIdx(null);
    setIdx(Math.round(Math.min(1, Math.max(0, t)) * (n - 1)));
  };
  return { idx, onMove, clear: () => setIdx(null) };
}

function LegendChip({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-mut">
      <span className="h-2 w-2 rounded-[2px]" style={{ background: color }} />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Stacked monthly IO (interest) + PO (principal) cash-flow area      */
/* ------------------------------------------------------------------ */

export function StackedFlowChart({ rows }: { rows: MonthRow[] }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const H = 270;
  const padL = 58, padR = 14, padT = 16, padB = 26;

  const targets = useMemo(
    () => [rows.map((r) => r.io), rows.map((r) => r.po)],
    [rows]
  );
  const [ioS, poS] = useLerpedSeries(targets);

  const yMax = useMemo(() => {
    let m = 0;
    for (const r of rows) m = Math.max(m, r.total);
    return niceMax(m * 1.05);
  }, [rows]);

  const { idx, onMove, clear } = useHoverIndex(width, padL, padR, rows.length);

  const n = rows.length;
  const iw = Math.max(1, width - padL - padR);
  const ih = H - padT - padB;
  const x = (i: number) => padL + (i / Math.max(1, n - 1)) * iw;
  const y = (v: number) => padT + ih - (v / yMax) * ih;

  let poArea = `M ${x(0)} ${y(0)}`;
  let ioArea = "";
  if (width > 0) {
    poArea = `M ${x(0)} ${y(poS[0] ?? 0)}`;
    for (let i = 1; i < n; i++) poArea += ` L ${x(i)} ${y(poS[i])}`;
    poArea += ` L ${x(n - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`;
    ioArea = `M ${x(0)} ${y(poS[0] + ioS[0])}`;
    for (let i = 1; i < n; i++) ioArea += ` L ${x(i)} ${y(poS[i] + ioS[i])}`;
    for (let i = n - 1; i >= 0; i--) ioArea += ` L ${x(i)} ${y(poS[i])}`;
    ioArea += " Z";
  }

  const hover = idx !== null && idx < n ? rows[idx] : null;
  const tooltipLeft = hover && width > 0 ? x(idx!) : 0;

  return (
    <div ref={ref} className="relative" onMouseMove={onMove} onMouseLeave={clear}>
      <div className="mb-2 flex items-center gap-5">
        <LegendChip color={AMBER} label="IO · interest" />
        <LegendChip color={TEAL} label="PO · principal" />
      </div>
      {width > 0 && (
        <svg width={width} height={H} className="block">
          <defs>
            <linearGradient id="ioGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={AMBER} stopOpacity="0.55" />
              <stop offset="100%" stopColor={AMBER} stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="poGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={TEAL} stopOpacity="0.5" />
              <stop offset="100%" stopColor={TEAL} stopOpacity="0.12" />
            </linearGradient>
          </defs>
          <ChartFrame width={width} height={H} padL={padL} padR={padR} padT={padT} padB={padB} yMax={yMax} nMonths={n}>
            <path d={ioArea} fill="url(#ioGrad)" />
            <path d={poArea} fill="url(#poGrad)" />
            {hover && (
              <g>
                <line x1={x(idx!)} x2={x(idx!)} y1={padT} y2={padT + ih} stroke="rgba(233,239,228,0.35)" strokeDasharray="2 3" />
                <circle cx={x(idx!)} cy={y(poS[idx!] + ioS[idx!])} r="3.5" fill={AMBER} stroke="#0b1512" strokeWidth="1.5" />
                <circle cx={x(idx!)} cy={y(poS[idx!])} r="3.5" fill={TEAL} stroke="#0b1512" strokeWidth="1.5" />
              </g>
            )}
          </ChartFrame>
        </svg>
      )}
      {hover && (
        <div
          className="pointer-events-none absolute top-6 z-10 w-44 rounded-md border border-line2 bg-[#0e1c16]/95 p-3 shadow-xl shadow-black/40"
          style={{
            left: tooltipLeft,
            transform: tooltipLeft > (width ?? 0) * 0.62 ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
          }}
        >
          <div className="mb-1.5 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-dim">
            Month {hover.month} · bal {fmtCompactUSD(hover.beg)}
          </div>
          <div className="flex justify-between font-mono text-[0.74rem]">
            <span style={{ color: AMBER }}>IO</span>
            <span className="text-ink">{fmtUSD0(hover.io)}</span>
          </div>
          <div className="flex justify-between font-mono text-[0.74rem]">
            <span style={{ color: TEAL }}>PO</span>
            <span className="text-ink">{fmtUSD0(hover.po)}</span>
          </div>
          <div className="mt-1 flex justify-between border-t border-line pt-1 font-mono text-[0.74rem] font-medium">
            <span className="text-mut">Total</span>
            <span className="text-ink">{fmtUSD0(hover.total)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Balance amortization across Slow / Base / Fast                     */
/* ------------------------------------------------------------------ */

const SCEN_COLOR: Record<string, string> = {
  slow: TEAL,
  base: AMBER,
  fast: CORAL,
};

export function BalanceChart({
  stats,
  activeKey,
  balance,
}: {
  stats: ScenarioStats[];
  activeKey: string | null;
  balance: number;
}) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const H = 250;
  const padL = 58, padR = 14, padT = 16, padB = 26;

  const targets = useMemo(() => stats.map((s) => s.endSeries), [stats]);
  const series = useLerpedSeries(targets);

  const n = targets[0]?.length ?? 0;
  const yMax = niceMax(balance * 1.02);
  const { idx, onMove, clear } = useHoverIndex(width, padL, padR, n);

  const iw = Math.max(1, width - padL - padR);
  const ih = H - padT - padB;
  const x = (i: number) => padL + (i / Math.max(1, n - 1)) * iw;
  const y = (v: number) => padT + ih - (v / yMax) * ih;

  const paths = series.map((s) => {
    if (width <= 0 || s.length === 0) return "";
    let d = `M ${x(0)} ${y(s[0])}`;
    for (let i = 1; i < s.length; i++) d += ` L ${x(i)} ${y(s[i])}`;
    return d;
  });

  return (
    <div ref={ref} className="relative" onMouseMove={onMove} onMouseLeave={clear}>
      <div className="mb-2 flex items-center gap-5">
        {stats.map((s) => (
          <LegendChip
            key={s.def.key}
            color={SCEN_COLOR[s.def.key]}
            label={`${s.def.name} ${fmtPct(s.cpr, 0)} CPR`}
          />
        ))}
      </div>
      {width > 0 && n > 0 && (
        <svg width={width} height={H} className="block">
          <ChartFrame width={width} height={H} padL={padL} padR={padR} padT={padT} padB={padB} yMax={yMax} nMonths={n}>
            {stats.map((s, si) => (
              <path
                key={s.def.key}
                d={paths[si]}
                fill="none"
                stroke={SCEN_COLOR[s.def.key]}
                strokeWidth={activeKey === s.def.key ? 2.4 : 1.4}
                strokeOpacity={activeKey === null || activeKey === s.def.key ? 1 : 0.42}
              />
            ))}
            {idx !== null && idx < n && (
              <g>
                <line x1={x(idx)} x2={x(idx)} y1={padT} y2={padT + ih} stroke="rgba(233,239,228,0.35)" strokeDasharray="2 3" />
                {stats.map((s, si) => (
                  <circle
                    key={s.def.key}
                    cx={x(idx)}
                    cy={y(series[si][idx])}
                    r="3.5"
                    fill={SCEN_COLOR[s.def.key]}
                    stroke="#0b1512"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            )}
          </ChartFrame>
        </svg>
      )}
      {idx !== null && idx < n && width > 0 && (
        <div
          className="pointer-events-none absolute top-6 z-10 w-48 rounded-md border border-line2 bg-[#0e1c16]/95 p-3 shadow-xl shadow-black/40"
          style={{
            left: x(idx),
            transform: x(idx) > width * 0.6 ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
          }}
        >
          <div className="mb-1.5 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-dim">
            Month {idx + 1} · end balance
          </div>
          {stats.map((s, si) => (
            <div key={s.def.key} className="flex justify-between font-mono text-[0.74rem]">
              <span style={{ color: SCEN_COLOR[s.def.key] }}>{s.def.name}</span>
              <span className="text-ink">{fmtUSD0(series[si][idx])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Scenario comparison bars (exact simulated Year-1 flows)            */
/* ------------------------------------------------------------------ */

export function ScenarioBars({ stats }: { stats: ScenarioStats[] }) {
  const max = Math.max(...stats.map((s) => Math.max(s.exactY1IO, s.exactY1PO)), 1);
  return (
    <div className="space-y-5">
      {stats.map((s) => (
        <div key={s.def.key}>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="font-display text-sm font-semibold text-ink">
              {s.def.name}
              <span className="ml-2 font-mono text-[0.65rem] font-normal text-dim">
                {fmtPct(s.cpr, 0)} CPR · payoff mo {s.payoffMonth}
              </span>
            </span>
          </div>
          <div className="space-y-1.5">
            {[
              { v: s.exactY1IO, c: AMBER, l: "Y1 IO interest" },
              { v: s.exactY1PO, c: TEAL, l: "Y1 PO principal" },
            ].map((b) => (
              <div key={b.l} className="group flex items-center gap-3">
                <span className="w-24 shrink-0 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-dim">
                  {b.l}
                </span>
                <div className="h-4 flex-1 overflow-hidden rounded-[3px] bg-[#122219]">
                  <div
                    className="h-full rounded-[3px] transition-all duration-500 ease-out"
                    style={{
                      width: `${(b.v / max) * 100}%`,
                      background: `linear-gradient(90deg, ${b.c}55, ${b.c})`,
                    }}
                  />
                </div>
                <span className="w-24 shrink-0 text-right font-mono text-[0.74rem] text-ink">
                  {fmtCompactUSD(b.v)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="font-mono text-[0.65rem] leading-relaxed text-dim">
        Simulated on the same monthly cash-flow engine — not the closed-form
        approximation · IO interest shrinks as prepayment speed rises; PO principal front-loads.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  IO + PO price composition vs pool                                  */
/* ------------------------------------------------------------------ */

export function SplitBar({
  ioPrice,
  poPrice,
  poolPrice,
}: {
  ioPrice: number;
  poPrice: number;
  poolPrice: number;
}) {
  const scale = Math.max(poolPrice, ioPrice + poPrice) * 1.08;
  const w = (v: number) => `${(v / scale) * 100}%`;
  const poolPos = (poolPrice / scale) * 100;
  return (
    <div>
      <div className="mb-2 flex items-center gap-5">
        <LegendChip color={AMBER} label={`IO ${fmtNum(ioPrice)} pts`} />
        <LegendChip color={TEAL} label={`PO ${fmtNum(poPrice)} pts`} />
        <LegendChip color="#e9efe4" label={`Pool ${fmtNum(poolPrice)} pts`} />
      </div>
      <div className="relative h-8 overflow-hidden rounded-[4px] border border-line bg-[#0d1a15]">
        <div className="absolute inset-y-0 left-0 flex w-full">
          <div
            className="h-full transition-all duration-500"
            style={{ width: w(ioPrice), background: "linear-gradient(180deg, #f7d488, #f0b445)" }}
          />
          <div
            className="h-full transition-all duration-500"
            style={{ width: w(poPrice), background: "linear-gradient(180deg, #8fe8cd, #2fa987)" }}
          />
        </div>
        <div
          className="absolute inset-y-[-4px] w-[2px] bg-ink/90 transition-all duration-500"
          style={{ left: `${poolPos}%` }}
        >
          <span className="absolute -top-0.5 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-ink" />
        </div>
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[0.62rem] text-dim">
        <span>0</span>
        <span>strip total {fmtNum(ioPrice + poPrice)} vs pool {fmtNum(poolPrice)}</span>
        <span>{fmtNum(scale, 0)}</span>
      </div>
    </div>
  );
}
