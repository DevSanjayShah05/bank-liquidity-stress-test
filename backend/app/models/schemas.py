"""Pydantic schemas for API responses."""
from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel


class QuarterFinancials(BaseModel):
    repdte: str
    total_assets_usd: float
    total_deposits_usd: float
    equity_capital_usd: float
    total_securities_usd: float
    insured_deposits_usd: float
    uninsured_deposits_usd: float
    net_income_usd: float
    roa_pct: Optional[float] = None
    uninsured_deposit_ratio: float
    default_shock_bps: int
    default_mtm_loss_usd: float
    default_capital_hit_ratio: float
    default_risk_score: float
    risk_tier: str


class BankSummary(BaseModel):
    cert: int
    name: str
    status: str  # "failed" | "peer"
    state: Optional[str] = None
    failure_date: Optional[str] = None
    latest_repdte: str
    latest_total_assets_usd: float
    latest_uninsured_deposit_ratio: float
    latest_risk_score: float
    risk_tier: str


class BankDetail(BankSummary):
    failure_note: Optional[str] = None
    quarters: List[QuarterFinancials]


class ShockQuarterPoint(BaseModel):
    repdte: str
    mtm_loss_usd: float
    capital_hit_ratio: float
    post_shock_equity_usd: float
    post_shock_equity_to_assets: float
    uninsured_deposit_ratio: float
    risk_score: float
    risk_tier: str


class ShockBankResult(BaseModel):
    cert: int
    name: str
    status: str
    latest: ShockQuarterPoint


class ShockResponse(BaseModel):
    bps_shock: int
    duration_years_assumption: float
    banks: List[ShockBankResult]


class ShockSingleBankResponse(BaseModel):
    cert: int
    name: str
    status: str
    bps_shock: int
    duration_years_assumption: float
    quarters: List[ShockQuarterPoint]


class Methodology(BaseModel):
    duration_years_assumption: float
    default_shock_bps: int
    capital_hit_weight: float
    uninsured_weight: float
    capital_hit_clip: float
    min_shock_bps: int
    max_shock_bps: int
    formula: str


class MetaResponse(BaseModel):
    generated_utc: str
    source: str
    source_note: str
    repdte_range: List[str]
    quarters_per_bank: int
    failed_bank_count: int
    peer_bank_count: int
    data_gaps: List[str]
    warnings: List[str]
    methodology: Methodology


class HealthResponse(BaseModel):
    status: str
    banks: int
    failed_banks: int
    peer_banks: int
    generated_utc: Optional[str] = None
