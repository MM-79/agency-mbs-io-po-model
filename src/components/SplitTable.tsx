import { SplitInputs, dv01, fmtNum } from "../lib/model";
import { SplitBar } from "./Charts";
import { IconCheck, IconSplit, IconWarn } from "./Icons";

interface Props {
  split: SplitInputs;
  onChange: (patch: Partial<SplitInputs>) => void;
}

function CheckChip({ label, value }: { label: string; value: number }) {
  const ok = Math.abs(value) < 0.001;
  return (
    <div
      className={`flex items-center gap-3 rounded-md border px-4 py-3 transition-colors duration-300 ${
        ok ? "border-teal/40 bg-teal/[0.06]" : "border-amber/40 bg-amber/[0.06]"
      }`}
    >
      {ok ? (
        <IconCheck className="h-4 w-4 shrink-0 text-teal" />
      ) : (
        <IconWarn className="h-4 w-4 shrink-0 text-amber" />
      )}
      <div>
        <div className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-mut">{label}</div>
        <div className={`font-mono text-[0.82rem] font-semibold ${ok ? "text-teal2" : "text-amber2"}`}>
          {fmtNum(value, 4)} {ok ? "· reconciles" : "· residual"}
        </div>
      </div>
    </div>
  );
}

function NumCell({
  value,
  onValue,
  step = 0.01,
}: {
  value: number;
  onValue: (v: number) => void;
  step?: number;
}) {
  return (
    <input
      type="number"
      className="field-input !w-28 !px-2 !py-1.5 !text-[0.76rem]"
      value={value}
      step={step}
      onChange={(e) => {
        const v = parseFloat(e.target.value);
        if (!Number.isNaN(v)) onValue(v);
      }}
    />
  );
}

export default function SplitTable({ split, onChange }: Props) {
  const dvPool = dv01(split.poolPrice, split.poolOAD);
  const dvIO = dv01(split.ioPrice, split.ioOAD);
  const dvPO = dv01(split.poPrice, split.poOAD);
  const priceCheck = split.ioPrice + split.poPrice - split.poolPrice;
  const dvCheck = dvIO + dvPO - dvPool;

  const rows = [
    { name: "Mortgage Pool", price: split.poolPrice, oad: split.poolOAD, dv: dvPool, onP: (v: number) => onChange({ poolPrice: v }), onO: (v: number) => onChange({ poolOAD: v }), accent: "text-ink" },
    { name: "IO", price: split.ioPrice, oad: split.ioOAD, dv: dvIO, onP: (v: number) => onChange({ ioPrice: v }), onO: (v: number) => onChange({ ioOAD: v }), accent: "text-amber2" },
    { name: "PO", price: split.poPrice, oad: split.poOAD, dv: dvPO, onP: (v: number) => onChange({ poPrice: v }), onO: (v: number) => onChange({ poOAD: v }), accent: "text-teal2" },
  ];

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-panel/90">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3.5">
        <IconSplit className="h-4 w-4 text-amber" />
        <h2 className="font-display text-[0.82rem] font-semibold tracking-wide text-ink">
          IO / PO Split
        </h2>
        <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">
          Sheet 4 · DV01 = Price / 100 × OAD · cells editable
        </span>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="thin-scroll overflow-x-auto">
          <table className="wb-table min-w-[520px]">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Price / 100 Par</th>
                <th>OAD (yrs)</th>
                <th>DV01</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td className={`!text-left font-display !text-[0.78rem] font-semibold ${r.accent}`}>
                    {r.name}
                  </td>
                  <td><NumCell value={r.price} onValue={r.onP} /></td>
                  <td><NumCell value={r.oad} onValue={r.onO} /></td>
                  <td className="!text-[0.78rem] font-medium text-ink">{fmtNum(r.dv, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <CheckChip label="Price check · IO + PO − Pool" value={priceCheck} />
            <CheckChip label="DV01 check · IO + PO − Pool" value={dvCheck} />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5">
          <SplitBar ioPrice={split.ioPrice} poPrice={split.poPrice} poolPrice={split.poolPrice} />
          <div className="rounded-md border border-line/70 bg-panel2/60 px-4 py-3">
            <div className="mb-1.5 font-mono text-[0.58rem] uppercase tracking-[0.16em] text-dim">
              Desk intuition
            </div>
            <p className="text-[0.72rem] leading-relaxed text-mut">
              The strip must reassemble the pool: <span className="font-mono text-amber2">IO + PO = Pool</span> on
              price. Risk does the same — the IO's <span className="font-mono text-coral">negative OAD</span>{" "}
              (faster prepayments kill its interest stream) offsets the PO's long principal duration,
              leaving the pool's plain-vanilla {fmtNum(dvPool, 2)} DV01.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
