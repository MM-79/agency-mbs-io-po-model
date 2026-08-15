import { Assumptions, SplitModel, fmtCompactUSD, fmtNum, fmtPct } from "../lib/model";
import { useAnimatedNumber } from "../hooks/useAnimated";
import { SplitBar } from "./Charts";
import { IconCheck, IconCoin, IconSplit } from "./Icons";

interface Props {
  a: Assumptions;
  smm: number;
  model: SplitModel;
  discRate: number;
  beta: number;
  onDiscRate: (v: number) => void;
  onBeta: (v: number) => void;
}

function Animated({ value, digits = 2, className = "" }: { value: number; digits?: number; className?: string }) {
  const v = useAnimatedNumber(value);
  return <span className={`tabular-nums ${className}`}>{fmtNum(v, digits)}</span>;
}

function CheckChip({ label, value }: { label: string; value: number }) {
  const ok = Math.abs(value) < 0.005;
  return (
    <div
      className={`flex items-center gap-3 rounded-md border px-4 py-3 transition-colors duration-300 ${
        ok ? "border-teal/40 bg-teal/[0.06]" : "border-amber/40 bg-amber/[0.06]"
      }`}
    >
      <IconCheck className={`h-4 w-4 shrink-0 ${ok ? "text-teal" : "text-amber"}`} />
      <div>
        <div className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-mut">{label}</div>
        <div className={`font-mono text-[0.82rem] font-semibold ${ok ? "text-teal2" : "text-amber2"}`}>
          {fmtNum(value, 4)} {ok ? "· reconciles" : "· residual"}
        </div>
      </div>
    </div>
  );
}

