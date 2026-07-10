// Shared types for the Run Rate backend contract.

export type BankStatus = "failed" | "peer";
export type RiskTier = "stable" | "watch" | "elevated" | "critical";

export interface QuarterFinancials {
  repdte: string;
  total_assets_usd: number;
  total_deposits_usd: number;
  equity_capital_usd: number;
  total_securities_usd: number;
  insured_deposits_usd: number;
  uninsured_deposits_usd: number;
  net_income_usd: number;
  roa_pct: number | null;
  uninsured_deposit_ratio: number;
  default_shock_bps: number;
  default_mtm_loss_usd: number;
  default_capital_hit_ratio: number;
  default_risk_score: number;
  risk_tier: RiskTier;
}

export interface BankSummary {
  cert: number;
  name: string;
  status: BankStatus;
  state: string | null;
  failure_date: string | null;
  latest_repdte: string;
  latest_total_assets_usd: number;
  latest_uninsured_deposit_ratio: number;
  latest_risk_score: number;
  risk_tier: RiskTier;
}

export interface BankDetail extends BankSummary {
  failure_note: string | null;
  quarters: QuarterFinancials[];
}

export interface ShockQuarterPoint {
  repdte: string;
  mtm_loss_usd: number;
  capital_hit_ratio: number;
  post_shock_equity_usd: number;
  post_shock_equity_to_assets: number;
  uninsured_deposit_ratio: number;
  risk_score: number;
  risk_tier: RiskTier;
}

export interface ShockBankResult {
  cert: number;
  name: string;
  status: BankStatus;
  latest: ShockQuarterPoint;
}

export interface ShockResponse {
  bps_shock: number;
  duration_years_assumption: number;
  banks: ShockBankResult[];
}

export interface ShockSingleBankResponse {
  cert: number;
  name: string;
  status: BankStatus;
  bps_shock: number;
  duration_years_assumption: number;
  quarters: ShockQuarterPoint[];
}

export interface Methodology {
  duration_years_assumption: number;
  default_shock_bps: number;
  capital_hit_weight: number;
  uninsured_weight: number;
  capital_hit_clip: number;
  min_shock_bps: number;
  max_shock_bps: number;
  formula: string;
}

export interface MetaResponse {
  generated_utc: string;
  source: string;
  source_note: string;
  repdte_range: string[];
  quarters_per_bank: number;
  failed_bank_count: number;
  peer_bank_count: number;
  data_gaps: string[];
  warnings: string[];
  methodology: Methodology;
}

export interface HealthResponse {
  status: string;
  banks: number;
  failed_banks: number;
  peer_banks: number;
  generated_utc: string | null;
}
