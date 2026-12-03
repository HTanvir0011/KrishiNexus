"""Observed-price evidence for a farmer's reply: what WFP recorded and what krishi-price-v1 expects next, when the
trained price model covers a staple related to the farmer's crop. Evidence only: it never changes a sell/store decision.
"""

from __future__ import annotations

from pydantic import BaseModel

from config import now_bdt
from mcp_servers import bd_geo
from mcp_servers.agri_weather_sar_mcp import to_bangla_digits
from mcp_servers.base import ToolExecutionError
from price_monitor import price_monitor
from schemas.mcp_models import Crop

# The model forecasts retail staples (coarse rice, wheat flour, lentils, palm oil); of the farmer's crops only Boro paddy
# has one, coarse rice: (series key prefix, the staple in Bangla).
STAPLE_FOR_CROP: dict[Crop, tuple[str, str]] = {Crop.BORO_RICE: ("rice_coarse", "মোটা চালের")}
# WFP keeps the six divisions of 2004: Rangpur (split from Rajshahi in 2010) and Mymensingh (from Dhaka in 2015) read their
# parent division's series, and the sentence names the division the price is for.
WFP_DIVISION: dict[str, str] = {"Chattogram": "Chittagong", "Barishal": "Barisal", "Rangpur": "Rajshahi", "Mymensingh": "Dhaka"}
DIVISION_BN: dict[str, str] = {"Barisal": "বরিশাল", "Chittagong": "চট্টগ্রাম", "Dhaka": "ঢাকা", "Khulna": "খুলনা",
                               "Rajshahi": "রাজশাহী", "Sylhet": "সিলেট"}
MONTH_BN = ("জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর",
            "ডিসেম্বর")


class PriceEvidence(BaseModel):
    staple: str                 # as in the WFP data, e.g. "Rice (coarse)"
    division: str
    unit: str
    last_month: str             # "2026-07"
    last_price_tk: float
    forecast_month: str
    forecast_price_tk: float
    forecast_month_is_past: bool = False  # the model's month is before this month (BDT): never word it as a future price
    change_pct: float           # forecast against the last observed month
    model: str                  # the model chosen on validation
    test_smape_pct: float       # that model's error on the held-out year
    naive_smape_pct: float      # "no change" on the same year
    source: str                 # dataset name and licence
    sentence_bn: str            # one Bangla sentence a farmer can hear


def _month_bn(month: str) -> str:
    year, number = month.split("-")
    return f"{MONTH_BN[int(number) - 1]} {to_bangla_digits(year)}"


def _bn(value: float) -> str:
    return to_bangla_digits(f"{value:.2f}")


def price_evidence(crop: Crop, district: str | None) -> PriceEvidence | None:
    """Evidence for `crop` in the division of `district`, or None when the trained model has no related staple, the
    district is unknown, or the forecast files are not installed."""
    if crop not in STAPLE_FOR_CROP or not district:
        return None
    staple, staple_bn = STAPLE_FOR_CROP[crop]
    try:
        division = bd_geo.district_by_name(bd_geo.resolve_upazila(district).district).division
        report = price_monitor(WFP_DIVISION.get(division, division))
    except (ToolExecutionError, ValueError):
        return None
    series = next((s for s in report.series if s.key.startswith(f"{staple}|")), None)
    if series is None or not series.forecast or report.test_mean_smape is None or report.source is None:
        return None
    ahead = series.forecast[-1]  # the furthest month the model reaches; the data end months before today, so name both
    past = ahead["month"] < now_bdt().strftime("%Y-%m")
    smape, naive = round(report.test_mean_smape["chosen"], 2), round(report.test_mean_smape["naive"], 2)
    verdict = "কম ছিল না, তাই এটা শুধু আভাস" if smape >= naive else "কম ছিল, তবু এটা আভাস মাত্র"
    sentence = (f"বিশ্ব খাদ্য কর্মসূচির (WFP) হিসাবে {DIVISION_BN[series.division]} বিভাগে {staple_bn} খুচরা দাম "
                f"{_month_bn(series.last_month)}-এ ছিল কেজিপ্রতি {_bn(series.last_price_tk)} টাকা, আর আমাদের দামের মডেল "
                f"{_month_bn(ahead['month'])}-এর জন্য প্রায় {_bn(ahead['price_tk'])} টাকা ধরেছে"
                + (" (সে মাস পেরিয়ে গেছে, কিন্তু তার আসল দাম এখনো আমাদের তথ্যে আসেনি)" if past else "")
                + f"; পরীক্ষার বছরে মডেলের গড় ভুল ({_bn(smape)}%) 'দাম বদলাবে না' ধরে নেওয়ার ভুলের ({_bn(naive)}%) "
                f"চেয়ে {verdict}।")
    return PriceEvidence(
        staple=series.staple, division=series.division, unit=series.unit, last_month=series.last_month,
        last_price_tk=series.last_price_tk, forecast_month=ahead["month"], forecast_price_tk=ahead["price_tk"],
        forecast_month_is_past=past,
        change_pct=round((ahead["price_tk"] / series.last_price_tk - 1) * 100, 1),
        model=f"krishi-price-v1 {report.model_chosen_on_validation}", test_smape_pct=smape, naive_smape_pct=naive,
        source=f"{report.source['name']}, licence {report.source['licence']}", sentence_bn=sentence)
