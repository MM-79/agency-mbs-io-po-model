import { useMemo, useState, type ReactNode } from "react";
import AssumptionsPanel from "./components/AssumptionsPanel";
import CashFlowTable from "./components/CashFlowTable";
import ScenarioTable from "./components/ScenarioTable";
import SplitTable from "./components/SplitTable";
import Ticker, { TickerItem } from "./components/Ticker";
import { BalanceChart, SplitBar, StackedFlowChart, ScenarioBars } from "./components/Charts";
import {
  IconCoin,
  IconClock,
  IconDownload,
  IconGauge,
  IconGrid,
  IconMark,
  IconPulse,
  IconSplit,
} from "./components/Icons";
import { useAnimatedNumber } from "./hooks/useAnimated";
import { downloadWorkbook } from "./lib/csv";
import {
  Assumptions,
  SCENARIOS,
  computeSplitModel,
  derive,
  fmtNum,
  fmtPct,
  fmtUSD0,
  scenarioStats,
  simulate,
  summarize,
} from "./lib/model";

type TabKey = "overview" | "cashflow" | "scenarios" | "split";

const TABS: { key: TabKey; label: string; icon: (p: { className?: string }) => ReactNode; sheet: string }[] = [
  { key: "overview", label: "Overview", icon: (p) => <IconPulse {...p} />, sheet: "dash" },
  { key: "cashflow", label: "Cash Flow", icon: (p) => <IconGrid {...p} />, sheet: "sheet 2" },
  { key: "scenarios", label: "Scenarios", icon: (p) => <IconGauge {...p} />, sheet: "sheet 3" },
  { key: "split", label: "IO / PO Split", icon: (p) => <IconSplit {...p} />, sheet: "sheet 4" },
];

function Stat({
  label,
  value,
  display,
  accent,
  sub,
}: {
  label: string;
  value: number;
  display: (v: number) => string;
  accent?: "amber" | "teal";
  sub?: string;
}) {
  const v = useAnimatedNumber(value);
  return (
    <div
      className={`rounded-md border border-line bg-panel/90 px-4 py-3 transition-transform duration-200 hover:-translate-y-0.5 hover:border-line2 ${
        accent === "amber" ? "border-l-2 border-l-amber/70" : accent === "teal" ? "border-l-2 border-l-teal/70" : "border-l-2 border-l-line2"
      }`}
    >
      <div className="font-mono text-[0.58rem] uppercase tracking-[0.15em] text-dim">{label}</div>
      <div className="mt-1 font-display text-xl font-bold tabular-nums leading-none text-ink">
        {display(v)}
      </div>
      {sub && <div className="mt-1 font-mono text-[0.6rem] text-mut">{sub}</div>}
    </div>
  );
}

