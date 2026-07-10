"""
Run Rate -- Bank Interest-Rate-Risk & Liquidity Stress-Test Simulator.

FastAPI service that serves real FDIC Call Report financials for the 3
banks that failed in the March-May 2023 regional banking crisis (Silicon
Valley Bank, Signature Bank, First Republic Bank) plus 14 healthy mid-size
regional bank peers, a duration-gap rate-shock simulator, and a transparent
composite liquidity-risk score -- validated by backtesting it against the
actual failures.
"""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .analytics import (
    CAPITAL_HIT_CLIP,
    CAPITAL_HIT_WEIGHT,
    DEFAULT_SHOCK_BPS,
    DURATION_YEARS_ASSUMPTION,
    MAX_SHOCK_BPS,
    MIN_SHOCK_BPS,
    UNINSURED_WEIGHT,
)
from .models.schemas import HealthResponse, Methodology, MetaResponse
from .routers import banks, simulate
from .services import data_loader

app = FastAPI(
    title="Run Rate API",
    description=(
        "Bank interest-rate-risk / liquidity stress-test simulator, built "
        "on real FDIC Call Report data and validated against the 2023 "
        "regional bank failures. Transparent formula-based risk scoring, "
        "not a black-box model -- see /api/meta for the full methodology."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(banks.router)
app.include_router(simulate.router)


@app.get("/api/health", response_model=HealthResponse, tags=["meta"])
def health():
    ds = data_loader.load_dataset()
    banks_list = list(ds["banks"].values())
    return HealthResponse(
        status="ok",
        banks=len(banks_list),
        failed_banks=sum(1 for b in banks_list if b["status"] == "failed"),
        peer_banks=sum(1 for b in banks_list if b["status"] == "peer"),
        generated_utc=ds["meta"].get("generated_utc"),
    )


@app.get("/api/meta", response_model=MetaResponse, tags=["meta"])
def meta():
    m = data_loader.get_meta()
    return MetaResponse(
        generated_utc=m["generated_utc"],
        source=m["source"],
        source_note=m["source_note"],
        repdte_range=m["repdte_range"],
        quarters_per_bank=m["quarters_per_bank"],
        failed_bank_count=m["failed_bank_count"],
        peer_bank_count=m["peer_bank_count"],
        data_gaps=m["data_gaps"],
        warnings=m["warnings"],
        methodology=Methodology(
            duration_years_assumption=DURATION_YEARS_ASSUMPTION,
            default_shock_bps=DEFAULT_SHOCK_BPS,
            capital_hit_weight=CAPITAL_HIT_WEIGHT,
            uninsured_weight=UNINSURED_WEIGHT,
            capital_hit_clip=CAPITAL_HIT_CLIP,
            min_shock_bps=MIN_SHOCK_BPS,
            max_shock_bps=MAX_SHOCK_BPS,
            formula=(
                "risk_score = 100 * (0.4 * min(mtm_loss / equity, 1.5) / 1.5 "
                "+ 0.6 * min(uninsured_deposits / total_deposits, 1.0)), "
                "where mtm_loss = total_securities * duration_years * (bps_shock / 10000)"
            ),
        ),
    )
