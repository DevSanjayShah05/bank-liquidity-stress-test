import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { BankSummary, ShockSingleBankResponse } from "../types";
import { fmtDate, fmtPct } from "../format";
import { RateShockSlider } from "../components/RateShockSlider";
import { RiskScoreTrajectoryChart, type TrajectorySeries } from "../components/RiskScoreTrajectoryChart";

const FAILED_CERTS = [24735, 57053, 59017];
const SERIES_COLORS = ["var(--s-1)", "var(--s-2)", "var(--s-3)"];

export function CaseStudies() {
  const [banks, setBanks] = useState<BankSummary[] | null>(null);
  const [shocks, setShocks] = useState<Record<number, ShockSingleBankResponse> | null>(null);
  const [bps, setBps] = useState(200);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.banks().then(setBanks).catch((e) => setErr(String(e)));
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all(FAILED_CERTS.map((c) => api.simulateBank(c, bps)))
      .then((results) => {
        if (cancelled) return;
        const map: Record<number, ShockSingleBankResponse> = {};
        for (const r of results) map[r.cert] = r;
        setShocks(map);
      })
      .catch((e) => !cancelled && setErr(String(e)));
    return () => {
      cancelled = true;
    };
  }, [bps]);

  if (err) {
    return (
      <div className="page">
        <div className="errbox">Failed to load case studies. {err}</div>
      </div>
    );
  }
  if (!banks || !shocks) {
    return <div className="loading">LOADING CASE STUDIES…</div>;
  }

  const failed = banks.filter((b) => b.status === "failed");
  const peers = banks.filter((b) => b.status === "peer");
  const peerAvgScore = peers.reduce((s, b) => s + b.latest_risk_score, 0) / peers.length;

  const series: TrajectorySeries[] = failed.map((b, i) => ({
    key: `b${b.cert}`,
    label: b.name,
    color: SERIES_COLORS[i % SERIES_COLORS.length],
    points: shocks[b.cert].quarters.map((q) => ({ repdte: q.repdte, risk_score: q.risk_score })),
    failureQuarter: "2022-12-31",
  }));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Case Studies: The 2023 Failures</h1>
          <p className="page-desc">
            Silicon Valley Bank, Signature Bank, and First Republic Bank all failed within eight
            weeks of each other in March-May 2023. Their last Call Report on file before failure is
            2022 Q4 -- the same quarter every peer bank in this dataset is scored against. This is
            the backtest: does the composite score actually separate these three from the healthy
            peer set, using only data that was public before the failures happened?
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Parallel Rate Shock</h2>
          <span className="hint">applied across all trajectories below</span>
        </div>
        <div className="card-body">
          <RateShockSlider bps={bps} onChange={setBps} />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Risk Score Trajectory -- Failed Banks vs. Peer Average</h2>
          <span className="hint">2021 Q1 – 2022 Q4</span>
        </div>
        <div className="card-body">
          <RiskScoreTrajectoryChart series={series} height={320} />
          <div className="legend">
            <span className="li">
              <span className="sw" style={{ background: "var(--muted)" }} />
              Peer average (2022 Q4, +{bps} bps): <strong className="num" style={{ color: "var(--ink)" }}>
                {peerAvgScore.toFixed(1)}
              </strong>
            </span>
            <span className="li mut">
              Dashed vertical lines mark each bank's final reported quarter before failure.
            </span>
          </div>
        </div>
      </div>

      <div className="grid-3">
        {failed.map((b) => {
          const s = shocks[b.cert];
          const latest = s.quarters[s.quarters.length - 1];
          return (
            <div className="card case-card" key={b.cert} style={{ padding: 0 }}>
              <div className="card-body">
                <div className="case-title">{b.name}</div>
                <div className="case-meta">CERT #{b.cert} · {b.state} · failed {fmtDate(b.failure_date ?? "")}</div>
                <div className="case-peak">
                  <span className="v">{latest.risk_score.toFixed(1)}</span>
                  <span className="l">final risk score at +{bps} bps</span>
                </div>
                <p className="case-summary">
                  Uninsured deposits {fmtPct(latest.uninsured_deposit_ratio)} of total · simulated
                  capital hit {fmtPct(Math.min(latest.capital_hit_ratio, 1.5))} of equity.
                </p>
                <Link to={`/bank/${b.cert}`} className="tier-badge tier-critical" style={{ width: "fit-content" }}>
                  Full detail →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