function StripCell({
  name,
  price,
  oad,
  dv,
  accent,
  edge,
}: {
  name: string;
  price: number;
  oad: number;
  dv: number;
  accent: string;
  edge: string;
}) {
  const px = useAnimatedNumber(price);
  const o = useAnimatedNumber(oad);
  const dvv = useAnimatedNumber(dv);
  return (
    <div className={`rounded-md border border-line border-l-2 bg-panel/90 px-3.5 py-3 ${edge}`}>
      <div className={`font-display text-[0.72rem] font-semibold ${accent}`}>{name}</div>
      <div className="mt-1.5 font-display text-lg font-bold tabular-nums leading-none text-ink">
        {fmtNum(px, 2)}
        <span className="ml-1 font-mono text-[0.55rem] font-normal text-dim">/100</span>
      </div>
      <div className="mt-2 space-y-0.5 font-mono text-[0.62rem] text-mut">
        <div className="flex justify-between">
          <span className="text-dim">OAD</span>
          <span className={o < 0 ? "text-coral" : "text-ink"}>{fmtNum(o, 2)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-dim">DV01</span>
          <span className={dvv < 0 ? "text-coral" : "text-ink"}>{fmtNum(dvv, 3)}</span>
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  tag,
  children,
  className,
}: {
  title: string;
  tag?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-line bg-panel/90 ${className ?? ""}`}>
      <div className="flex items-baseline gap-3 border-b border-line px-5 py-3.5">
        <h2 className="font-display text-[0.82rem] font-semibold tracking-wide text-ink">{title}</h2>
        {tag && (
          <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">{tag}</span>
        )}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export default function App() {
  const [a, setA] = useState<Assumptions>({
    balance: 100_000_000,
    coupon: 0.06,
    termMonths: 360,
    cpr: 0.1,
  });
  const [discRate, setDiscRate] = useState(0.06);
  const [beta, setBeta] = useState(0.3);
  const [tab, setTab] = useState<TabKey>("overview");

  const d = useMemo(() => derive(a), [a]);
  const rows = useMemo(() => simulate(a), [a]);
  const totals = useMemo(() => summarize(rows, a.balance), [rows, a.balance]);
  const scenStats = useMemo(() => SCENARIOS.map((s) => scenarioStats(a, s)), [a]);
  const activeKey = SCENARIOS.find((s) => Math.abs(s.cpr - a.cpr) < 1e-9)?.key ?? null;
  const splitModel = useMemo(
    () => computeSplitModel(a, d.smm, discRate, beta),
    [a, d.smm, discRate, beta]
  );

  const tickerItems: TickerItem[] = useMemo(
    () => [
      { label: "CPR", value: fmtPct(a.cpr, 2), tone: "amber" },
      { label: "SMM", value: fmtPct(d.smm, 4), tone: "amber" },
      { label: "WAC", value: fmtPct(a.coupon, 3), tone: "plain" },
      { label: "Mo payment", value: fmtUSD0(d.payment), tone: "teal" },
      { label: "Payoff", value: `mo ${totals.payoffMonth}`, tone: "teal" },
      { label: "Y1 IO", value: fmtUSD0(scenStats.find((s) => s.def.key === (activeKey ?? "base"))?.exactY1IO ?? 0), tone: "amber" },
      { label: "Y1 PO", value: fmtUSD0(scenStats.find((s) => s.def.key === (activeKey ?? "base"))?.exactY1PO ?? 0), tone: "teal" },
      { label: "Pool factor Y12", value: fmtNum(totals.poolFactorY12, 4), tone: "plain" },
      { label: "Life IO", value: fmtUSD0(totals.io), tone: "amber" },
      { label: "Life PO", value: fmtUSD0(totals.po), tone: "teal" },
      { label: "Pool px", value: fmtNum(splitModel.poolPrice, 2), tone: "plain" },
      { label: "IO px", value: fmtNum(splitModel.ioPrice, 2), tone: "amber" },
      { label: "PO px", value: fmtNum(splitModel.poPrice, 2), tone: "teal" },
      { label: "IO eff dur", value: fmtNum(splitModel.ioOAD, 2), tone: "coral" },
    ],
    [a, d, totals, scenStats, activeKey, splitModel]
  );

  const patchA = (patch: Partial<Assumptions>) => setA((prev) => ({ ...prev, ...patch }));

  return (
    <div className="min-h-screen pb-16">
      {/* ------------------------------------------------ masthead */}
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-3 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-3.5">
            <span className="grid h-11 w-11 place-items-center rounded-lg border border-line2 bg-panel text-amber">
              <IconMark className="h-7 w-7" />
            </span>
            <div>
              <h1 className="font-display text-[1.35rem] font-bold leading-tight tracking-tight text-ink">
                Toy Prepayment Model
                <span className="ml-2.5 align-middle rounded border border-amber/40 bg-amber/10 px-1.5 py-0.5 font-mono text-[0.55rem] font-medium uppercase tracking-[0.18em] text-amber2">
                  Toy model
                </span>
              </h1>
              <p className="font-mono text-[0.66rem] uppercase tracking-[0.2em] text-dim">
                Agency MBS · IO / PO strip example · 30-yr pool
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-4">
            <div className="hidden items-center gap-2 md:flex">
              <span className="live-dot" />
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-mut">
                live recalc · 360 periods
              </span>
            </div>
            <button
              onClick={() => downloadWorkbook(a, d, rows, scenStats, splitModel, discRate, beta)}
              className="group flex items-center gap-2 rounded-md border border-line2 bg-raise px-4 py-2 font-mono text-[0.7rem] font-medium uppercase tracking-[0.1em] text-ink transition-all duration-150 hover:border-amber/60 hover:bg-amber hover:text-[#241a05] hover:shadow-[0_4px_18px_rgba(240,180,69,0.3)] active:translate-y-px"
            >
              <IconDownload className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5" />
              Export workbook CSV
            </button>
          </div>
        </div>
        <Ticker items={tickerItems} />
      </header>

      {/* ------------------------------------------------ body */}
      <main className="mx-auto mt-6 grid max-w-[1440px] gap-6 px-5 lg:grid-cols-[330px_1fr] lg:px-8">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <AssumptionsPanel
            a={a}
            d={d}
            activeKey={activeKey}
            onChange={patchA}
            onScenario={(cpr) => patchA({ cpr })}
          />
        </div>

        <div className="min-w-0">
          {/* sheet tabs */}
          <div className="flex flex-wrap items-end gap-1 border-b border-line2 pl-1" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`sheet-tab flex items-center gap-2 ${tab === t.key ? "active" : ""}`}
              >
                {t.icon({ className: "h-3.5 w-3.5" })}
                {t.label}
              </button>
            ))}
            <span className="mb-1.5 ml-auto hidden font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim sm:block">
              workbook · 4 sheets
            </span>
          </div>

          {/* tab content */}
          <div key={tab} className="animate-rise mt-5 space-y-5">
            {tab === "overview" && (
              <>
                <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                  <Stat label="Monthly payment" value={d.payment} display={fmtUSD0} accent="teal" sub={`factor ${fmtNum(d.factor, 6)}`} />
                  <Stat label="SMM applied" value={d.smm * 100} display={(v) => `${v.toFixed(4)}%`} accent="amber" sub={`CPR ${fmtPct(a.cpr, 2)}`} />
                  <Stat label="Payoff month" value={totals.payoffMonth} display={(v) => `mo ${Math.round(v)}`} sub={`of ${a.termMonths} scheduled`} />
                  <Stat label="Life IO interest" value={totals.io} display={fmtUSD0} accent="amber" sub="sum of monthly interest" />
                  <Stat label="Life PO principal" value={totals.po} display={fmtUSD0} accent="teal" sub="par returned in full" />
                  <Stat label="Pool factor Y12" value={totals.poolFactorY12} display={(v) => fmtNum(v, 4)} sub="end bal ÷ original" />
                </div>

                <div className="grid gap-5 xl:grid-cols-2">
                  <Panel
                    title="Monthly pool cash flow"
                    tag={`current speed · ${activeKey ? SCENARIOS.find((s) => s.key === activeKey)?.name : "custom"} ${fmtPct(a.cpr, 1)}`}
                  >
                    <StackedFlowChart rows={rows} />
                  </Panel>
                  <Panel title="Balance amortization by scenario" tag="slow · base · fast">
                    <BalanceChart stats={scenStats} activeKey={activeKey} balance={a.balance} />
                  </Panel>
                </div>

                <Panel title="Year-1 flows across speeds" tag="exact 12-month simulation">
                  <ScenarioBars stats={scenStats} />
                </Panel>

                <Panel
                  title="Strip valuation"
                  tag={`priced off cash flows · discount ${fmtPct(discRate, 2)} · β ${Math.round(beta * 100)}%`}
                >
                  <div className="grid items-center gap-5 lg:grid-cols-[auto_1fr]">
                    <div className="grid grid-cols-3 gap-3">
                      <StripCell
                        name="Mortgage Pool"
                        price={splitModel.poolPrice}
                        oad={splitModel.poolOAD}
                        dv={splitModel.poolDV01}
                        accent="text-ink"
                        edge="border-l-line2"
                      />
                      <StripCell
                        name="IO"
                        price={splitModel.ioPrice}
                        oad={splitModel.ioOAD}
                        dv={splitModel.ioDV01}
                        accent="text-amber2"
                        edge="border-l-amber/70"
                      />
                      <StripCell
                        name="PO"
                        price={splitModel.poPrice}
                        oad={splitModel.poOAD}
                        dv={splitModel.poDV01}
                        accent="text-teal2"
                        edge="border-l-teal/70"
                      />
                    </div>
                    <div className="flex min-w-0 flex-col gap-4">
                      <SplitBar
                        ioPrice={splitModel.ioPrice}
                        poPrice={splitModel.poPrice}
                        poolPrice={splitModel.poolPrice}
                      />
                      <button
                        onClick={() => setTab("split")}
                        className="group inline-flex w-fit items-center gap-2 rounded-md border border-line2 bg-raise px-3.5 py-1.5 font-mono text-[0.64rem] font-medium uppercase tracking-[0.12em] text-mut transition-all duration-150 hover:border-amber/60 hover:text-amber2"
                      >
                        Open sheet 4 · full IO/PO split
                        <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                      </button>
                    </div>
                  </div>
                </Panel>

                <section className="rounded-lg border border-line bg-panel/90">
                  <div className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
                    {[
                      {
                        k: "SMM conversion",
                        f: "SMM = 1 − (1 − CPR)^(1/12)",
                        n: "Annual prepayment speed stepped down to a monthly hazard rate.",
                      },
                      {
                        k: "Monthly waterfall",
                        f: "Prepay = SMM × (Beg − Sched Prin)",
                        n: "Interest first, then scheduled principal, then prepayment on what remains.",
                      },
                      {
                        k: "Strip rules",
                        f: "IO ← interest · PO ← all principal",
                        n: "The IO strip keeps the coupon stream; the PO strip keeps every dollar of principal.",
                      },
                    ].map((b) => (
                      <div key={b.k} className="px-5 py-4">
                        <div className="font-mono text-[0.58rem] uppercase tracking-[0.16em] text-dim">{b.k}</div>
                        <div className="mt-1.5 font-mono text-[0.82rem] font-medium text-amber2">{b.f}</div>
                        <p className="mt-1.5 text-[0.7rem] leading-relaxed text-mut">{b.n}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {tab === "cashflow" && <CashFlowTable rows={rows} />}

            {tab === "scenarios" && (
              <>
                <ScenarioTable stats={scenStats} activeKey={activeKey} onSelect={(cpr) => patchA({ cpr })} />
                <Panel title="Year-1 flows across speeds" tag="exact 12-month simulation">
                  <ScenarioBars stats={scenStats} />
                </Panel>
              </>
            )}

            {tab === "split" && (
              <SplitTable
                a={a}
                smm={d.smm}
                model={splitModel}
                discRate={discRate}
                beta={beta}
                onDiscRate={setDiscRate}
                onBeta={setBeta}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="mx-auto mt-12 flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-5 pt-5 lg:px-8">
        <IconCoin className="h-4 w-4 text-dim" />
        <span className="font-mono text-[0.62rem] text-dim">
          Toy model only — no OAS discounting, credit risk, or policy shocks.
        </span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[0.62rem] text-dim">
          <IconClock className="h-3.5 w-3.5" />
          CPR = 1 − (1 − SMM)¹² · rebuilt from the VBA workbook
        </span>
      </footer>
    </div>
  );
}
