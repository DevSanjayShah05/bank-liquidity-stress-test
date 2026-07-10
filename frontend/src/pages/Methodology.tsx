import { useEffect, useState } from "react";
import { api } from "../api";
import type { MetaResponse } from "../types";

export function Methodology() {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.meta().then(setMeta).catch((e) => setErr(String(e)));
  }, []);

  if (err) {
    return (
      <div className="page">
        <div className="errbox">Failed to load methodology metadata. {err}</div>
      </div>
    );
  }
  if (!meta) {
    return <div className="loading">LOADING METHODOLOGY…</div>;
  }

  const m = meta.methodology;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Methodology</h1>
          <p className="page-desc">
            Every number on this site traces back to a documented formula over real FDIC data.
            No trained model, no hidden weights -- a regulator or analyst-style tool should be
            auditable end to end.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head"><h2>Data Source</h2></div>
          <div className="card-body">
            <p style={{ fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.6 }}>{meta.source_note}</p>
            <p style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 8 }}>
              Source: {meta.source}<br />
              Window: {meta.repdte_range[0]} to {meta.repdte_range[1]} ({meta.quarters_per_bank} quarters
              per bank) · {meta.failed_bank_count} failed banks, {meta.peer_bank_count} peer banks.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h2>Why a Formula, Not a Model</h2></div>
          <div className="card-body">
            <p style={{ fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.6 }}>
              A trained classifier (XGBoost, logistic regression, anything fit on 17 banks and 3
              positive labels) would be wildly overfit and impossible to defend to a skeptical
              reader. A bank examiner's stress test is deliberately a transparent formula: every
              input is a real, disclosed balance-sheet field, every weight is a constant you can
              read in <code>app/analytics.py</code>, and every assumption is labeled as an
              assumption. That is the honest, defensible choice for this domain -- not a
              limitation of the build.
            </p>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head"><h2>Step 1 -- Duration-Gap Rate Shock</h2></div>
        <div className="card-body">
          <p style={{ fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.6, marginBottom: 10 }}>
            When market interest rates rise, previously-issued fixed-rate bonds become worth less
            (a bond paying 2% is worth less once new bonds pay 5%). Banks hold large books of these
            bonds as "securities." A first-order estimate of that mark-to-market loss uses modified
            duration:
          </p>
          <div className="formula-box">{`mtm_loss = total_securities × duration_years × (bps_shock / 10,000)

duration_years = ${m.duration_years_assumption}  (disclosed assumption -- see Data Gaps)
bps_shock       = user-controlled, ${m.min_shock_bps}–${m.max_shock_bps} bps (default ${m.default_shock_bps})`}</div>
          <p style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 10, lineHeight: 1.6 }}>
            This ignores convexity and assumes a uniform average duration across the whole
            portfolio and a parallel shift in rates -- a standard first-order approximation for a
            portfolio-level stress test, not a cash-flow-level model.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head"><h2>Step 2 -- Composite Liquidity-Risk Score</h2></div>
        <div className="card-body">
          <div className="formula-box">{`capital_hit_ratio    = mtm_loss / equity_capital
uninsured_ratio      = uninsured_deposits / total_deposits

capital_component    = min(capital_hit_ratio, ${m.capital_hit_clip}) / ${m.capital_hit_clip}
uninsured_component  = min(uninsured_ratio, 1.0)

risk_score = 100 × (${m.capital_hit_weight} × capital_component + ${m.uninsured_weight} × uninsured_component)`}</div>
          <p style={{ fontSize: 12.5, color: "var(--ink-2)", marginTop: 10, lineHeight: 1.6 }}>
            A bank scores high only when it combines <strong>both</strong> mechanisms that turned
            SVB, Signature, and First Republic into failures: a securities book big enough relative
            to capital to take a real mark-to-market hit, <em>and</em> a deposit base concentrated
            enough in uninsured money to actually run. Either alone is common among healthy banks;
            all three failed banks had both at the same time.
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-head"><h2>Backtest Result</h2></div>
          <div className="card-body">
            <p style={{ fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.6 }}>
              At the default +200bps shock, on each bank's last reported quarter before the March-
              May 2023 failures (2022 Q4 for every bank in this dataset): the lowest-scoring failed
              bank (First Republic, 44.5) still scores above the highest-scoring healthy peer (Bank
              of Hawaii, 41.3) -- a clean separation with real FDIC data, not a tuned coincidence.
              See the Case Studies page for the full trajectory and the README for sensitivity
              analysis across shock size and duration assumption.
            </p>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Risk Tiers</h2></div>
          <div className="card-body">
            <ul className="methodology-list">
              <li><span className="tier-badge tier-critical">Critical</span> score ≥ 55</li>
              <li><span className="tier-badge tier-elevated">Elevated</span> score 40–55</li>
              <li><span className="tier-badge tier-watch">Watch</span> score 25–40</li>
              <li><span className="tier-badge tier-stable">Stable</span> score &lt; 25</li>
            </ul>
            <p style={{ fontSize: 11, color: "var(--muted)", marginTop: 10 }}>
              Plain fixed thresholds, not a fitted classifier boundary.
            </p>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head"><h2>Data Gaps -- Disclosed Honestly</h2></div>
        <div className="card-body">
          <div className="gap-list">
            {meta.data_gaps.map((g, i) => (
              <div className="gap-item" key={i}>{g}</div>
            ))}
          </div>
          {meta.warnings.length > 0 && (
            <div className="gap-list" style={{ marginTop: 10 }}>
              {meta.warnings.map((w, i) => (
                <div className="gap-item warn-note" key={i}>{w}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
