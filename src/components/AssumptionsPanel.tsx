import { Assumptions, Derived, SCENARIOS, clamp, fmtNum, fmtPct, fmtUSD0 } from "../lib/model";
import { IconSliders } from "./Icons";

interface Props {
  a: Assumptions;
  d: Derived;
  activeKey: string | null;
  onChange: (patch: Partial<Assumptions>) => void;
  onScenario: (cpr: number) => void;
}

function Readout({ label, value, accent }: { label: string; value: string; accent?: "amber" | "teal" | "coral" }) {
  const color =
    accent === "amber"
      ? "text-amber2"
      : accent === "teal"
        ? "text-teal2"
        : accent === "coral"
          ? "text-coral"
          : "text-ink";
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
      <span className="text-[0.72rem] text-mut">{label}</span>
      <span className={`font-mono text-[0.78rem] font-medium ${color}`}>{value}</span>
    </div>
  );
}

function SliderField({
  label,
  value,
  display,
  min,
  max,
  step,
  teal,
  coral,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  teal?: boolean;
  coral?: boolean;
  onChange: (v: number) => void;
}) {
  const accent = coral ? "text-coral" : teal ? "text-teal2" : "text-amber2";
  const cls = coral ? "range-coral" : teal ? "range-teal" : "";
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <label className="text-[0.72rem] text-mut">{label}</label>
        <span className={`font-mono text-[0.78rem] font-semibold ${accent}`}>{display}</span>
      </div>
      <input
        type="range"
        className={cls}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={label}
      />
    </div>
  );
}

