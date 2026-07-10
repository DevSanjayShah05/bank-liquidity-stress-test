import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import type { ShockBankResult } from "../types";
import { fmtPct, TIER_LABEL, tierColorVar } from "../format";
import { RateShockSlider } from "../components/RateShockSlider";
import { RiskTierBadge, StatusBadge } from "../components/Badges";

type Filter = "all" | "failed" | "peer";

export function Leaderboard() {
  const [bps, setBps] = useState(200);
  const [result, setResult] = useState<ShockBankResult[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    api
      .simulateAll(bps)
      .then((r) => {
        if (!cancelled) setResult(r.banks);
      })
      .catch((e) => !cancelled && setErr(String(e)));
    return () => {
      cancelled = true;
    };
  }, [bps]);

  const stats = useMemo(() => {
    if (!result) return null;
    const failed = result.filter((r) => r.status === "failed");
    const peers = result.filter((r) => r.status === "peer");
    const avg = (arr: ShockBankResult[]) => arr.reduce((s, r) => s + r.latest.risk_score, 0) / (arr.length || 1);
    return {
      failedAvg: avg(failed),
      peerAvg: avg(peers),
      criticalCount: result.filter((r) => r.latest.risk_tier === "critical").length,
    };
  }, [result]);

  if (err) {
    return (
      <div className="page">
        <div className="errbox">
          Failed to reach the Run Rate API. Is uvicorn running on the configured backend URL?
          <br />
          {err}
        </div>
      </div>
    );
  }
  if (!result || !stats) {
    return <div className="loading">LOADING BANK UNIVERSE…</div>;
  }

  const rows = result.filter((r) => filter === "all" || r.status === filter);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Bank Risk Leaderboard</h1>
          <p className="page-desc">
            17 banks (3 that failed in the March-May 2023 regional banking crisis, 14 healthy
            mid-size regional peers), ranked by a composite liquidity-risk score under the rate
            shock below. Drag the slider -- every score on this page recomputes live against real
            FDIC Call Report balance-sheet data, no page reload.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Parallel Rate Shock</h2>
          <span className="hint">applied to 2022 Q4 balance sheets · duration assumption 4.0 yrs</span>
        </div>
        <div className="card-body">
          <RateShockSlider bps={bps} onChange={setBps} />
        </div>
      </div>

      <div className="kpi-row">
        <div className="kpi-tile">
          <div className="kpi-label">Failed banks -- avg score</div>
          <div className="kpi-value" style={{ color: "var(--t-critical)" }}>{stats.failedAvg.toFixed(1)}</div>
          <div className="kpi-note">SVB, Signature, First Republic</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Peer banks -- avg score</div>
          <div className="kpi-value">{stats.peerAvg.toFixed(1)}</div>
          <div className="kpi-note">14 healthy regional peers</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Score gap</div>
          <div className="kpi-value" style={{ color: "var(--accent-2)" }}>+{(stats.failedAvg - stats.peerAvg).toFixed(1)}</div>
          <div className="kpi-note">failed vs. peer average</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Critical tier</div>
          <div className="kpi-value">{stats.criticalCount}</div>
          <div className="kpi-note">score ≥ 55 at this shock</div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>All Banks</h2>
          <div className="shock-presets">
            <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>ALL</button>
            <button className={filter === "failed" ? "on" : ""} onClick={() => setFilter("failed")}>FAILED</button>
            <button className={filter === "peer" ? "on" : ""} onClick={() => setFilter("peer")}>PEER</button>
          </div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          <div className="tbl-wrap">
            <table className="leaderboard">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Bank</th>
                  <th>Status</th>
                  <th className="num">Risk Score</th>
                  <th>Tier</th>
                  <th className="num">Uninsured Dep.</th>
                  <th className="num">Capital Hit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr
                    key={r.cert}
                    className={r.status === "failed" ? "failed-row" : ""}
                    onClick={() => navigate(`/bank/${r.cert}`)}
                  >
                    <td className="rank-cell num">{i + 1}</td>
                    <td>
                      <span className="bank-cell">
                        {r.name}
                      </span>
                    </td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="num">
                      <span className="score-bar-track" title={`${r.latest.risk_score.toFixed(1)}`}>
                        <span
                          className="score-bar-fill"
                          style={{ width: `${r.latest.risk_score}%`, background: tierColorVar(r.latest.risk_tier) }}
                        />
                      </span>
                      {r.latest.risk_score.toFixed(1)}
                    </td>
                    <td><RiskTierBadge tier={r.latest.risk_tier} /></td>
                    <td className="num">{fmtPct(r.latest.uninsured_deposit_ratio)}</td>
                    <td className="num">{fmtPct(Math.min(r.latest.capital_hit_ratio, 1.5))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <p className="mut" style={{ fontSize: 11, marginTop: 10 }}>
        {rows.length} banks shown, all as of the latest reported quarter (2022 Q4). Tiers:{" "}
        {(["stable", "watch", "elevated", "critical"] as const).map((t) => TIER_LABEL[t]).join(" / ")}.
        Capital hit is the simulated mark-to-market loss as a share of equity capital, clipped at 150%.
      </p>
    </div>
  );
}
