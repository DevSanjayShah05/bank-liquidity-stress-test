import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import type { BankDetail as BankDetailT, ShockSingleBankResponse } from "../types";
import { fmtDate, fmtPct, fmtQuarter, fmtUsdCompact } from "../format";
import { RateShockSlider } from "../components/RateShockSlider";
import { RiskTierBadge, StatusBadge } from "../components/Badges";
import { RiskScoreTrajectoryChart } from "../components/RiskScoreTrajectoryChart";
import { CompositionChart } from "../components/CompositionChart";

export function BankDetail() {
  const { cert } = useParams<{ cert: string }>();
  const certNum = Number(cert);
  const [bank, setBank] = useState<BankDetailT | null>(null);
  const [shock, setShock] = useState<ShockSingleBankResponse | null>(null);
  const [bps, setBps] = useState(200);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.bank(certNum).then(setBank).catch((e) => setErr(String(e)));
  }, [certNum]);

  useEffect(() => {
    let cancelled = false;
    api
      .simulateBank(certNum, bps)
      .then((r) => !cancelled && setShock(r))
      .catch((e) => !cancelled && setErr(String(e)));
    return () => {
      cancelled = true;
    };
  }, [certNum, bps]);

  if (err) {
    return (
      <div className="page">
        <div className="errbox">Failed to load bank detail. {err}</div>
      </div>
    );
  }
  if (!bank || !shock) {
    return <div className="loading">LOADING BANK RECORD…</div>;
  }

  const latest = bank.quarters[bank.quarters.length - 1];
  const latestShock = shock.quarters[shock.quarters.length - 1];

  const balanceSheetData = bank.quarters.map((q) => ({
    repdte: q.repdte,
    a: q.total_securities_usd,
    b: Math.max(q.total_assets_usd - q.total_securities_usd, 0),
  }));
  const depositMixData = bank.quarters.map((q) => ({
    repdte: q.repdte,
    a: q.uninsured_deposits_usd,
    b: q.insured_deposits_usd,
  }));

  return (
    <div className="page">
      <div className="bank-head">
        <div className="bank-id">
          <div className="bank-avatar">{bank.name.slice(0, 2)}</div>
          <div className="bank-name-block">
            <div className="nm">{bank.name}</div>
            <div className="sub">
              CERT #{bank.cert} · {bank.state} · latest report {fmtDate(latest.repdte)}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <StatusBadge status={bank.status} />
          <RiskTierBadge tier={latestShock.risk_tier} />
        </div>
      </div>

      {bank.status === "failed" && bank.failure_note && (
        <div className="failure-note">
          <span className="lbl">Failed {bank.failure_date}</span>
          {bank.failure_note}
        </div>
      )}

      <div className="card" style={{ marginTop: 18, marginBottom: 18 }}>
        <div className="card-head">
          <h2>Parallel Rate Shock</h2>
          <span className="hint">applied to {fmtQuarter(latest.repdte)} balance sheet</span>
        </div>
        <div className="card-body">
          <RateShockSlider bps={bps} onChange={setBps} />
        </div>
      </div>

      <div className="kpi-row">
        <div className="kpi-tile">
          <div className="kpi-label">Total assets</div>
          <div className="kpi-value">{fmtUsdCompact(latest.total_assets_usd)}</div>
          <div className="kpi-note">{fmtQuarter(latest.repdte)}</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Simulated MTM loss</div>
          <div className="kpi-value" style={{ color: "var(--t-elevated)" }}>{fmtUsdCompact(latestShock.mtm_loss_usd)}</div>
          <div className="kpi-note">at +{bps} bps, 4.0yr duration</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Capital hit</div>
          <div className="kpi-value">{fmtPct(Math.min(latestShock.capital_hit_ratio, 1.5))}</div>
          <div className="kpi-note">of equity capital{latestShock.capital_hit_ratio > 1.5 ? " (clipped)" : ""}</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Uninsured deposits</div>
          <div className="kpi-value">{fmtPct(latest.uninsured_deposit_ratio)}</div>
          <div className="kpi-note">of total deposits, FDIC estimate</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Risk score</div>
          <div className="kpi-value" style={{ color: "var(--accent-2)" }}>{latestShock.risk_score.toFixed(1)}</div>
          <div className="kpi-note">at +{bps} bps shock</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>Risk Score Trajectory</h2>
            <span className="hint">2021 Q1 – 2022 Q4, recomputed at +{bps} bps</span>
          </div>
          <div className="card-body">
            <RiskScoreTrajectoryChart
              series={[
                {
                  key: "score",
                  label: bank.name,
                  color: bank.status === "failed" ? "var(--t-critical)" : "var(--s-1)",
                  points: shock.quarters.map((q) => ({ repdte: q.repdte, risk_score: q.risk_score })),
                },
              ]}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Asset Composition</h2>
            <span className="hint">securities book vs. everything else</span>
          </div>
          <div className="card-body">
            <CompositionChart data={balanceSheetData} labelA="Securities (AFS+HTM)" labelB="Other assets" />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head">
          <h2>Deposit Mix</h2>
          <span className="hint">FDIC-estimated insured vs. uninsured deposits</span>
        </div>
        <div className="card-body">
          <CompositionChart data={depositMixData} labelA="Uninsured deposits" labelB="Insured deposits" />
        </div>
      </div>
    </div>
  );
}
