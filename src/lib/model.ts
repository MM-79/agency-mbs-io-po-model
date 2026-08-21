// ---------------------------------------------------------------------------
// Toy Agency Non_Agency Toy IO PO Model — engine (faithful port of the VBA workbook)
//   Assumptions -> Cash Flow -> Scenario Summary -> IO/PO Split
// ---------------------------------------------------------------------------

export interface Assumptions {
  balance: number; // pool balance, $
  coupon: number; // annual coupon, decimal (0.06)
  termMonths: number; // 360
  cpr: number; // conditional prepayment rate, decimal (0.10)
  annualPD: number; // annual probability of default, decimal (0.01)
  lgd: number; // severity / loss given default, decimal (0.40)
}

export interface MonthRow {
  month: number;
  beg: number;
  payment: number;
  interest: number;
  schedPrin: number;
  smm: number;
  prepay: number;
  defaulted: number;
  recovery: number;
  loss: number;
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

export interface SplitModel {
  /** Price per 100 of original par: PV of simulated strip at the discount rate. */
  poolPrice: number;
  ioPrice: number;
  poPrice: number;
  /** Effective duration from ±50 bp yield shocks with prepayment response. */
  poolOAD: number;
  ioOAD: number;
  poOAD: number;
  poolDV01: number;
  ioDV01: number;
  poDV01: number;
  /** Dollar value of each simulated strip against pool notional. */
  pvInterest: number;
  pvPrincipal: number;
  /** Discounted credit losses written off over the life of the pool. */
  pvLoss: number;
  priceCheck: number;
  dv01Check: number;
}

/** Yield shock used for effective-duration calculation (±50 bp). */
export const YIELD_SHOCK = 0.005;

// --- core math -------------------------------------------------------------

/** CPR = 1 - (1 - SMM)^12  =>  SMM = 1 - (1 - CPR)^(1/12) */
export function smmFromCpr(cpr: number): number {
  return 1 - Math.pow(1 - cpr, 1 / 12);
}

/** Annual probability of default stepped down to a monthly hazard, same shape as SMM. */
export function mdrFromAnnualPD(annualPD: number): number {
  return 1 - Math.pow(1 - annualPD, 1 / 12);
}

/** Monthly payment factor  r(1+r)^n / ((1+r)^n - 1), with r = 0 fallback. */
export function paymentFactor(r: number, n: number): number {
  if (r <= 0) return 1 / n;
  const g = Math.pow(1 + r, n);
  return (r * g) / (g - 1);
}

/**
 * Full amortization schedule — the VBA agency waterfall plus a non-agency
 * credit overlay:
 *   Interest   = Beg × r                      (paid on opening balance)
 *   Defaulted  = MDR × Beg                    (monthly default hazard)
 *   Sched Prin = min(Payment − Interest, surviving balance)
 *   Prepay     = SMM × (surviving − Sched Prin)
 *   Recovery   = Defaulted × (1 − LGD)        (credited as principal, same month)
 *   Loss       = Defaulted × LGD              (written off, no cash flow)
 * With annual PD = 0 this collapses exactly to the agency model.
 */
export function simulate(a: Assumptions): MonthRow[] {
  const r = a.coupon / 12;
  const pmt = a.balance * paymentFactor(r, a.termMonths);
  const smm = smmFromCpr(a.cpr);
  const mdr = mdrFromAnnualPD(a.annualPD);
  const rows: MonthRow[] = [];
  let bal = a.balance;

  for (let m = 1; m <= a.termMonths; m++) {
    const interest = bal * r;
    const defaulted = Math.min(mdr * bal, bal);
    const surviving = bal - defaulted;
    const schedPrin = Math.min(Math.max(pmt - interest, 0), surviving);
    const prepay = Math.min(smm * (surviving - schedPrin), surviving - schedPrin);
    const recovery = defaulted * (1 - a.lgd);
    const loss = defaulted * a.lgd;
    const totPrin = schedPrin + prepay + recovery;
    const end = Math.max(0, surviving - schedPrin - prepay);
    rows.push({
      month: m,
      beg: bal,
      payment: pmt,
      interest,
      schedPrin,
      smm,
      prepay,
      defaulted,
      recovery,
      loss,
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
  mdr: number;
  expectedLossRate: number; // annual PD × LGD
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
  return {
    monthlyRate: r,
    factor,
    payment: pmt,
    smm: smmFromCpr(a.cpr),
    mdr: mdrFromAnnualPD(a.annualPD),
    expectedLossRate: a.annualPD * a.lgd,
    y1SchedNoPrepay: y1,
  };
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
  defaulted: number;
  recovery: number;
  loss: number;
  payoffMonth: number;
  poolFactorY12: number;
}

export function summarize(rows: MonthRow[], balance: number): Totals {
  let io = 0;
  let po = 0;
  let defaulted = 0;
  let recovery = 0;
  let loss = 0;
  for (const r of rows) {
    io += r.io;
    po += r.po;
    defaulted += r.defaulted;
    recovery += r.recovery;
    loss += r.loss;
  }
  const y12 = rows.length >= 12 ? rows[11].end : rows[rows.length - 1]?.end ?? 0;
  return {
    io,
    po,
    total: io + po,
    defaulted,
    recovery,
    loss,
    payoffMonth: payoffMonthOf(rows),
    poolFactorY12: balance > 0 ? y12 / balance : 0,
  };
}

export const dv01 = (price: number, oad: number) => (price / 100) * oad;

/**
 * Re-runs the cash-flow waterfall (including the PD × LGD credit overlay),
 * discounting the interest and principal legs separately. Returns IO / PO
 * prices per 100 of original par plus discounted credit losses.
 * Pool = IO + PO holds by linearity of present value.
 */
function priceSplit(
  a: Assumptions,
  smm: number,
  discAnnual: number,
  smmMult: number
) {
  const r = a.coupon / 12;
  const pmt = a.balance * paymentFactor(r, a.termMonths);
  const d = discAnnual / 12;
  const s = clamp(smm * smmMult, 0, 0.6);
  const mdr = mdrFromAnnualPD(a.annualPD);

  let bal = a.balance;
  let df = 1;
  let pvI = 0;
  let pvP = 0;
  let pvL = 0;

  for (let m = 1; m <= a.termMonths && bal > 1e-7; m++) {
    df /= 1 + d;
    const interest = bal * r;
    const defaulted = Math.min(mdr * bal, bal);
    const surviving = bal - defaulted;
    const sched = Math.min(Math.max(pmt - interest, 0), surviving);
    const prepay = Math.min(s * (surviving - sched), surviving - sched);
    pvI += interest * df;
    pvP += (sched + prepay + defaulted * (1 - a.lgd)) * df;
    pvL += defaulted * a.lgd * df;
    bal = Math.max(0, surviving - sched - prepay);
  }

  return {
    io: (pvI / a.balance) * 100,
    po: (pvP / a.balance) * 100,
    lossPer100: (pvL / a.balance) * 100,
  };
}

/**
 * Prices the strips from the simulated cash flows and derives effective
 * durations by shocking the yield ±50 bp. `beta` is the prepayment
 * sensitivity: a 100 bp yield move scales SMM by (1 ∓ beta) — rates down,
 * refinancing up — which is what drives IO duration negative.
 */
export function computeSplitModel(
  a: Assumptions,
  smm: number,
  discAnnual: number,
  beta: number
): SplitModel {
  const base = priceSplit(a, smm, discAnnual, 1);
  const upMult = 1 + beta * (YIELD_SHOCK / 0.01); // yield down -> prepay faster
  const dnMult = Math.max(1 - beta * (YIELD_SHOCK / 0.01), 0);

  const up = priceSplit(a, smm, Math.max(discAnnual - YIELD_SHOCK, 1e-6), upMult);
  const dn = priceSplit(a, smm, discAnnual + YIELD_SHOCK, dnMult);

  const eff = (u: number, d: number, p0: number) =>
    Math.abs(p0) < 1e-9 ? 0 : (u - d) / (2 * p0 * YIELD_SHOCK);

  const poolPrice = base.io + base.po;
  const ioOAD = eff(up.io, dn.io, base.io);
  const poOAD = eff(up.po, dn.po, base.po);
  const poolOAD = eff(up.io + up.po, dn.io + dn.po, poolPrice);

  return {
    poolPrice,
    ioPrice: base.io,
    poPrice: base.po,
    ioOAD,
    poOAD,
    poolOAD,
    ioDV01: dv01(base.io, ioOAD),
    poDV01: dv01(base.po, poOAD),
    poolDV01: dv01(poolPrice, poolOAD),
    pvInterest: (base.io / 100) * a.balance,
    pvPrincipal: (base.po / 100) * a.balance,
    pvLoss: (base.lossPer100 / 100) * a.balance,
    priceCheck: base.io + base.po - poolPrice,
    dv01Check: dv01(base.io, ioOAD) + dv01(base.po, poOAD) - dv01(poolPrice, poolOAD),
  };
}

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
