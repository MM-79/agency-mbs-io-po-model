# Agency MBS IO/PO Valuation Model

A toy prepayment and valuation model for Agency MBS IO (interest-only) and PO
(principal-only) strips, built as an interactive React dashboard. It's a
faithful port of a VBA workbook: Assumptions → Cash Flow → Scenario Summary →
IO/PO Split.

**[Live demo](https://mm-79.github.io/agency-mbs-io-po-model/)**

## What it does

- Amortizes a mortgage pool month-by-month given coupon, term, CPR
  (conditional prepayment rate), annual probability of default, and loss
  severity (LGD).
- Splits projected cash flows into IO and PO strips and prices each strip as
  the present value of its cash flows at a discount rate.
- Computes effective duration (OAD) and DV01 for the pool, IO, and PO via
  ±50bp yield shocks with prepayment response.
- Runs slow/base/fast CPR scenarios to show how prepayment speed shifts value
  between the IO and PO strips.
- Exports the full workbook (assumptions, cash flow, scenarios, split) to CSV.

## Stack

React 18 + TypeScript + Vite + Tailwind CSS v4. No backend — everything runs
client-side. Charts and icons are hand-rolled SVG (no charting library
dependency).

## Development

```bash
npm install
npm run dev        # start dev server
npm run typecheck  # tsc --noEmit
npm run build       # production build to dist/
```

## Deployment

Pushes to `main` build and deploy automatically to GitHub Pages via
[.github/workflows/deploy.yml](.github/workflows/deploy.yml).