export default function AssumptionsPanel({ a, d, activeKey, onChange, onScenario }: Props) {
  return (
    <aside className="rounded-lg border border-line bg-panel/90 shadow-[0_18px_50px_-30px_rgba(0,0,0,0.9)]">
      <div className="flex items-center gap-2.5 border-b border-line px-5 py-3.5">
        <IconSliders className="h-4 w-4 text-amber" />
        <h2 className="font-display text-[0.82rem] font-semibold tracking-wide text-ink">
          Assumptions
        </h2>
        <span className="ml-auto font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">
          Sheet 1
        </span>
      </div>

      <div className="space-y-5 px-5 py-5">
        {/* scenario switch */}
        <div>
          <div className="mb-2 text-[0.72rem] text-mut">Prepayment scenario</div>
          <div className="grid grid-cols-3 gap-1 rounded-md border border-line bg-[#0d1a15] p-1">
            {SCENARIOS.map((s) => {
              const active = activeKey === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => onScenario(s.cpr)}
                  className={`rounded-[5px] px-2 py-1.5 font-mono text-[0.68rem] font-medium transition-all duration-150 ${
                    active
                      ? "bg-amber text-[#241a05] shadow-[0_2px_10px_rgba(240,180,69,0.35)]"
                      : "text-mut hover:bg-raise hover:text-ink"
                  }`}
                >
                  {s.name}
                  <span className={`ml-1 text-[0.58rem] ${active ? "text-[#5c450f]" : "text-dim"}`}>
                    {Math.round(s.cpr * 100)}%
                  </span>
                </button>
              );
            })}
          </div>
          {activeKey === null && (
            <div className="mt-1.5 font-mono text-[0.62rem] text-amber2/80">
              Custom speed — {fmtPct(a.cpr, 2)} CPR
            </div>
          )}
        </div>

        <SliderField
          label="CPR — annual prepayment speed"
          value={a.cpr * 100}
          display={fmtPct(a.cpr, 2)}
          min={0}
          max={60}
          step={0.25}
          onChange={(v) => onChange({ cpr: clamp(v / 100, 0, 0.95) })}
        />

        <div>
          <div className="mb-1 flex items-baseline justify-between">
            <label className="text-[0.72rem] text-mut" htmlFor="pool-balance">Pool balance</label>
          </div>
          <input
            id="pool-balance"
            type="number"
            className="field-input"
            min={1_000_000}
            max={10_000_000_000}
            step={1_000_000}
            value={a.balance}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) onChange({ balance: clamp(v, 1_000_000, 10_000_000_000) });
            }}
          />
          <div className="mt-1.5 flex gap-1.5">
            {[50, 100, 250].map((m) => (
              <button
                key={m}
                onClick={() => onChange({ balance: m * 1_000_000 })}
                className={`rounded border px-2 py-0.5 font-mono text-[0.62rem] transition-colors ${
                  a.balance === m * 1_000_000
                    ? "border-amber/60 text-amber2"
                    : "border-line text-dim hover:border-line2 hover:text-mut"
                }`}
              >
                ${m}M
              </button>
            ))}
          </div>
        </div>

        <SliderField
          label="Annual coupon (WAC)"
          value={a.coupon * 100}
          display={fmtPct(a.coupon, 3)}
          min={0.5}
          max={12}
          step={0.125}
          teal
          onChange={(v) => onChange({ coupon: clamp(v / 100, 0.001, 0.2) })}
        />

        <SliderField
          label="Term (months)"
          value={a.termMonths}
          display={`${a.termMonths} mo · ${Math.round(a.termMonths / 12)} yr`}
          min={60}
          max={480}
          step={12}
          onChange={(v) => onChange({ termMonths: Math.round(clamp(v, 60, 480)) })}
        />

        {/* credit overlay — non-agency */}
        <div className="rounded-md border border-coral/30 bg-coral/[0.045] px-3.5 py-3">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[0.58rem] font-medium uppercase tracking-[0.16em] text-coral">
              Credit overlay · non-agency
            </span>
            {a.annualPD === 0 && (
              <span className="font-mono text-[0.55rem] uppercase tracking-wider text-dim">
                off — agency mode
              </span>
            )}
          </div>
          <div className="space-y-3">
            <SliderField
              label="Annual default probability"
              value={a.annualPD * 100}
              display={fmtPct(a.annualPD, 2)}
              min={0}
              max={10}
              step={0.05}
              coral
              onChange={(v) => onChange({ annualPD: clamp(v / 100, 0, 0.5) })}
            />
            <SliderField
              label="Severity · loss given default"
              value={a.lgd * 100}
              display={fmtPct(a.lgd, 0)}
              min={0}
              max={80}
              step={1}
              coral
              onChange={(v) => onChange({ lgd: clamp(v / 100, 0, 0.95) })}
            />
          </div>
        </div>

        {/* computed cells */}
        <div className="rounded-md border border-line bg-[#0d1a15] px-4 py-2.5">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-mono text-[0.58rem] uppercase tracking-[0.16em] text-dim">
              Computed
            </span>
            <span className="live-dot" />
          </div>
          <Readout label="Monthly rate" value={fmtPct(d.monthlyRate, 4)} />
          <Readout label="Payment factor" value={fmtNum(d.factor, 6)} />
          <Readout label="Monthly payment" value={fmtUSD0(d.payment)} accent="teal" />
          <Readout label={`SMM @ ${fmtPct(a.cpr, 1)} CPR`} value={fmtPct(d.smm, 4)} accent="amber" />
          <Readout label="Monthly default hazard (MDR)" value={fmtPct(d.mdr, 4)} accent="coral" />
          <Readout label="Expected annual loss · PD × LGD" value={fmtPct(d.expectedLossRate, 2)} accent="coral" />
          <Readout label="Y1 sched. principal, no prepay" value={fmtUSD0(d.y1SchedNoPrepay)} />
        </div>

        <div className="rounded-md border border-line/70 bg-panel2/60 px-4 py-3">
          <div className="mb-1.5 font-mono text-[0.58rem] uppercase tracking-[0.16em] text-dim">
            Notes
          </div>
          <ul className="space-y-1 text-[0.68rem] leading-relaxed text-mut">
            <li>Toy model only. CPR = 1 − (1 − SMM)¹²; default hazard MDR = 1 − (1 − PD)^(1/12).</li>
            <li>Defaults hit the opening balance: LGD × defaulted is written off, (1 − LGD) returns as principal the same month.</li>
            <li>IO receives interest only; PO receives principal including recoveries. PD = 0 recovers the agency model exactly.</li>
            <li>Still no OAS discounting or policy shocks.</li>
          </ul>
        </div>
      </div>
    </aside>
  );
}
