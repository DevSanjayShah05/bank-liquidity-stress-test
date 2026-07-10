"""
Run Rate -- data refresh script.

Pulls real quarterly Call Report financials for the bank universe defined
in bank_universe.py from the free, public FDIC BankFind Suite API
(https://api.fdic.gov/banks/financials -- the API's own redirect target for
the documented banks.data.fdic.gov host; no API key required), caches the
raw per-bank JSON under backend/data/cache/ (gitignored, re-derivable), and
writes the small committed dataset the running app actually reads:

    backend/data/processed/bank_financials.json

This script is the ONLY thing in this project that talks to the FDIC API.
The FastAPI app never calls it live on a user request -- run this script
to refresh the data, then restart/reload the app.

Usage:
    cd backend
    python scripts/refresh_data.py
"""
from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.analytics import (  # noqa: E402
    DEFAULT_SHOCK_BPS,
    DURATION_YEARS_ASSUMPTION,
    compute_risk_score,
)
from scripts.bank_universe import (  # noqa: E402
    ALL_BANKS,
    FAILED_BANKS,
    FIELDS,
    PEER_BANKS,
    REPDTE_END,
    REPDTE_START,
)

BASE_DIR = Path(__file__).resolve().parents[1]
CACHE_DIR = BASE_DIR / "data" / "cache"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
OUT_PATH = PROCESSED_DIR / "bank_financials.json"

FDIC_FINANCIALS_URL = "https://api.fdic.gov/banks/financials"

FAILED_CERTS = {b["cert"] for b in FAILED_BANKS}
FAILED_LOOKUP = {b["cert"]: b for b in FAILED_BANKS}
PEER_LOOKUP = {b["cert"]: b for b in PEER_BANKS}


def fetch_bank_quarters(cert: int, retries: int = 4) -> list[dict]:
    """Fetch every quarterly Call Report record for one CERT in the
    configured date window, in ascending date order."""
    filters = f"CERT:{cert} AND REPDTE:[{REPDTE_START} TO {REPDTE_END}]"
    params = {
        "filters": filters,
        "fields": FIELDS,
        "sort_by": "REPDTE",
        "sort_order": "ASC",
        "format": "json",
        "limit": "20",
    }
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            resp = requests.get(
                FDIC_FINANCIALS_URL,
                params=params,
                headers={"User-Agent": "run-rate-portfolio-project/1.0"},
                timeout=30,
            )
            resp.raise_for_status()
            payload = resp.json()
            return [row["data"] for row in payload.get("data", [])]
        except (requests.RequestException, ValueError) as exc:
            last_err = exc
            wait = 2 * attempt
            print(f"  [retry {attempt}/{retries}] CERT {cert} fetch failed ({exc}); waiting {wait}s")
            time.sleep(wait)
    raise RuntimeError(f"Failed to fetch CERT {cert} after {retries} attempts: {last_err}")


def to_usd(thousands_value) -> float:
    """FDIC Call Report dollar fields are reported in thousands of dollars."""
    if thousands_value is None:
        return 0.0
    return float(thousands_value) * 1000.0


def repdte_to_iso(repdte: str) -> str:
    return f"{repdte[0:4]}-{repdte[4:6]}-{repdte[6:8]}"


