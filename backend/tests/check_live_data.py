"""Self-check for the live data and evidence (workstream B4): the GloFAS river tool (its parser on a recorded Flood API
answer, a live call when the API answers, no numbers offline or after a timeout), the river as flood evidence that changes
no flood or credit number, the ET0 irrigation hint, the 14-tool count and the WFP price evidence.
Run from backend/:  .venv/Scripts/python -m tests.check_live_data   (offline, the live part is skipped and says so)"""

import asyncio
import json
import statistics
import time
from datetime import date, timedelta

import httpx
from starlette.testclient import TestClient

from agents.climate_credit_agent import run as climate_run
from agents.state import ClimateCreditReport, KrishiAgentState
from agents.tracing import TraceBroadcaster, TraceRecorder
from config import now_bdt
from main import app
from market_evidence import price_evidence
from mcp_servers import agri_weather_sar_mcp as weather
from mcp_servers import bd_geo
from mcp_servers.registry import GATEWAY, tools_listing
from price_monitor import PRICE_DIR
from schemas.mcp_models import Crop, GetWeatherByDatetimeRangeInput, RiverDataSource, RiverSignal

TOOL = "get_river_discharge_forecast"
JAMALGANJ = {"latitude": 24.9667, "longitude": 91.2333}
# A real Flood API answer for that point, read on 3 Dec 2026 (past_days=30, forecast_days=8, timezone Asia/Dhaka).
FLOW = [479.84, 472.15, 464.59, 457.14, 449.82, 443.63, 436.52, 430.52, 424.6, 418.76, 413.0, 409.2, 403.58, 398.02, 393.46,
        388.05, 382.71, 378.31, 373.11, 369.68, 365.44, 362.08, 369.68, 362.08, 357.92, 351.37, 345.74, 340.98, 336.29, 331.66,
        327.85, 324.09, 320.37, 316.69, 313.05, 310.17, 306.61, 303.79]
MEAN = [479.84, 472.15, 464.59, 457.14, 449.82, 443.63, 436.52, 430.52, 424.6, 418.76, 413.0, 409.2, 403.58, 398.03, 393.31,
        388.04, 382.71, 378.32, 373.5, 370.33, 365.32, 362.9, 369.45, 362.08, 357.92, 351.37, 345.74, 340.98, 336.29, 331.66,
        327.85, 324.09, 320.37, 316.69, 313.05, 310.17, 306.61, 303.65]
HIGH = [479.84, 472.15, 464.59, 457.14, 449.82, 443.63, 436.52, 430.52, 424.6, 418.76, 413.0, 409.2, 403.58, 398.02, 393.46,
        388.05, 382.71, 378.31, 374.84, 371.39, 366.28, 372.25, 370.54, 362.08, 357.92, 351.37, 345.74, 340.98, 336.29, 331.66,
        327.85, 324.09, 320.37, 316.69, 313.05, 310.17, 306.61, 304.49]
RECORDED = {"latitude": 24.975006, "longitude": 91.225006,
            "daily": {"time": [(date(2026, 11, 3) + timedelta(days=i)).isoformat() for i in range(38)],
                      "river_discharge": FLOW, "river_discharge_mean": MEAN, "river_discharge_max": HIGH}}
NUMBERS = ("grid_latitude", "grid_longitude", "discharge_m3s", "trend_7d_pct", "median_30d_m3s", "ratio_to_30d_median",
           "forecast_peak_m3s", "forecast_peak_date", "forecast_peak_ensemble_max_m3s")


def recorded_with(**daily: object) -> dict:
    return {**RECORDED, "daily": {**RECORDED["daily"], **daily}}


async def river(blackout: bool = False, **point: float) -> dict:
    token = weather.NETWORK_BLACKOUT.set(blackout)
    try:
        result = await GATEWAY.call_tool(TOOL, point or JAMALGANJ)   # validates the reply against the output model
    finally:
        weather.NETWORK_BLACKOUT.reset(token)
    assert not result["isError"], result
    return result["structuredContent"]


