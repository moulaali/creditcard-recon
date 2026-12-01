# Credit Card Reconciliation Tool

A 100% client-side web app to **verify your credit card balance to the penny** from CSV transaction exports. You anchor to a trusted statement balance, and the tool rolls your transactions forward to show whether they fully explain the balance your issuer reports.

**Your data never leaves the browser** — there is no backend, no network calls, and no storage beyond your current session.

## Features

- **CSV import** — tolerant parsing with fuzzy column matching (handles `Transaction Date`, `Post Date`, `Description`/`Memo`, `Amount`, `Type`, `Category`, etc.) and flexible date/money formats (`MM/DD/YYYY`, `($12.00)`, negatives, and more).
- **Multi-file merge & de-duplication** — upload overlapping rolling exports; identical transactions are detected and collapsed while legitimate repeats are preserved.
- **Auto-detected period** — the reconciliation window defaults to the full date range found in your CSVs (override with presets or a custom range).
- **Flexible anchoring** — reconcile from a known statement closing balance, or leave the starting balance blank (treated as `$0`) when your export covers the card's full history.
- **Verification** — enter the balance reported by your issuer to get a `reconciled` / `discrepancy` / `unverified` verdict, computed entirely in integer cents.
- **Rich results** — KPI cards, a balance waterfall, a month-by-month breakdown, a balance-trend chart, a plain-English narrative, a searchable transaction explorer, and a **Top 20 merchants** group-by (Amazon, Safeway, etc.).
- **Validation panel** — data-quality stats and independent arithmetic self-checks (monthly chaining, sum checks) so you can trust the math.
- **Light / dark theme** with system-preference detection.

## Tech Stack

- [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/) build tooling
- [Tailwind CSS](https://tailwindcss.com/) for styling
- [PapaParse](https://www.papaparse.com/) for CSV parsing
- [Recharts](https://recharts.org/) for charts
- [Lucide](https://lucide.dev/) icons

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ and npm

### Install & run

```bash
npm install
npm run dev
```

Then open the printed local URL (default http://localhost:5173/).

### Build for production

```bash
npm run build
npm run preview
```

## How to Use

1. **Export** your credit card transactions as CSV from your bank portal.
2. **Drop** the file(s) into the upload zone. Multiple overlapping exports are fine — duplicates are removed automatically.
3. **Review the period** — it auto-fills from your data; adjust if needed.
4. **Set a starting point:**
   - If your CSV covers the account's **full history**, leave the starting balance blank (`$0`).
   - Otherwise, anchor to a **past statement**: set the statement closing date and its closing balance. Make sure your CSV reaches back to on/before that date.
5. **Enter the actual balance** reported by your issuer (optional, but required to *verify*).
6. Click **Reconcile** and review the results.

### Which balance am I checking?

- **Current Balance** — total owed right now. Use the full date range through today and enter the portal's current balance.
- **Statement Balance** — the closing figure from a specific statement. Set the period end to that statement's closing date.

## Project Structure

```
src/
  App.tsx              # App shell + state orchestration
  main.tsx             # React entry point
  index.css            # Tailwind layers + theme tokens
  lib/
    types.ts           # Domain model
    csv.ts             # CSV parsing, column mapping, merge/dedup
    reconcile.ts       # Core reconciliation engine (integer cents)
    validation.ts      # Data-quality + arithmetic self-checks
    narrative.ts       # Deterministic plain-English summary
    merchants.ts       # Merchant name normalization + grouping
    format.ts          # Money/date formatting helpers
  components/          # UI (upload, config, KPIs, charts, tables, explorer, etc.)
```

## Notes & Limitations

- All math uses **integer cents** and **posting dates**.
- CSV exports usually contain only **posted** transactions; a portal's live balance may include **pending** items, which can cause small differences.
- Reconciliation requires an unbroken chain of transactions from your anchor to the period end — gaps will prevent a clean tie-out (gaps over 45 days are flagged).
- Merchant grouping is heuristic; unusual descriptions may not normalize perfectly.

## Privacy

This tool is fully client-side. No transaction data is transmitted, logged, or persisted off your device.