def build_bank_record(cert: int, meta: dict, quarters_raw: list[dict]) -> dict:
    status = "failed" if cert in FAILED_CERTS else "peer"
    quarters = []
    for row in quarters_raw:
        total_assets = to_usd(row.get("ASSET"))
        total_deposits = to_usd(row.get("DEP"))
        equity_capital = to_usd(row.get("EQ"))
        total_securities = to_usd(row.get("SC"))
        insured_deposits = to_usd(row.get("DEPINS"))
        uninsured_deposits = to_usd(row.get("DEPUNINS"))
        net_income = to_usd(row.get("NETINC"))

        shock = compute_risk_score(
            total_securities_usd=total_securities,
            equity_capital_usd=equity_capital,
            total_deposits_usd=total_deposits,
            uninsured_deposits_usd=uninsured_deposits,
            total_assets_usd=total_assets,
            bps_shock=DEFAULT_SHOCK_BPS,
            duration_years=DURATION_YEARS_ASSUMPTION,
        )

        quarters.append({
            "repdte": repdte_to_iso(row["REPDTE"]),
            "total_assets_usd": total_assets,
            "total_deposits_usd": total_deposits,
            "equity_capital_usd": equity_capital,
            "total_securities_usd": total_securities,
            "insured_deposits_usd": insured_deposits,
            "uninsured_deposits_usd": uninsured_deposits,
            "net_income_usd": net_income,
            "roa_pct": row.get("ROA"),
            "uninsured_deposit_ratio": round(shock.uninsured_deposit_ratio, 4),
            "default_shock_bps": DEFAULT_SHOCK_BPS,
            "default_mtm_loss_usd": round(shock.mtm_loss_usd, 2),
            "default_capital_hit_ratio": round(shock.capital_hit_ratio, 4),
            "default_risk_score": shock.risk_score,
        })

    return {
        "cert": cert,
        "name": row.get("NAME") if quarters_raw else meta["name"],
        "status": status,
        "state": meta.get("state"),
        "failure_date": FAILED_LOOKUP.get(cert, {}).get("failure_date"),
        "failure_note": FAILED_LOOKUP.get(cert, {}).get("failure_note"),
        "quarters": quarters,
    }


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    warnings: list[str] = []
    bank_records = []

    for bank in ALL_BANKS:
        cert = bank["cert"]
        cache_path = CACHE_DIR / f"CERT_{cert}.json"
        print(f"Fetching CERT {cert} ({bank['name']}) ...")
        quarters_raw = fetch_bank_quarters(cert)
        cache_path.write_text(json.dumps(quarters_raw, indent=2))

        if len(quarters_raw) < 8:
            msg = f"CERT {cert} ({bank['name']}): only {len(quarters_raw)}/8 expected quarters returned by FDIC API"
            print(f"  WARNING: {msg}")
            warnings.append(msg)
        if not quarters_raw:
            warnings.append(f"CERT {cert} ({bank['name']}): no data returned, skipping bank")
            continue

        bank_records.append(build_bank_record(cert, bank, quarters_raw))
        time.sleep(0.15)  # polite pacing against the free public API

    dataset = {
        "meta": {
            "generated_utc": datetime.now(timezone.utc).isoformat(),
            "source": "FDIC BankFind Suite API (https://api.fdic.gov/banks/financials, formerly banks.data.fdic.gov)",
            "source_note": (
                "Free, public, no API key required. Fields pulled: ASSET "
                "(total assets), DEP (total deposits), EQ (equity capital), "
                "SC (total securities, AFS+HTM combined), DEPINS/DEPUNINS "
                "(FDIC's own estimated insured/uninsured deposit split), "
                "NETINC and ROA. All figures are as reported in each bank's "
                "quarterly Call Report / Uniform Bank Performance Report."
            ),
            "repdte_range": [repdte_to_iso(REPDTE_START), repdte_to_iso(REPDTE_END)],
            "quarters_per_bank": 8,
            "failed_bank_count": len(FAILED_BANKS),
            "peer_bank_count": len(PEER_BANKS),
            "duration_years_assumption": DURATION_YEARS_ASSUMPTION,
            "default_shock_bps": DEFAULT_SHOCK_BPS,
            "data_gaps": [
                (
                    "AFS/HTM split unavailable: the free FDIC BankFind API "
                    "exposes a single combined 'SC' total-securities field, "
                    "not the AFS/HTM breakdown in Call Report Schedule RC-B "
                    "(that detail lives only in the FFIEC CDR's structured "
                    "XBRL feed, out of scope for this build). The rate-shock "
                    "simulation is applied to the full securities book as "
                    "the closest available proxy, which means the simulated "
                    "mark-to-market loss is an upper-bound estimate on the "
                    "combined AFS+HTM book, not an AFS-only figure."
                ),
                (
                    "Securities duration is a single disclosed assumption "
                    "(4.0 years average modified duration), applied "
                    "uniformly to every bank, not each bank's actual "
                    "portfolio cash-flow duration. See app/analytics.py."
                ),
                (
                    "DEPINS/DEPUNINS are the FDIC's own estimation "
                    "methodology for the insured/uninsured deposit split "
                    "(not each bank's own disclosed figure), computed from "
                    "account-level FDIC insurance rules applied to Call "
                    "Report deposit categories. This is the standard public "
                    "source for this figure and is what the FDIC itself "
                    "uses in its Quarterly Banking Profile."
                ),
            ],
            "warnings": warnings,
        },
        "banks": bank_records,
    }

    OUT_PATH.write_text(json.dumps(dataset, indent=2))
    print(f"\nWrote {OUT_PATH} ({len(bank_records)} banks, {sum(len(b['quarters']) for b in bank_records)} bank-quarters)")
    if warnings:
        print(f"\n{len(warnings)} warning(s) recorded in meta.warnings:")
        for w in warnings:
            print(f"  - {w}")


if __name__ == "__main__":
    main()
