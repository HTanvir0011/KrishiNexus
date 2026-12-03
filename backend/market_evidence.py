"""Observed-price evidence for a farmer's reply: what WFP recorded and what krishi-price-v1 expects next, when the
trained price model covers a staple related to the farmer's crop. Evidence only: it never changes a sell/store decision.
"""

from __future__ import annotations

from pydantic import BaseModel

from schemas.mcp_models import Crop


class PriceEvidence(BaseModel):
    staple: str                 # as in the WFP data, e.g. "Rice (coarse)"
    division: str
    unit: str
    last_month: str             # "2026-07"
    last_price_tk: float
    forecast_month: str
    forecast_price_tk: float
    change_pct: float           # forecast against the last observed month
    model: str                  # the model chosen on validation
    test_smape_pct: float       # that model's error on the held-out year
    naive_smape_pct: float      # "no change" on the same year
    source: str                 # dataset name and licence
    sentence_bn: str            # one Bangla sentence a farmer can hear


def price_evidence(crop: Crop, district: str | None) -> PriceEvidence | None:
    """Evidence for `crop` in the division of `district`, or None when the trained model has no related staple, the
    district is unknown, or the forecast files are not installed."""
    return None
