import type { RiskTier } from "./types";

export function fmtUsdCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

export function fmtPct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "2-digit" });
}

export function fmtQuarter(iso: string): string {
  const [y, m] = iso.split("-");
  const q = Math.ceil(Number(m) / 3);
  return `${y} Q${q}`;
}

export const TIER_LABEL: Record<RiskTier, string> = {
  stable: "Stable",
  watch: "Watch",
  elevated: "Elevated",
  critical: "Critical",
};

export function tierClass(tier: RiskTier): string {
  return `tier-badge tier-${tier}`;
}

export function tierColorVar(tier: RiskTier): string {
  return `var(--t-${tier})`;
}