export default function SplitTable({ a, smm, model, discRate, beta, onDiscRate, onBeta }: Props) {
  const rows = [
    {
      name: "Mortgage Pool",
      accent: "text-ink",
      chip: "bg-ink/80",
      price: model.poolPrice,
      oad: model.poolOAD,
      dv: model.poolDV01,
    },
    {
      name: "IO",
      accent: "text-amber2",
      chip: "bg-amber",
      price: model.ioPrice,
      oad: model.ioOAD,
      dv: model.ioDV01,
    },
    {
      name: "PO",
      accent: "text-teal2",
      chip: "bg-teal",
      price: model.poPrice,
      oad: model.poOAD,
      dv: model.poDV01,
    },
  ];

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-panel/90">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3.5">
        <IconSplit className="h-4 w-4 text-amber" />
        <h2 className="font-display text-[0.82rem] font-semibold tracking-wide text-ink">
          IO / PO Split
        </h2>
        <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">
          Sheet 4 · live-priced off the cash-flow engine
        </span>
      </div>

      {/* Valuation controls ------------------------------------------------ */}
      <div className="grid gap-4 border-b border-line2 bg-panel2/50 px-5 py-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
        <div>
          <div className="mb-1 flex items-baseline justify-between">
            <label className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-mut">
              Discount rate (annual)
            </label>
            <span className="font-mono text-[0.78rem] font-semibold text-amber2">
              {fmtPct(discRate, 2)}
            </span>
          </div>
          <input
            type="range"
            min={0.01}
            max={0.12}
            step={0.0005}
            value={discRate}
            onChange={(e) => onDiscRate(parseFloat(e.target.value))}
            className="w-full"
          />
          <p className="mt-1 font-mono text-[0.6rem] text-dim">
            strip PV = Σ CFₜ / (1 + r/12)ᵗ per $100 notional
          </p>
        </div>

        <div>
          <div className="mb-1 flex items-baseline justify-between">
            <label className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-mut">
              Prepayment sensitivity β
            </label>
            <span className="font-mono text-[0.78rem] font-semibold text-teal2">
              {Math.round(beta * 100)}% / 100 bp
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={beta}
            onChange={(e) => onBeta(parseFloat(e.target.value))}
            className="w-full"
          />
          <p className="mt-1 font-mono text-[0.6rem] text-dim">
            ±50 bp yield shock scales SMM by (1 ∓ β/2) when measuring duration
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-md border border-line bg-panel px-4 py-3 sm:col-span-2 lg:col-span-1">
          <IconCoin className="h-5 w-5 text-amber" />
          <div>
            <div className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">
              Strip values · {fmtCompactUSD(a.balance)} notional
            </div>
            <div className="font-mono text-[0.72rem] text-mut">
              <span className="text-amber2">IO {fmtCompactUSD(model.pvInterest)}</span>
              <span className="mx-1.5 text-dim">+</span>
              <span className="text-teal2">PO {fmtCompactUSD(model.pvPrincipal)}</span>
              <span className="mx-1.5 text-dim">=</span>
              <span className="text-ink">{fmtCompactUSD(model.pvInterest + model.pvPrincipal)}</span>
            </div>
            {model.pvLoss > 0.5 && (
              <div className="mt-0.5 font-mono text-[0.66rem] text-mut">
                credit losses (PV){" "}
                <span className="font-semibold text-coral">−{fmtCompactUSD(model.pvLoss)}</span>
                <span className="ml-1 text-dim">
                  · {((model.pvLoss / Math.max(a.balance, 1)) * 100).toFixed(2)} pts of par
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Priced table ------------------------------------------------------ */}
      <div className="grid gap-6 p-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="thin-scroll overflow-x-auto">
          <table className="wb-table min-w-[520px]">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Price / 100 Par</th>
                <th>Eff. Duration (OAD)</th>
                <th>DV01</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td className={`!text-left font-display !text-[0.78rem] font-semibold ${r.accent}`}>
                    <span className={`mr-2 inline-block h-2 w-2 rounded-[2px] align-middle ${r.chip}`} />
                    {r.name}
                  </td>
                  <td>
                    <Animated value={r.price} digits={2} className="!text-[0.82rem] font-medium text-ink" />
                  </td>
                  <td>
                    <Animated
                      value={r.oad}
                      digits={2}
                      className={`!text-[0.82rem] font-medium ${r.oad < 0 ? "text-coral" : "text-ink"}`}
                    />
                  </td>
                  <td>
                    <Animated
                      value={r.dv}
                      digits={4}
                      className={`!text-[0.78rem] ${r.dv < 0 ? "text-coral" : "text-mut"}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <CheckChip label="Price check · IO + PO − Pool" value={model.priceCheck} />
            <CheckChip label="DV01 check · IO + PO − Pool" value={model.dv01Check} />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5">
          <SplitBar ioPrice={model.ioPrice} poPrice={model.poPrice} poolPrice={model.poolPrice} />
          <div className="rounded-md border border-line/70 bg-panel2/60 px-4 py-3">
            <div className="mb-1.5 font-mono text-[0.58rem] uppercase tracking-[0.16em] text-dim">
              Desk intuition
            </div>
            <p className="text-[0.72rem] leading-relaxed text-mut">
              Prices recompute from the simulated {fmtPct(smm, 4)}-SMM waterfall the moment any
              assumption moves. Raise β and watch the IO's effective duration{" "}
              {model.ioOAD < 0 ? (
                <span className="font-mono text-coral">hold negative ({fmtNum(model.ioOAD, 2)})</span>
              ) : (
                <span className="font-mono text-amber2">compress toward zero</span>
              )}{" "}
              — faster prepayments kill its interest stream — while the PO keeps the pool's
              plain-vanilla <span className="font-mono text-ink">{fmtNum(model.poolOAD, 2)}</span>-year
              pull-to-par profile. DV01 still obeys <span className="font-mono text-ink">Price/100 × OAD</span>.
            </p>
            <p className="mt-2 border-t border-line/60 pt-2 text-[0.72rem] leading-relaxed text-mut">
              With credit on, the principal leg carries{" "}
              <span className="font-mono text-teal2">recoveries (1 − LGD)</span> and the pool writes off{" "}
              <span className="font-mono text-coral">LGD × defaulted</span> — so strips no longer sum to a
              par-returning agency pool, and both prices reprice with PD and severity.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-line2 bg-[#12231c] px-5 py-2.5 font-mono text-[0.62rem] leading-relaxed text-dim">
        Price = PV of strip cash flows at the discount rate (principal leg includes recoveries, net of
        written-off losses) · OAD = (P(y−50bp, SMM×(1+β/2)) − P(y+50bp, SMM×(1−β/2))) / (2·P₀·0.005) ·
        at discount rate = coupon the pool prices at par with PD = 0, and below par by PV(losses) once credit is on.
      </div>
    </section>
  );
}