async def climate(upazila: str, blackout: bool = True) -> tuple[ClimateCreditReport, list[str]]:
    state = KrishiAgentState(session_id="CHECK-B4", farmer_id="CHECK-B4-01", raw_query_bangla="check", crop=Crop.BORO_RICE,
                             district=bd_geo.resolve_upazila(upazila).district, upazila=upazila, quantity_kg=2000,
                             sar_backscatter_override_db=-19.5)
    token = weather.NETWORK_BLACKOUT.set(blackout)
    try:
        update = await climate_run(state, TraceRecorder(state.session_id, TraceBroadcaster()))
    finally:
        weather.NETWORK_BLACKOUT.reset(token)
    return update["climate_credit_report"], [e.tool_name for e in update["trace_events"] if e.tool_name]


def flood_api_reachable() -> bool:
    try:
        return httpx.get(weather.OPEN_METEO_FLOOD_URL, params={**JAMALGANJ, "daily": "river_discharge"}, timeout=4).is_success
    except httpx.HTTPError:
        return False


async def offline_checks() -> None:
    # The parser, on a real answer: every figure recomputed here independently.
    reading = weather._river_reading(RECORDED)
    assert reading is not None
    median = statistics.median(FLOW[:30])
    assert reading["discharge_date"] == date(2026, 12, 3) and reading["discharge_m3s"] == FLOW[30] == 327.85, reading
    assert reading["trend_7d_pct"] == round((FLOW[30] / FLOW[23] - 1) * 100, 1) == -9.5, reading["trend_7d_pct"]
    assert reading["median_30d_m3s"] == round(median, 2) and reading["ratio_to_30d_median"] == round(FLOW[30] / median, 2) == 0.84
    assert (reading["forecast_peak_m3s"], reading["forecast_peak_date"]) == (max(FLOW[31:]), date(2026, 12, 4))
    assert reading["forecast_peak_ensemble_max_m3s"] == max(HIGH[31:])
    assert len(reading["daily"]) == 38 and sum(d.forecast for d in reading["daily"]) == 7
    # A series that cannot carry the figures gives no reading, never a guess.
    for broken in (recorded_with(river_discharge=FLOW[:-1]), recorded_with(river_discharge=[0.0] * 38),
                   recorded_with(river_discharge=[None] * 38), {}):
        assert weather._river_reading(broken) is None

    real_flood_api, real_open_meteo, real_timeout = weather._flood_api, weather._open_meteo, weather.RIVER_TIMEOUT_SECONDS

    async def recorded_flood_api(lat: float, lon: float) -> tuple[dict, object]:
        return answer, now_bdt()

    try:
        weather._flood_api = recorded_flood_api
        answer = RECORDED
        live = await river()
        assert live["data_source"] == RiverDataSource.OPEN_METEO_GLOFAS_LIVE and live["discharge_m3s"] == 327.85, live
        assert "not a gauge reading" in live["note"] and "danger level" in live["note"], live["note"]
        signal = weather.river_signal(weather.GetRiverDischargeForecastOutput.model_validate(live), "Jamalganj, Sunamganj")
        assert signal is not None and signal.forecast_peak_date == date(2026, 12, 4) and "Jamalganj" in signal.note
        for answer in ({"daily": RECORDED["daily"]}, recorded_with(river_discharge=[0.0] * 38)):  # no cell; a dry bed
            empty = await river()
            assert empty["data_source"] == RiverDataSource.UNAVAILABLE and all(empty[k] is None for k in NUMBERS), empty

        # Offline: no numbers, not even from the cache; online the cache answers without a call.
        weather._flood_api = real_flood_api
        weather._RIVER_CACHE.clear()
        weather._RIVER_CACHE[(24.9667, 91.2333)] = (time.monotonic() + 3_600, now_bdt(), RECORDED)
        dark = await river(blackout=True)
        assert dark["data_source"] == RiverDataSource.UNAVAILABLE and all(dark[k] is None for k in NUMBERS), dark
        assert weather.river_signal(weather.GetRiverDischargeForecastOutput.model_validate(dark), "x") is None
        assert (await river())["discharge_m3s"] == 327.85

        # A Flood API that does not answer costs the farmer at most the timeout once, then nothing while it is retried later.
        calls: list[str | None] = []

        async def hanging_open_meteo(params: dict, url: str | None = None) -> dict | None:
            calls.append(url)
            await asyncio.sleep(5)
            return None

        weather._open_meteo, weather.RIVER_TIMEOUT_SECONDS = hanging_open_meteo, 0.3
        started = time.perf_counter()
        first, second = await river(latitude=23.5, longitude=90.5), await river(latitude=23.5, longitude=90.5)
        assert time.perf_counter() - started < 1.5 and len(calls) == 1, (time.perf_counter() - started, calls)
        assert first["data_source"] == second["data_source"] == RiverDataSource.UNAVAILABLE

        async def instant_open_meteo(params: dict, url: str | None = None) -> dict | None:
            return RECORDED

        weather._open_meteo = instant_open_meteo   # any coordinate can be asked for: the cache stays bounded
        for i in range(weather.RIVER_CACHE_MAX + 20):
            await weather._flood_api(21.0 + i / 1000, 90.0)
        assert len(weather._RIVER_CACHE) == weather.RIVER_CACHE_MAX, len(weather._RIVER_CACHE)

        # The river is evidence only: with or without it, every number of the climate report is the same.
        for _ in range(2):  # the climatology fallback changes on the hour: compare two runs within one hour
            hour = now_bdt().strftime("%Y%m%d%H")
            weather._flood_api, answer = recorded_flood_api, RECORDED
            with_river, tools = await climate("Tahirpur")
            weather._flood_api = real_flood_api
            without, _ = await climate("Tahirpur")
            if now_bdt().strftime("%Y%m%d%H") == hour:
                break
    finally:
        weather._flood_api, weather._open_meteo, weather.RIVER_TIMEOUT_SECONDS = real_flood_api, real_open_meteo, real_timeout
        weather._RIVER_CACHE.clear()
    assert isinstance(with_river, ClimateCreditReport) and isinstance(with_river.river, RiverSignal), with_river
    assert with_river.river.discharge_m3s == 327.85 and "Jamalganj, Sunamganj" in with_river.river.note
    assert getattr(without, "river", "missing") is None and TOOL in tools
    assert with_river.model_dump(exclude={"river"}) == without.model_dump(exclude={"river"})
    inland, inland_tools = await climate("Bogura Sadar")
    assert inland.river is None and TOOL not in inland_tools and not inland.flood_applicable

    # ET0 is never estimated: the climatology fallback leaves it empty.
    today = now_bdt().date()
    token = weather.NETWORK_BLACKOUT.set(True)
    try:
        offline = await weather.get_weather_by_datetime_range(GetWeatherByDatetimeRangeInput(
            latitude=24.8466, longitude=89.3776, start_date=today, end_date=today + timedelta(days=2)))
    finally:
        weather.NETWORK_BLACKOUT.reset(token)
    assert offline.total_reference_et0_mm is None and all(d.reference_et0_mm is None for d in offline.daily)


