"""Load the processed bank_financials.json dataset built by
scripts/refresh_data.py. The FastAPI app reads only this committed,
precomputed file at runtime -- it never calls the FDIC API live."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parents[2]  # backend/
DATA_PATH = BASE_DIR / "data" / "processed" / "bank_financials.json"


@lru_cache(maxsize=1)
def load_dataset() -> Dict[str, Any]:
    raw = json.loads(DATA_PATH.read_text())
    banks = {b["cert"]: b for b in raw["banks"]}
    return {"meta": raw["meta"], "banks": banks}


def list_banks() -> List[Dict[str, Any]]:
    return list(load_dataset()["banks"].values())


def get_bank(cert: int) -> Optional[Dict[str, Any]]:
    return load_dataset()["banks"].get(cert)


def get_meta() -> Dict[str, Any]:
    return load_dataset()["meta"]
