import {
  Assumptions,
  Derived,
  MonthRow,
  ScenarioStats,
  SplitInputs,
  dv01,
  fmtNum,
  fmtPct,
} from "./model";

const esc = (v: string | number): string => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const join = (rows: (string | number)[][]) =>
  rows.map((r) => r.map(esc).join(",")).join("\n");

function assumptionsBlock(a: Assumptions, d: Derived): string {
  return join([
    ["Toy Prepayment Model: Agency MBS IO/PO Example"],
    [],
    ["Assumptions"],
    ["Pool balance", a.balance],
    ["Annual coupon", a.coupon],
    ["Term months", a.termMonths],
    ["Monthly rate", d.monthlyRate],
    ["Monthly payment factor", d.factor],
    ["Monthly payment", d.payment],
    [],
    ["CPR", a.cpr],
    ["SMM", d.smm],
    [],
    ["Year-1 scheduled principal, no prepay", d.y1SchedNoPrepay],
    [],
    ["Notes"],
    ["Toy model only. Uses CPR = 1 - (1 - SMM)^12."],
    ["IO receives interest only. PO receives principal only."],
    ["This example does not include OAS discounting, credit risk, or policy shocks."],
  ]);
}

function cashFlowBlock(rows: MonthRow[]): string {
  const head = [
    "Month", "Beg Balance", "Scheduled Payment", "Interest", "Scheduled Principal",
    "SMM", "Prepayment", "Total Principal", "End Balance", "IO Cash Flow",
    "PO Cash Flow", "Total Pool Cash Flow",
  ];
  const body = rows.map((r) => [
    r.month, r.beg.toFixed(2), r.payment.toFixed(2), r.interest.toFixed(2),
    r.schedPrin.toFixed(2), r.smm.toFixed(6), r.prepay.toFixed(2),
    r.totPrin.toFixed(2), r.end.toFixed(2), r.io.toFixed(2), r.po.toFixed(2),
    r.total.toFixed(2),
  ]);
  const tIO = rows.reduce((s, r) => s + r.io, 0);
  const tPO = rows.reduce((s, r) => s + r.po, 0);
  return join([
    [],
    ["Cash Flow"],
    head,
    ...body,
    [],
    ["Total", "", "", "", "", "", "", "", "", tIO.toFixed(2), tPO.toFixed(2), (tIO + tPO).toFixed(2)],
  ]);
}

function scenarioBlock(stats: ScenarioStats[]): string {
  const head = [
    "Scenario", "CPR", "SMM", "Approx Year-1 IO Interest",
    "Approx Year-1 PO Principal", "Exact Year-1 IO (sim)", "Exact Year-1 PO (sim)",
    "Economic Effect",
  ];
  const body = stats.map((s) => [
    s.def.name, s.cpr, s.smm, s.approxY1IO.toFixed(2), s.approxY1PO.toFixed(2),
    s.exactY1IO.toFixed(2), s.exactY1PO.toFixed(2), s.def.effect,
  ]);
  return join([[], ["Scenario Summary"], head, ...body]);
}

function splitBlock(sp: SplitInputs): string {
  return join([
    [],
    ["IO PO Split"],
    ["Instrument", "Price per 100 Par", "OAD", "DV01"],
    ["Mortgage Pool", sp.poolPrice, sp.poolOAD, dv01(sp.poolPrice, sp.poolOAD).toFixed(4)],
    ["IO", sp.ioPrice, sp.ioOAD, dv01(sp.ioPrice, sp.ioOAD).toFixed(4)],
    ["PO", sp.poPrice, sp.poOAD, dv01(sp.poPrice, sp.poOAD).toFixed(4)],
    [],
    ["Price Check: IO + PO - Pool", (sp.ioPrice + sp.poPrice - sp.poolPrice).toFixed(4)],
    ["DV01 Check: IO + PO - Pool", (dv01(sp.ioPrice, sp.ioOAD) + dv01(sp.poPrice, sp.poOAD) - dv01(sp.poolPrice, sp.poolOAD)).toFixed(4)],
  ]);
}

export function downloadWorkbook(
  a: Assumptions,
  d: Derived,
  rows: MonthRow[],
  stats: ScenarioStats[],
  sp: SplitInputs
): void {
  const csv = [
    assumptionsBlock(a, d),
    cashFlowBlock(rows),
    scenarioBlock(stats),
    splitBlock(sp),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "toy-prepayment-model.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export { fmtNum, fmtPct };
