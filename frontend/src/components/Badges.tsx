import type { BankStatus, RiskTier } from "../types";
import { tierClass, TIER_LABEL } from "../format";

export function RiskTierBadge({ tier }: { tier: RiskTier }) {
  return <span className={tierClass(tier)}>{TIER_LABEL[tier]}</span>;
}

export function StatusBadge({ status }: { status: BankStatus }) {
  return <span className={`status-badge ${status}`}>{status === "failed" ? "Failed" : "Peer"}</span>;
}
