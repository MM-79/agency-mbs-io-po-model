import {
  Assumptions,
  Derived,
  MonthRow,
  ScenarioStats,
  SplitModel,
  dv01,
} from "./model";

const money = (v: number) => v.toFixed(0);
const num = (v: number, d = 4) => v.toFixed(d);

/** Builds one CSV document containing all four workbook sheets, VBA-style. */
export function buildWorkbookCSV(
  a: Assumptions,
  d: Derived,
  rows: MonthRow[],
  stats: ScenarioStats[],
  split: SplitModel,
  discRate: number,
  beta: number
): string {
  const L: string[] = [];

  // --- Sheet 1: Assumptions ------------------------------------------------
  L.push("# Assumptions");
  L.push("Pool balance," + money(a.balance));
  L.push("Annual coupon," + num(a.coupon));
  L.push("Term months," + a.termMonths);
  L.push("Monthly rate," + num(d.monthlyRate, 6));
  L.push("Monthly payment factor," + num(d.factor, 8));
  L.push("Monthly payment," + money(d.payment));
  L.push("Active CPR," + num(a.cpr));
  L.push("Active SMM," + num(d.smm, 6));
  L.push("Annual default probability," + num(a.annualPD));
  L.push("Severity (loss given default)," + num(a.lgd));
  L.push("Monthly default hazard (MDR)," + num(d.mdr, 6));
  L.push("Expected annual loss rate (PD x LGD)," + num(d.expectedLossRate));
  L.push("Year-1 scheduled principal (no prepay)," + money(d.y1SchedNoPrepay));
  L.push("");

  // --- Sheet 2: Cash Flow --------------------------------------------------
  L.push("# Cash Flow");
  L.push(
    [
      "Month", "Beg Balance", "Scheduled Payment", "Interest", "Scheduled Principal",
      "SMM", "Prepayment", "Defaulted", "Recovery", "Credit Loss",
      "Total Principal", "End Balance", "IO Cash Flow", "PO Cash Flow", "Total Pool Cash Flow",
    ].join(",")
  );
  for (const r of rows) {
    L.push(
      [
        r.month,
        money(r.beg),
        money(r.payment),
        money(r.interest),
        money(r.schedPrin),
        num(r.smm, 6),
        money(r.prepay),
        money(r.defaulted),
        money(r.recovery),
        money(r.loss),
        money(r.totPrin),
        money(r.end),
        money(r.io),
        money(r.po),
        money(r.total),
      ].join(",")
    );
  }
  const tot = rows.reduce(
    (acc, r) => ({
      io: acc.io + r.io,
      po: acc.po + r.po,
      total: acc.total + r.total,
      defaulted: acc.defaulted + r.defaulted,
      recovery: acc.recovery + r.recovery,
      loss: acc.loss + r.loss,
    }),
    { io: 0, po: 0, total: 0, defaulted: 0, recovery: 0, loss: 0 }
  );
  L.push(
    `Total,,,,,,,${money(tot.defaulted)},${money(tot.recovery)},${money(tot.loss)},,,,${money(tot.io)},${money(tot.po)},${money(tot.total)}`
  );
  L.push("");

  // --- Sheet 3: Scenario Summary --------------------------------------------
  L.push("# Scenario Summary");
  L.push("Scenario,CPR,SMM,Approx Year-1 IO Interest,Approx Year-1 PO Principal,Exact Year-1 IO,Exact Year-1 PO,Economic Effect");
  for (const s of stats) {
    L.push(
      [
        s.def.name,
        num(s.cpr),
        num(s.smm, 6),
        money(s.approxY1IO),
        money(s.approxY1PO),
        money(s.exactY1IO),
        money(s.exactY1PO),
        '"' + s.def.effect.replace(/"/g, '""') + '"',
      ].join(",")
    );
  }
  L.push("");

  // --- Sheet 4: IO PO Split (model-driven) -----------------------------------
  L.push("# IO PO Split (priced off the simulated cash flows)");
  L.push("Discount rate (annual)," + num(discRate));
  L.push("Prepayment sensitivity (beta per 100bp)," + num(beta, 2));
  L.push("Instrument,Price per 100 Par,OAD,DV01");
  L.push(`Mortgage Pool,${num(split.poolPrice, 2)},${num(split.poolOAD, 2)},${num(dv01(split.poolPrice, split.poolOAD), 4)}`);
  L.push(`IO,${num(split.ioPrice, 2)},${num(split.ioOAD, 2)},${num(dv01(split.ioPrice, split.ioOAD), 4)}`);
  L.push(`PO,${num(split.poPrice, 2)},${num(split.poOAD, 2)},${num(dv01(split.poPrice, split.poOAD), 4)}`);
  L.push("");
  L.push(`IO strip value,$${money(split.pvInterest)}`);
  L.push(`PO strip value,$${money(split.pvPrincipal)}`);
  L.push(`Credit losses (PV),-$${money(split.pvLoss)}`);
  L.push("Price Check: IO + PO - Pool," + num(split.priceCheck));
  L.push("DV01 Check: IO + PO - Pool," + num(split.dv01Check));

  return L.join("\r\n");
}

export function downloadWorkbook(
  a: Assumptions,
  d: Derived,
  rows: MonthRow[],
  stats: ScenarioStats[],
  split: SplitModel,
  discRate: number,
  beta: number
) {
  const csv = buildWorkbookCSV(a, d, rows, stats, split, discRate, beta);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `prepayment-toy_cpr${Math.round(a.cpr * 100)}pct.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
