import { useMemo } from "react";
import { MonthRow, fmtPct, fmtUSD0 } from "../lib/model";
import { IconGrid } from "./Icons";

export default function CashFlowTable({ rows }: { rows: MonthRow[] }) {
  const totals = useMemo(() => {
    let io = 0, po = 0, defaulted = 0, recovery = 0, loss = 0;
    for (const r of rows) {
      io += r.io;
      po += r.po;
      defaulted += r.defaulted;
      recovery += r.recovery;
      loss += r.loss;
    }
    return { io, po, total: io + po, defaulted, recovery, loss };
  }, [rows]);

  const payoffMonth = useMemo(() => {
    let last = 0;
    for (const r of rows) if (r.po > 1e-6) last = r.month;
    return last;
  }, [rows]);

  const creditOn = totals.defaulted > 1e-6;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-panel/90">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3.5">
        <IconGrid className="h-4 w-4 text-amber" />
        <h2 className="font-display text-[0.82rem] font-semibold tracking-wide text-ink">
          Cash Flow
        </h2>
        <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-dim">
          Sheet 2 · {rows.length} months
        </span>
        {creditOn && (
          <span className="rounded border border-coral/40 bg-coral/[0.08] px-2 py-0.5 font-mono text-[0.62rem] text-coral">
            credit overlay on
          </span>
        )}
        <span className="ml-auto rounded border border-line px-2 py-0.5 font-mono text-[0.62rem] text-mut">
          Pays off <span className="text-teal2">mo {payoffMonth}</span> · frozen header
        </span>
      </div>

      <div className="thin-scroll max-h-[540px] overflow-auto">
        <table className="wb-table min-w-[1340px]">
          <thead>
            <tr>
              <th>Month</th>
              <th>Beg Balance</th>
              <th>Sched Payment</th>
              <th>Interest</th>
              <th>Sched Principal</th>
              <th>SMM</th>
              <th>Prepayment</th>
              <th className="!text-coral/85">Defaulted</th>
              <th>Recovery</th>
              <th className="!text-coral/85">Credit Loss</th>
              <th>Total Principal</th>
              <th>End Balance</th>
              <th className="!text-amber2/80">IO Cash Flow</th>
              <th className="!text-teal2/80">PO Cash Flow</th>
              <th>Total Pool CF</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month} className={r.month === payoffMonth ? "bg-teal/[0.06]" : undefined}>
                <td>
                  {r.month}
                  {r.month === payoffMonth && (
                    <span className="ml-2 rounded-sm bg-teal/15 px-1 py-px font-mono text-[0.56rem] uppercase tracking-wider text-teal2">
                      payoff
                    </span>
                  )}
                </td>
                <td>{fmtUSD0(r.beg)}</td>
                <td>{r.payment > 0 && r.beg > 0 ? fmtUSD0(r.payment) : "—"}</td>
                <td>{fmtUSD0(r.interest)}</td>
                <td>{fmtUSD0(r.schedPrin)}</td>
                <td>{fmtPct(r.smm, 4)}</td>
                <td>{fmtUSD0(r.prepay)}</td>
                <td className={r.defaulted > 1e-3 ? "text-coral/90" : "text-dim"}>{fmtUSD0(r.defaulted)}</td>
                <td>{r.recovery > 1e-3 ? fmtUSD0(r.recovery) : "—"}</td>
                <td className={r.loss > 1e-3 ? "text-coral/90" : "text-dim"}>{fmtUSD0(r.loss)}</td>
                <td>{fmtUSD0(r.totPrin)}</td>
                <td>{fmtUSD0(r.end)}</td>
                <td className="col-io">{fmtUSD0(r.io)}</td>
                <td className="col-po">{fmtUSD0(r.po)}</td>
                <td>{fmtUSD0(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-1 border-t border-line2 bg-[#12231c] px-5 py-3">
        <span className="font-display text-[0.78rem] font-semibold uppercase tracking-[0.1em] text-ink">
          Total
        </span>
        <span className="font-mono text-[0.72rem] text-mut">
          IO <span className="ml-1.5 font-semibold text-amber2">{fmtUSD0(totals.io)}</span>
        </span>
        <span className="font-mono text-[0.72rem] text-mut">
          PO <span className="ml-1.5 font-semibold text-teal2">{fmtUSD0(totals.po)}</span>
        </span>
        {creditOn && (
          <>
            <span className="font-mono text-[0.72rem] text-mut">
              Defaulted <span className="ml-1.5 font-semibold text-coral">{fmtUSD0(totals.defaulted)}</span>
            </span>
            <span className="font-mono text-[0.72rem] text-mut">
              Recovered <span className="ml-1.5 font-semibold text-teal2">{fmtUSD0(totals.recovery)}</span>
            </span>
            <span className="font-mono text-[0.72rem] text-mut">
              Losses <span className="ml-1.5 font-semibold text-coral">{fmtUSD0(totals.loss)}</span>
            </span>
          </>
        )}
        <span className="font-mono text-[0.72rem] text-mut">
          Pool <span className="ml-1.5 font-semibold text-ink">{fmtUSD0(totals.total)}</span>
        </span>
        <span className="ml-auto font-mono text-[0.62rem] text-dim">
          {creditOn
            ? "PO total = par − credit losses · recovery credited as principal in the default month"
            : "Agency mode · PO total = full par returned over the life of the pool"}
        </span>
      </div>
    </section>
  );
}