async def live_checks() -> None:
    weather._RIVER_CACHE.clear()
    today = now_bdt().date()
    started = time.perf_counter()
    live = await river()
    took = time.perf_counter() - started
    assert live["data_source"] == RiverDataSource.OPEN_METEO_GLOFAS_LIVE, live
    assert took < weather.RIVER_TIMEOUT_SECONDS + 0.5, took
    assert live["discharge_date"] == today.isoformat() and len(live["daily"]) == 38 and live["discharge_m3s"] > 0, live
    assert today < date.fromisoformat(live["forecast_peak_date"]) <= today + timedelta(days=7), live["forecast_peak_date"]
    assert abs(live["ratio_to_30d_median"] - live["discharge_m3s"] / live["median_30d_m3s"]) < 0.006, live
    again = await river()
    assert again["fetched_at"] == live["fetched_at"], "the second call must come from the cache"
    report, _ = await climate("Tahirpur", blackout=False)
    assert report.river is not None and report.river.data_source is RiverDataSource.OPEN_METEO_GLOFAS_LIVE, report.river
    print(f"live river: Jamalganj cell {live['discharge_m3s']} m3/s on {live['discharge_date']}, {live['trend_7d_pct']:+}% in 7 "
          f"days, {live['ratio_to_30d_median']}x its 30-day median, peak {live['forecast_peak_m3s']} on "
          f"{live['forecast_peak_date']} ({took * 1000:.0f} ms)")
    week = await weather.get_weather_by_datetime_range(GetWeatherByDatetimeRangeInput(
        latitude=24.8466, longitude=89.3776, start_date=today, end_date=today + timedelta(days=2)))
    if week.data_source is weather.WeatherDataSource.OPEN_METEO_LIVE:
        et0 = [d.reference_et0_mm for d in week.daily]
        assert all(v is not None and v >= 0 for v in et0) and week.total_reference_et0_mm == round(sum(et0), 1), et0
        print(f"live ET0: Bogura {et0} mm, {week.total_reference_et0_mm} mm over 3 days")


