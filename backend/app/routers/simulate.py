"""Live rate-shock simulation endpoints.

These recompute the duration-gap mark-to-market loss and composite risk
score for a user-chosen basis-point shock, on demand. This is pure math
over the already-fetched, committed dataset (data/processed/bank_financials.json)
-- it never calls the FDIC API. Safe to hit on every slider drag."""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, HTTPException, Query

from ..analytics import (
    DURATION_YEARS_ASSUMPTION,
    MAX_SHOCK_BPS,
    MIN_SHOCK_BPS,
    compute_risk_score,
    risk_tier,
)
from ..models.schemas import (
    ShockBankResult,
    ShockQuarterPoint,
    ShockResponse,
    ShockSingleBankResponse,
)
from ..services import data_loader

router = APIRouter(prefix="/api/simulate", tags=["simulate"])


def _shock_point(q: dict, bps: int, duration_years: float) -> ShockQuarterPoint:
    result = compute_risk_score(
        total_securities_usd=q["total_securities_usd"],
        equity_capital_usd=q["equity_capital_usd"],
        total_deposits_usd=q["total_deposits_usd"],
        uninsured_deposits_usd=q["uninsured_deposits_usd"],
        total_assets_usd=q["total_assets_usd"],
        bps_shock=bps,
        duration_years=duration_years,
    )
    return ShockQuarterPoint(
        repdte=q["repdte"],
        mtm_loss_usd=round(result.mtm_loss_usd, 2),
        capital_hit_ratio=round(result.capital_hit_ratio, 4),
        post_shock_equity_usd=round(result.post_shock_equity_usd, 2),
        post_shock_equity_to_assets=round(result.post_shock_equity_to_assets, 4),
        uninsured_deposit_ratio=round(result.uninsured_deposit_ratio, 4),
        risk_score=result.risk_score,
        risk_tier=risk_tier(result.risk_score),
    )


def _validate_bps(bps: int) -> int:
    if bps < MIN_SHOCK_BPS or bps > MAX_SHOCK_BPS:
        raise HTTPException(
            status_code=422,
            detail=f"bps_shock must be between {MIN_SHOCK_BPS} and {MAX_SHOCK_BPS}",
        )
    return bps


@router.get("", response_model=ShockResponse)
def simulate_all(
    bps: int = Query(200, description="Parallel rate shock in basis points"),
    duration_years: float = Query(DURATION_YEARS_ASSUMPTION, description="Assumed average securities duration in years"),
):
    """Recompute every bank's latest-quarter (2022 Q4) risk score under a
    user-chosen shock. Drives the leaderboard + slider on the frontend."""
    _validate_bps(bps)
    banks = data_loader.list_banks()
    results = []
    for b in banks:
        latest = b["quarters"][-1]
        point = _shock_point(latest, bps, duration_years)
        results.append(ShockBankResult(cert=b["cert"], name=b["name"], status=b["status"], latest=point))
    results.sort(key=lambda r: r.latest.risk_score, reverse=True)
    return ShockResponse(bps_shock=bps, duration_years_assumption=duration_years, banks=results)


@router.get("/{cert}", response_model=ShockSingleBankResponse)
def simulate_bank(
    cert: int,
    bps: int = Query(200, description="Parallel rate shock in basis points"),
    duration_years: float = Query(DURATION_YEARS_ASSUMPTION, description="Assumed average securities duration in years"),
):
    """Recompute one bank's full quarterly trajectory under a user-chosen
    shock -- powers the per-bank case-study trajectory chart."""
    _validate_bps(bps)
    b = data_loader.get_bank(cert)
    if b is None:
        raise HTTPException(status_code=404, detail=f"Unknown bank CERT '{cert}'")
    quarters = [_shock_point(q, bps, duration_years) for q in b["quarters"]]
    return ShockSingleBankResponse(
        cert=b["cert"],
        name=b["name"],
        status=b["status"],
        bps_shock=bps,
        duration_years_assumption=duration_years,
        quarters=quarters,
    )
