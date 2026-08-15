import { ScenarioStats, fmtPct, fmtUSD0 } from "../lib/model";
import { IconGauge } from "./Icons";

interface Props {
  stats: ScenarioStats[];
  activeKey: string | null;
  onSelect: (cpr: number) => void;
}

export default function ScenarioTable({ stats, activeKey, onSelect }: Props) {
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-panel/90">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3.5">
        <IconGauge className="h-4 w-4 text-amber" />
        <h2 className="font-display text-[0.82rem] font-semibold tracking-wide text-ink">
          Scenario Summary
        </h2>
        <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">
          Sheet 3 · click a row to load it into the model
        </span>
      </div>

      <div className="thin-scroll overflow-x-auto">
        <table className="wb-table min-w-[980px]">
          <thead>
            <tr>
              <th>Scenario</th>
              <th>CPR</th>
              <th>SMM</th>
              <th>Approx Y1 IO Interest</th>
              <th>Approx Y1 PO Principal</th>
              <th>Exact Y1 IO</th>
              <th>Exact Y1 PO</th>
              <th className="!text-left">Economic Effect</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => {
              const active = activeKey === s.def.key;
              return (
                <tr
                  key={s.def.key}
                  onClick={() => onSelect(s.cpr)}
                  className={`cursor-pointer ${active ? "bg-amber/[0.07]" : "hover:bg-raise/50"}`}
                >
                  <td>
                    <span className={`font-display text-[0.8rem] font-semibold ${active ? "text-amber2" : "text-ink"}`}>
                      {s.def.name}
                    </span>
                    {active && (
                      <span className="ml-2 rounded-sm bg-amber/15 px-1 py-px font-mono text-[0.56rem] uppercase tracking-wider text-amber2">
                        loaded
                      </span>
                    )}
                  </td>
                  <td>{fmtPct(s.cpr, 4)}</td>
                  <td>{fmtPct(s.smm, 4)}</td>
                  <td className="col-io">{fmtUSD0(s.approxY1IO)}</td>
                  <td className="col-po">{fmtUSD0(s.approxY1PO)}</td>
                  <td className="col-io">{fmtUSD0(s.exactY1IO)}</td>
                  <td className="col-po">{fmtUSD0(s.exactY1PO)}</td>
                  <td className="!whitespace-normal !text-left !font-body !text-[0.7rem] !leading-snug !text-mut">
                    {s.def.effect}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-line2 bg-[#12231c] px-5 py-2.5 font-mono text-[0.62rem] leading-relaxed text-dim">
        Approx columns reproduce the workbook formulas: IO ≈ B·r·(1−(1−SMM)¹²)/SMM and
        PO ≈ B·(1−(1−SMM)¹²) + Y1 scheduled principal · Exact columns run the full 12-month simulation.
        The PD × LGD credit overlay applies to all three speeds.
      </div>
    </section>
  );
}
