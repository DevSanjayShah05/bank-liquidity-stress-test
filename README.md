# Run Rate

**A bank interest-rate-risk and liquidity stress-test simulator — because a "run" on a bank and its "run rate" are the same number, viewed from opposite sides of the counter.**

> An interactive duration-gap stress-test tool built on real FDIC Call Report data, backtested against the three banks that actually failed in the March-May 2023 regional banking crisis. Transparent, formula-based risk scoring — no black-box model, every weight is a constant you can read.

---

## 1. Problem framing

On March 8, 2023, Silicon Valley Bank announced it had sold $21B of available-for-sale
securities at a $1.8B loss and was raising capital to plug the hole. The market did the
math: SVB's balance sheet was full of long-duration bonds bought when rates were near
zero, now underwater after the Fed's fastest tightening cycle in decades, and roughly
94% of its deposits had no FDIC insurance behind them. On March 9, depositors pulled
**$42 billion in a single day**. On March 10, regulators closed the bank. Signature Bank
followed on March 12; First Republic, after a slower seven-week run, was seized and sold
to JPMorgan on May 1.

None of this was secret. Every number a depositor or analyst would have needed —
securities holdings, deposit composition, equity capital — was sitting in each bank's
public quarterly Call Report months before the run. **Run Rate** asks a simple question:
if you combined those public numbers into a plain, disclosed formula, would it have
flagged these three banks as meaningfully riskier than a normal healthy regional bank,
using only data that existed before the failures happened?

## 2. Data source & methodology

All financials come from the **FDIC BankFind Suite API**
(`https://api.fdic.gov/banks/financials` — the current endpoint behind the documented
`banks.data.fdic.gov` host), a free, public API that requires no key or signup. It
serves quarterly Call Report / Uniform Bank Performance Report data by FDIC certificate
number (CERT).

**Bank universe (17 banks, 8 quarters each = 136 bank-quarters):**

- **3 failed banks**: Silicon Valley Bank (CERT 24735, failed 2023-03-10), Signature
  Bank (CERT 57053, failed 2023-03-12), First Republic Bank (CERT 59017, failed
  2023-05-01).
- **14 healthy peer banks**, chosen to span a comparable size range ($10B–$300B in
  assets) and include several banks serving similarly concentrated tech/professional or
  coastal-affluent customer bases (East West Bank, Cathay Bank, Western Alliance) — the
  closest real comparison set, not a strawman of giant diversified banks: Western
  Alliance Bank, Zions Bancorporation, M&T Bank, Huntington National Bank, Fifth Third
  Bank, Regions Bank, Citizens Bank, East West Bank, Cathay Bank, Texas Capital Bank,
  Old National Bank, Webster Bank, Popular Bank, Bank of Hawaii.
- **Window**: 2021 Q1 – 2022 Q4 for every bank, identically. This is the last full
  8-quarter run all three failed banks have on file (they were closed before filing a
  2023 Q1 report), and peers are pulled over the exact same calendar quarters so the
  comparison is apples-to-apples in time, not "failed banks near failure" vs. "peers
  today."
- CERTs were looked up live against the FDIC institutions endpoint and spot-checked
  against each bank's known year-end-2022 total assets (a public number) — several bank
  names in the FDIC database are shared by multiple unrelated small institutions.

**Fields pulled**: `ASSET` (total assets), `DEP` (total deposits), `EQ` (equity
capital), `SC` (total securities), `DEPINS`/`DEPUNINS` (FDIC's own estimated
insured/uninsured deposit split), `NETINC`, `ROA`.

### Data gaps — disclosed honestly

- **No AFS/HTM split.** The free BankFind API exposes a single combined `SC`
  (total securities) field, not the AFS/HTM breakdown that lives in Call Report
  Schedule RC-B (that detail requires the FFIEC CDR's structured XBRL feed, out of
  scope for this build). The rate-shock simulation is applied to the **entire**
  securities book as the closest available proxy — meaning the simulated
  mark-to-market loss is an upper-bound estimate on the combined AFS+HTM book, not an
  AFS-only figure. This is disclosed on the Methodology page, not hidden in a tooltip.
- **Duration is a single disclosed assumption**, not bank-reported fact: every bank's
  securities book is assumed to have a flat average modified duration of **4.0 years**,
  a mid-range estimate for a typical bank bond portfolio (mortgage-backed + agency +
  municipal + Treasury mix), consistent with commentary during the 2022–23 tightening
  cycle. Real portfolios have a duration *distribution*; this is a simplification by
  design, not a black-box parameter. The Methodology page shows the exact math.