def price_checks() -> None:
    forecasts = json.loads((PRICE_DIR / "price_forecasts.json").read_text(encoding="utf-8"))
    report = json.loads((PRICE_DIR / "price_eval_report.json").read_text(encoding="utf-8"))
    sylhet = next(s for s in forecasts["series"] if s["key"] == "rice_coarse|Sylhet")
    ev = price_evidence(Crop.BORO_RICE, "Sunamganj")
    assert ev is not None and (ev.staple, ev.division, ev.unit) == ("Rice (coarse)", "Sylhet", "KG"), ev
    assert (ev.last_month, ev.last_price_tk) == (sylhet["last_month"], sylhet["last_price_tk"]), ev
    assert (ev.forecast_month, ev.forecast_price_tk) == (sylhet["forecast"][-1]["month"], sylhet["forecast"][-1]["price_tk"]), ev
    assert ev.change_pct == round((ev.forecast_price_tk / ev.last_price_tk - 1) * 100, 1)
    test = report["mean_smape"]["test"]
    assert ev.test_smape_pct == round(test[report["chosen_on_validation"]], 2) == 2.75, ev.test_smape_pct
    assert ev.naive_smape_pct == round(test["naive"], 2) == 2.64, ev.naive_smape_pct
    for words in ("সিলেট বিভাগে", "মোটা চালের খুচরা দাম", "জুলাই ২০২৬", "অক্টোবর ২০২৬", "২.৭৫%", "২.৬৪%", "কম ছিল না", "আভাস"):
        assert words in ev.sentence_bn, (words, ev.sentence_bn)
    assert price_evidence(Crop.CARDINAL_POTATO, "Bogura") is None and price_evidence(Crop.GREEN_CHILI, "Sunamganj") is None
    assert price_evidence(Crop.BORO_RICE, None) is None and price_evidence(Crop.BORO_RICE, "Atlantis") is None
    assert price_evidence(Crop.BORO_RICE, "Netrokona").division == "Dhaka"   # Mymensingh reads its parent division
    assert all(price_evidence(Crop.BORO_RICE, d.name) is not None for d in bd_geo.DISTRICTS)


# The tool count, the contracts the frontend reads, and /health.
assert GATEWAY.tool_count == 14 and tools_listing().count == 14, GATEWAY.tool_count
descriptor = next(t for t in tools_listing().tools if t.name == TOOL)
assert descriptor.server == "agri-weather-sar-mcp" and descriptor.annotations["openWorldHint"] and descriptor.annotations["readOnlyHint"]
assert {"discharge_m3s", "ratio_to_30d_median", "forecast_peak_date", "data_source", "note"} <= set(descriptor.outputSchema["properties"])
assert set(RiverSignal.model_fields) == {"discharge_m3s", "trend_7d_pct", "forecast_peak_m3s", "forecast_peak_date",
                                         "ratio_to_30d_median", "data_source", "note"}
assert TestClient(app).get("/health").json()["tools"] == 14

asyncio.run(offline_checks())
price_checks()
if flood_api_reachable():
    asyncio.run(live_checks())
else:
    print("offline: the Open-Meteo Flood API is unreachable, live checks skipped")
print("live data: all checks passed")
