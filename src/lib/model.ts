// ---------------------------------------------------------------------------
// Toy Prepayment Model — engine (faithful port of the VBA workbook)
//   Assumptions -> Cash Flow -> Scenario Summary -> IO/PO Split
// ---------------------------------------------------------------------------

export interface Assumptions {
  balance: number; // pool balance, $
  coupon: number; // annual coupon, decimal (0.06)
  termMonths: number; // 360
  cpr: number; // conditional prepayment rate, decimal (0.10)
}

export interface MonthRow {
  month: number;
  beg: number;
  payment: number;
  interest: number;
  schedPrin: number;
  smm: number;
  prepay: number;
  totPrin: number;
  end: number;
  io: number;
  po: number;
  total: number;
}

export interface ScenarioDef {
  key: "slow" | "base" | "fast";
  name: string;
  cpr: number;
  effect: string;
}

export const SCENARIOS: ScenarioDef[] = [
  {
    key: "slow",
    name: "Slow",
    cpr: 0.02,
    effect: "Slower prepayments: IO benefits from longer interest stream; PO receives principal later.",
  },
  {
    key: "base",
    name: "Base",
    cpr: 0.1,
    effect: "Base prepayment case.",
  },
  {
    key: "fast",
    name: "Fast",
    cpr: 0.25,
    effect: "Faster prepayments: IO loses future interest; PO receives principal sooner.",
  },
];

export interface SplitInputs {
  poolPrice: number;
  ioPrice: number;
  poPrice: number;
  poolOAD: number;
  ioOAD: number;
  poOAD: number;
}

export const DEFAULT_SPLIT: SplitInputs = {
  poolPrice: 106.82,
  ioPrice: 21.5,
  poPrice: 85.32,
  poolOAD: 5.73,
  ioOAD: -15.26,
  poOAD: 11.02,
};

// --- core math -------------------------------------------------------------

/** CPR = 1 - (1 - SMM)^12  =>  SMM = 1 - (1 - CPR)^(1/12) */
export function smmFromCpr(cpr: number): number {
  return 1 - Math.pow(1 - cpr, 1 / 12);
}

/** Monthly payment factor  r(1+r)^n / ((1+r)^n - 1), with r = 0 fallback. */
export function paymentFactor(r: number, n: number): number {
  if (r <= 0) return 1 / n;
  const g = Math.pow(1 + r, n);
  return (r * g) / (g - 1);
}

/** Full amortization schedule, exactly mirroring the VBA Cash Flow sheet. */
export function simulate(a: Assumptions): MonthRow[] {
  const r = a.coupon / 12;
  const pmt = a.balance * paymentFactor(r, a.termMonths);
  const smm = smmFromCpr(a.cpr);
  const rows: MonthRow[] = [];
  let bal = a.balance;

  for (let m = 1; m <= a.termMonths; m++) {
    const interest = bal * r;
    const schedPrin = Math.min(Math.max(pmt - interest, 0), bal);
    const prepay = Math.min(smm * (bal - schedPrin), bal - schedPrin);
    const totPrin = schedPrin + prepay;
    const end = Math.max(0, bal - totPrin);
    rows.push({
      month: m,
      beg: bal,
      payment: pmt,
      interest,
      schedPrin,
      smm,
      prepay,
      totPrin,
      end,
      io: interest,
      po: totPrin,
      total: interest + totPrin,
    });
    bal = end;
  }
  return rows;
}

export interface Derived {
  monthlyRate: number;
  factor: number;
  payment: number;
  smm: number;
  y1SchedNoPrepay: number;
}

export function derive(a: Assumptions): Derived {
  const r = a.coupon / 12;
  const factor = paymentFactor(r, a.termMonths);
  const pmt = a.balance * factor;
  const g = Math.pow(1 + r, 12);
  const y1 =
    r <= 0
      ? 12 * pmt
      : a.balance - (a.balance * g - (pmt * (g - 1)) / r);
  return { monthlyRate: r, factor, payment: pmt, smm: smmFromCpr(a.cpr), y1SchedNoPrepay: y1 };
}

export interface ScenarioStats {
  def: ScenarioDef;
  cpr: number;
  smm: number;
  approxY1IO: number;
  approxY1PO: number;
  exactY1IO: number;
  exactY1PO: number;
  payoffMonth: number;
  totalIO: number;
  totalPO: number;
  endSeries: number[];
}

export function payoffMonthOf(rows: MonthRow[]): number {
  let last = 0;
  for (const r of rows) if (r.po > 1e-6) last = r.month;
  return last || rows.length;
}

export function scenarioStats(a: Assumptions, def: ScenarioDef): ScenarioStats {
  const smm = smmFromCpr(def.cpr);
  const r = a.coupon / 12;
  const d = derive(a);
  const rows = simulate({ ...a, cpr: def.cpr });

  let exactIO = 0;
  let exactPO = 0;
  for (let i = 0; i < Math.min(12, rows.length); i++) {
    exactIO += rows[i].io;
    exactPO += rows[i].po;
  }

  const approxIO =
    smm === 0 ? a.balance * r * 12 : (a.balance * r * (1 - Math.pow(1 - smm, 12))) / smm;
  const approxPO = a.balance * (1 - Math.pow(1 - smm, 12)) + d.y1SchedNoPrepay;

  let totalIO = 0;
  let totalPO = 0;
  for (const row of rows) {
    totalIO += row.io;
    totalPO += row.po;
  }

  return {
    def,
    cpr: def.cpr,
    smm,
    approxY1IO: approxIO,
    approxY1PO: approxPO,
    exactY1IO: exactIO,
    exactY1PO: exactPO,
    payoffMonth: payoffMonthOf(rows),
    totalIO,
    totalPO,
    endSeries: rows.map((x) => x.end),
  };
}

export interface Totals {
  io: number;
  po: number;
  total: number;
  payoffMonth: number;
  poolFactorY12: number;
}

export function summarize(rows: MonthRow[], balance: number): Totals {
  let io = 0;
  let po = 0;
  for (const r of rows) {
    io += r.io;
    po += r.po;
  }
  const y12 = rows.length >= 12 ? rows[11].end : rows[rows.length - 1]?.end ?? 0;
  return {
    io,
    po,
    total: io + po,
    payoffMonth: payoffMonthOf(rows),
    poolFactorY12: balance > 0 ? y12 / balance : 0,
  };
}

export const dv01 = (price: number, oad: number) => (price / 100) * oad;

// --- formatting ------------------------------------------------------------

export const fmtUSD0 = (v: number) =>
  v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const fmtNum = (v: number, d = 2) =>
  v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtPct = (v: number, d = 2) => `${(v * 100).toFixed(d)}%`;

export const fmtCompactUSD = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `$${fmtNum(v / 1e9, 2)}B`;
  if (abs >= 1e6) return `$${fmtNum(v / 1e6, 1)}M`;
  if (abs >= 1e3) return `$${fmtNum(v / 1e3, 0)}K`;
  return fmtUSD0(v);
};

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}
