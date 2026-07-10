"""Bank leaderboard and detail endpoints, served from the precomputed
dataset (default 200bps shock scenario baked in at data-refresh time)."""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, HTTPException

from ..analytics import risk_tier
from ..models.schemas import BankDetail, BankSummary, QuarterFinancials
from ..services import data_loader

router = APIRouter(prefix="/api/banks", tags=["banks"])


def _quarter(q: dict) -> QuarterFinancials:
    return QuarterFinancials(**q, risk_tier=risk_tier(q["default_risk_score"]))


def _summary(b: dict) -> BankSummary:
    latest = b["quarters"][-1]
    return BankSummary(
        cert=b["cert"],
        name=b["name"],
        status=b["status"],
        state=b.get("state"),
        failure_date=b.get("failure_date"),
        latest_repdte=latest["repdte"],
        latest_total_assets_usd=latest["total_assets_usd"],
        latest_uninsured_deposit_ratio=latest["uninsured_deposit_ratio"],
        latest_risk_score=latest["default_risk_score"],
        risk_tier=risk_tier(latest["default_risk_score"]),
    )


@router.get("", response_model=List[BankSummary])
def list_all(status: str | None = None):
    """Leaderboard: every bank's latest-quarter (2022 Q4) risk score at the
    default 200bps shock, sorted highest risk first. Pass ?status=failed or
    ?status=peer to filter."""
    banks = data_loader.list_banks()
    if status:
        banks = [b for b in banks if b["status"] == status]
    summaries = [_summary(b) for b in banks]
    summaries.sort(key=lambda s: s.latest_risk_score, reverse=True)
    return summaries


@router.get("/{cert}", response_model=BankDetail)
def bank_detail(cert: int):
    """Full quarterly history (8 quarters, 2021 Q1 - 2022 Q4) for one bank,
    each quarter carrying its own default-shock risk score."""
    b = data_loader.get_bank(cert)
    if b is None:
        raise HTTPException(status_code=404, detail=f"Unknown bank CERT '{cert}'")
    summary = _summary(b)
    return BankDetail(
        **summary.model_dump(),
        failure_note=b.get("failure_note"),
        quarters=[_quarter(q) for q in b["quarters"]],
    )