- **Insured/uninsured split is the FDIC's own estimation methodology**
  (`DEPINS`/`DEPUNINS`), not each bank's self-disclosed figure. It's the standard public
  source for this number and the same one the FDIC uses in its own Quarterly Banking
  Profile — but it's a modeled estimate, not a directly reported line item.
- **First Republic's real stress was concentrated in low-rate jumbo mortgage loans**,
  not primarily its securities book — a duration-gap problem this simulator, which only
  models the securities line, structurally under-represents. First Republic still scores
  clearly above every peer bank at the default shock (see §6), but by a smaller margin
  than SVB or Signature — an honest reflection of what this dataset can and can't see,
  not a formula that was tuned to paper over the gap.
- The data refresh ran clean: all 17 banks returned the full 8 quarters requested, zero
  warnings recorded in `meta.warnings` at build time.

## 3. Architecture

```
bank-liquidity-stress-test/
├── backend/                              FastAPI app
│   ├── app/
│   │   ├── main.py                       app factory, CORS, /api/health, /api/meta
│   │   ├── analytics.py                  duration-gap shock + composite score (pure functions)
│   │   ├── routers/
│   │   │   ├── banks.py                  leaderboard + per-bank detail (precomputed default shock)
│   │   │   └── simulate.py               live shock recompute for the interactive slider
│   │   ├── services/data_loader.py       loads bank_financials.json, exposes lookups
│   │   └── models/schemas.py             Pydantic response models
│   ├── scripts/
│   │   ├── bank_universe.py              CERTs, failure dates/notes, quarter window (shared)
│   │   └── refresh_data.py               fetch (FDIC API) + compute + write processed dataset
│   ├── data/
│   │   ├── cache/                        raw FDIC API dumps (gitignored)
│   │   └── processed/bank_financials.json    committed, app reads this at runtime
│   └── requirements.txt
└── frontend/                             Vite + React 19 + TypeScript + Recharts
    └── src/
        ├── App.tsx                       router: leaderboard / bank detail / case studies / methodology
        ├── components/                   RateShockSlider, RiskScoreTrajectoryChart,
        │                                 CompositionChart, Badges, Layout
        ├── pages/                        Leaderboard, BankDetail, CaseStudies, Methodology
        ├── api.ts                        typed fetch client
        ├── types.ts                      shared response types
        └── format.ts                     money/pct/date/tier formatting
```

**Backend → frontend contract:** `refresh_data.py` is the *only* thing that ever calls
the FDIC API — it runs offline and writes the committed `bank_financials.json`. The
FastAPI app never fetches live data on a user request. The rate-shock slider recomputes
the duration-gap math live via `/api/simulate`, but that's pure math over the already-
cached dataset, not a new external call. The frontend is a pure rendering layer; no
financial logic is duplicated client-side.

## 4. Methodology deep-dive

### Step 1 — Duration-gap rate shock

When rates rise, previously-issued fixed-rate bonds lose market value. The standard
first-order estimate (modified duration) is:

```
mtm_loss = total_securities × duration_years × (bps_shock / 10,000)
```

`duration_years` defaults to 4.0 (disclosed assumption, see §2); `bps_shock` is
user-controlled via the slider, 0–400 bps. This ignores convexity and assumes a uniform
average duration and a parallel rate shift — a standard simplification for a
portfolio-level stress test, not a cash-flow-level model, and it's stated as such
everywhere the number appears in the UI.

### Step 2 — Composite liquidity-risk score

```
capital_hit_ratio   = mtm_loss / equity_capital
uninsured_ratio     = uninsured_deposits / total_deposits

capital_component   = min(capital_hit_ratio, 1.5) / 1.5
uninsured_component = min(uninsured_ratio, 1.0)

risk_score = 100 × (0.4 × capital_component + 0.6 × uninsured_component)
```

A bank scores high only when it combines **both** mechanisms that turned SVB, Signature,
and First Republic into failures: a securities book big enough relative to capital to
take a real mark-to-market hit, *and* a deposit base concentrated enough in uninsured
money to actually run. Either alone is common among healthy banks.

**Why a formula, not a trained model.** A classifier fit on 17 banks and 3 positive
labels would be a textbook overfitting exercise and impossible to defend to a skeptical
reader. This domain calls for the opposite: an interpretable stress-test methodology
where every input is a disclosed balance-sheet field, every weight is a constant in
`app/analytics.py`, and every assumption is labeled as an assumption rather than
presented as bank-reported fact. No scikit-learn/XGBoost anywhere in this repo, on
purpose.

## 5. Setup & run

### Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Refresh the committed dataset from the live FDIC BankFind API
# (safe to re-run — overwrites data/cache/ and data/processed/bank_financials.json)
python scripts/refresh_data.py

uvicorn app.main:app --reload --port 8011
```

API docs: `http://localhost:8011/docs`. Health check: `GET /api/health`.

### Frontend (Vite + React + TypeScript)

```bash
cd frontend
npm install
cp .env.example .env      # VITE_API_BASE=http://localhost:8011
npm run dev -- --port 5180
```

Production build: `npm run build` (outputs to `frontend/dist/`, verified to complete
with zero TypeScript errors; `npm run lint` / `oxlint` also verified clean).

## 6. Verification

- `GET /api/banks`, `/api/banks/{cert}`, `/api/simulate?bps=…`, `/api/simulate/{cert}?bps=…`,
  `/api/meta`, and `/api/health` were all curled directly against a running `uvicorn`
  instance and returned sane JSON; `/api/simulate` was checked at 0, 100, 200, and 300
  bps and produces different, monotonically-increasing mark-to-market losses and risk
  scores as expected. Out-of-range shocks (`bps=9999`) correctly 422. Unknown CERTs
  correctly 404.
- `npm run build` completes with **zero TypeScript errors**; `oxlint` reports **zero
  errors**.
- **Backtest validation, at the default +200bps shock, on each bank's last quarter
  before its failure (2022 Q4 for all three, and the same calendar quarter for every
  peer):**

  | Bank | Status | Risk score | Tier |
  |---|---|---|---|
  | Silicon Valley Bank | Failed | **68.1** | Critical |
  | Signature Bank | Failed | **60.8** | Critical |
  | First Republic Bank | Failed | **44.5** | Elevated |
  | Bank of Hawaii | Peer (highest) | 41.3 | Elevated |
  | Zions Bancorporation | Peer | 40.1 | Elevated |
  | *(11 more peers)* | Peer | 24.5 – 38.7 | Watch/Elevated |

  The lowest-scoring failed bank (First Republic, 44.5) scores above the
  highest-scoring healthy peer (Bank of Hawaii, 41.3) — **clean separation**, with real
  data, at the default shock. This margin is not enormous (≈3 points) and narrows
  further at very large shock+duration combinations, where some peers' capital-hit
  ratio also clips at the formula's 150% ceiling (an expected property of a capped
  formula under an extreme uniform scenario, not a bug — see the Methodology page).
  Worth noting honestly: Bank of Hawaii's elevated score reflects real 2023 analyst
  scrutiny of its municipal-bond-heavy AFS book and high uninsured-deposit share — it
  did **not** fail, but it's a legitimate near-miss in the data, not a false positive to
  paper over.

## 7. Screenshots

*(Not captured in this environment — no browser was available to render and export
images. To add: run both servers as above, open `http://localhost:5180`, and screenshot
the leaderboard with the shock slider mid-drag, a bank detail page for SVB, and the Case
Studies page with the three-bank trajectory overlay.)*

## 8. Limitations & honest TODOs

- The AFS/HTM split, duration-per-bank, and insured/uninsured estimation gaps in §2 are
  the main methodology caveats — all disclosed on the Methodology page and in
  `app/analytics.py`, not buried here alone.
- 17 banks and 3 failures is a small, hand-curated sample, chosen because these are the
  three well-documented failures of the cycle — this is a **retrospective methodology
  demonstration**, not an out-of-sample predictive backtest. Showing the score is high
  for banks that are *known* to have failed proves the formula responds to the right
  mechanism; it does not prove the formula would have flagged the *next* one early
  enough to matter.
- The composite score has not been validated against a broader universe of hundreds of
  banks, so its false-positive rate on a large healthy population is unknown — with only
  14 peers, one elevated-but-surviving bank (Bank of Hawaii) is already visible in the
  data, which is realistic but means the score should be read as a screening signal, not
  a final verdict.
- No convexity, key-rate duration, or hedging (interest-rate swaps) is modeled — real
  banks manage duration risk with derivatives this simulator doesn't see.
- The frontend's asset-composition chart only distinguishes "securities" from "all other
  assets" because that's the resolution the free FDIC API provides — no loan-book detail.

## 9. License / disclaimer

Built for portfolio demonstration purposes. **Not investment advice, not a regulatory
tool, and not a solvency prediction.** All bank financial data is sourced from the
public FDIC BankFind Suite API; see `backend/scripts/refresh_data.py` for the exact
fetch and computation methodology, and the Methodology page in the running app for a
live view of the formula and disclosed assumptions. For educational/portfolio purposes
only.
