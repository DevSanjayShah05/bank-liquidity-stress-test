"""
Run Rate -- duration-gap rate-shock simulator and composite liquidity-risk
score. Pure, deterministic math over already-fetched Call Report balance
sheet fields. No ML model, no black box: every number below is documented
and every weight is a plain constant you can read.

Two disclosed simplifying assumptions (see README Sec. 5 for full discussion):

1. DURATION_YEARS_ASSUMPTION -- the FDIC BankFind Suite's free API exposes a
   single combined "SC" (total securities) figure, not the AFS/HTM split
   that lives in Call Report Schedule RC-B (only available via the FFIEC
   CDR's structured XBRL, out of scope for this build). We apply the rate
   shock to the *entire* securities book, and assume a flat average modified
   duration of ~4 years across it -- a mid-range estimate for a typical
   bank bond portfolio (mortgage-backed + agency + municipal + Treasury
   mix), consistent with bank stress-test commentary during the 2022-23
   tightening cycle. Real portfolios have a duration *distribution*, not a
   single number -- this is a simplification, not a bank-reported fact.
2. Mark-to-market loss is treated as if fully recognized against equity
   capital in the stress scenario (i.e. as if the bank were forced to sell,
   the way SVB was on March 8, 2023) rather than sitting unrealized on an
   AFS/HTM balance sheet line under GAAP. That is the entire point of a
   stress test: it asks "what happens if this has to become real."
"""
from __future__ import annotations

from dataclasses import dataclass

# ---------------------------------------------------------------- constants

#: Assumed flat average modified duration (years) of a bank's securities
#: book, applied uniformly across all banks. Disclosed estimate -- see
#: module docstring and README Sec. 5.
DURATION_YEARS_ASSUMPTION = 4.0

#: Default parallel rate shock (basis points) used for the headline
#: leaderboard score and precomputed dataset. Roughly matches the Fed's
#: actual 2022 tightening pace, chosen as a realistic non-extreme scenario.
DEFAULT_SHOCK_BPS = 200

#: Composite score weights. Capital hit captures the duration-gap /
#: mark-to-market mechanism; uninsured deposit share captures the
#: run-risk / funding-stability mechanism. Both are real, disclosed FDIC
#: Call Report fields or derivations thereof -- not a trained/fit model.
CAPITAL_HIT_WEIGHT = 0.4
UNINSURED_WEIGHT = 0.6

#: The capital-hit ratio (simulated loss / equity capital) is clipped at
#: this multiple before being folded into the composite score, so a bank
#: whose simulated loss is, say, 4x its equity doesn't get an unbounded
#: score -- it's already unambiguously insolvent under the scenario at 1.5x.
CAPITAL_HIT_CLIP = 1.5

#: Shock range exposed by the interactive slider, in basis points.
MIN_SHOCK_BPS = 0
MAX_SHOCK_BPS = 400


@dataclass
class ShockResult:
    bps_shock: int
    duration_years: float
    mtm_loss_usd: float
    capital_hit_ratio: float
    post_shock_equity_usd: float
    post_shock_equity_to_assets: float
    uninsured_deposit_ratio: float
    risk_score: float


def simulate_mtm_loss(securities_usd: float, bps_shock: int, duration_years: float = DURATION_YEARS_ASSUMPTION) -> float:
    """Estimated dollar mark-to-market loss on the securities book under a
    parallel rate shock, using the standard first-order modified-duration
    approximation:

        delta_price / price  ~=  -duration * delta_yield

    This ignores convexity and assumes a uniform (parallel) shift across
    the whole curve -- a standard, disclosed simplification for a portfolio-
    level stress test, not a precise cash-flow / key-rate-duration model.
    """
    if securities_usd <= 0 or bps_shock <= 0:
        return 0.0
    return securities_usd * duration_years * (bps_shock / 10_000.0)


def compute_risk_score(
    *,
    total_securities_usd: float,
    equity_capital_usd: float,
    total_deposits_usd: float,
    uninsured_deposits_usd: float,
    total_assets_usd: float,
    bps_shock: int = DEFAULT_SHOCK_BPS,
    duration_years: float = DURATION_YEARS_ASSUMPTION,
) -> ShockResult:
    """Run the rate shock and fold it into the composite liquidity-risk score.

    risk_score = 100 * (0.4 * capital_hit_component + 0.6 * uninsured_component)

    - capital_hit_component = min(simulated_loss / equity_capital, 1.5) / 1.5
      -- how much of the bank's capital base the shock would wipe out,
      clipped at 150% (fully insolvent-and-then-some is fully insolvent).
    - uninsured_component = min(uninsured_deposits / total_deposits, 1.0)
      -- the share of the deposit base with no FDIC insurance backstop,
      i.e. depositors with the least reason to stay through a bad headline.

    A bank scores high when it combines *both* a securities book big enough
    (relative to its capital) to take a real capital hit AND a deposit base
    concentrated enough in uninsured money to actually run. Either alone is
    common and not necessarily dangerous; SVB, Signature, and First
    Republic all had both.
    """
    mtm_loss = simulate_mtm_loss(total_securities_usd, bps_shock, duration_years)
    capital_hit_ratio = (mtm_loss / equity_capital_usd) if equity_capital_usd > 0 else 0.0
    uninsured_ratio = (uninsured_deposits_usd / total_deposits_usd) if total_deposits_usd > 0 else 0.0

    capital_component = min(capital_hit_ratio, CAPITAL_HIT_CLIP) / CAPITAL_HIT_CLIP
    uninsured_component = min(uninsured_ratio, 1.0)

    score = 100.0 * (CAPITAL_HIT_WEIGHT * capital_component + UNINSURED_WEIGHT * uninsured_component)

    post_shock_equity = equity_capital_usd - mtm_loss
    post_shock_equity_to_assets = (post_shock_equity / total_assets_usd) if total_assets_usd > 0 else 0.0

    return ShockResult(
        bps_shock=bps_shock,
        duration_years=duration_years,
        mtm_loss_usd=mtm_loss,
        capital_hit_ratio=capital_hit_ratio,
        post_shock_equity_usd=post_shock_equity,
        post_shock_equity_to_assets=post_shock_equity_to_assets,
        uninsured_deposit_ratio=uninsured_ratio,
        risk_score=round(score, 2),
    )


def risk_tier(score: float) -> str:
    """Plain fixed thresholds, not a fitted classifier boundary."""
    if score >= 55:
        return "critical"
    if score >= 40:
        return "elevated"
    if score >= 25:
        return "watch"
    return "stable"
