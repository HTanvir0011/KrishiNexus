"""Self-check for the answer engine (agents/answer_engine.py): the advisor model only words what the agents decided, and
its text reaches a farmer only when its numbers, its decision and its language pass the guard.
Run from backend/:  .venv/Scripts/python -m tests.check_answer   (the writer is a stub; one live call if Ollama runs here)"""

import asyncio
import json
import re
import time

import httpx
from starlette.testclient import TestClient

from agents import answer_engine as ae
from agents import supervisor
from agents.state import KrishiAgentState
from config import settings
from edge_node import model_server, model_status, ollama_local
from edge_node.bangla_voice import VOICE_PIPELINE, VOICE_PRESETS
from edge_node.ollama_local import EDGE_ENGINE, LocalInferenceRequest, Runtime, RuntimeStatus
from main import app
from mcp_servers.agri_weather_sar_mcp import NETWORK_BLACKOUT
from schemas.mcp_models import Crop

REMOTE = "https://advisor.example.test"   # never contacted: every request goes to the stub transport below
BLIGHT = "আলুর নাবি ধসা রোগ কীভাবে দমন করব?"
TO_BN = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


class StubWriter:
    """The advisor server as the stub transport answers it: /api/tags, /api/generate, and the failure codes."""

    def __init__(self) -> None:
        self.mode, self.listed, self.status, self.requests = "faithful", True, 200, []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": ae.settings.advisor_model}] if self.listed else []})
        if self.mode == "timeout":
            raise httpx.ReadTimeout("stub", request=request)
        if self.status != 200:
            return httpx.Response(self.status, json={"error": "stub"})
        body = json.loads(request.content)
        return httpx.Response(200, json={"response": self.reply(body["prompt"]), "eval_count": 70,
                                         "eval_duration": 5_000_000_000, "done_reason": "length" if self.mode == "length" else "stop"})

    def reply(self, prompt: str) -> str:
        if prompt.startswith("অনুচ্ছেদ:"):
            first = re.search(r"\[([^\]]+)\]", prompt).group(1)
            doc = "FAKE-DOC-99" if self.mode == "fake" else first
            return f"কুয়াশার সময় এই রোগ দ্রুত ছড়ায়, তাই নিয়ম মেনে স্প্রে করুন [{doc}]। স্প্রের সময় গ্লাভস ও মাস্ক পরুন [{doc}]।"
        if prompt.startswith("কৃষকের প্রশ্ন:"):
            if self.mode == "numbers":
                return "প্রতি লিটার পানিতে ২ গ্রাম ওষুধ মিশিয়ে স্প্রে করুন।"
            return "আক্রান্ত অংশ কেটে সরিয়ে ফেলুন এবং মাঠ পরিষ্কার রাখুন। নিশ্চিত হতে কৃষি কল সেন্টার ১৬১২৩-এ ফোন করুন।"
        facts = json.loads(prompt.split("\n")[1])
        lead, net = facts["decision_bn"], facts["pooled_sale"]["net_tk_per_kg"]
        qty = str(facts["quantity_kg"]).translate(TO_BN)
        return {   # the faithful reply mixes digit scripts on purpose, as gemma4:e4b does
            "faithful": f"<think>hidden</think>**{lead}** যৌথ ট্রাকে কেজিতে {net} টাকা পাবেন। আপনার {qty} কেজি আলুর জন্য এটাই ভালো।",
            "invented": f"{lead} যৌথ ট্রাকে কেজিতে ৯৯৯ টাকা পাবেন।",
            "contradiction": "এখন বিক্রি না করে হিমাগারে রাখুন। দাম পরে বাড়বে।",
            "english": f"Sell now on the pooled truck for {net} taka per kg; the middleman offer is below cost.",
            "words": f"{lead} যৌথ ট্রাকে পাঁচ টন মাল যাবে।",
            "length": f"{lead} যৌথ ট্রাকে",
        }[self.mode]


STUB = StubWriter()
REAL_HTTP = ae._http


def use_stub(**changes: object) -> None:
    STUB.mode, STUB.listed, STUB.status, STUB.requests = "faithful", True, 200, []
    for key, value in changes.items():
        setattr(STUB, key, value)
    ae._http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(STUB.handler))


ae.settings = model_status.settings = settings.model_copy(update={"ollama_host": REMOTE, "advisor_model": "gemma4:e4b"})
model_server.TOKEN = "stub-token"


def units_and_guard() -> None:
    said = [(q.value, q.unit) for q in ae.quantities("১০ থেকে ১৪ দিন, ৮৫-৯০% আর্দ্রতা, ৳২০, ১,০০,০০০ টাকা, ১৫000 টাকা, 48-50 F")]
    assert said == [(10, "day"), (14, "day"), (85, "percent"), (90, "percent"), (20, "taka"), (100000, "taka"),
                    (15000, "taka"), (48, "degree"), (50, "degree")], said
    facts = ae.fact_quantities({"net_tk_per_kg": 40.6, "lot_value_tk": 4187.4, "keep_days": 30, "advice": "এখনই ৮০% পাকা ধান"})
    assert not ae.invented_numbers("কেজিতে ৪০.৬০ টাকা, মোট ৪২০০ টাকা, ৩০ দিন, ৮০%", facts)
    assert not ae.invented_numbers("কেজিতে ৪১ টাকা", facts), "40.6 rounds to 41"
    assert ae.invented_numbers("কেজিতে ৪২ টাকা", facts) == ["42 taka"]
    assert ae.invented_numbers("৩০ টাকা", facts) == ["30 taka"], "a day count must not pass as a price"
    assert ae.spelled_numbers("পাঁচ কেজি আলু আর দুইশো টাকা") == ["পাঁচ কেজি", "দুইশো টাকা"]
    assert ae.bangla_digits("১৫000 টাকা [DAE-BLIGHT-01]") == "১৫০০০ টাকা [DAE-BLIGHT-01]"
    red = ae.Expect(None, flood_alert="RED", focus="flood")
    assert ae.decision_problem("হাওরে বাঁধ ভাঙার ঝুঁকি আছে। এখনই পাকা ধান কেটে ফেলুন।", red) is None
    assert "normal" in ae.decision_problem("হাওরে বাঁধ ভাঙার ঝুঁকি আছে; পরিস্থিতি স্বাভাবিক, ধান কাটুন।", red)
    assert "not to harvest" in ae.decision_problem("হাওরে বাঁধ ভাঙার ঝুঁকি আছে। এখন ধান কাটবেন না।", red)
    store = ae.Expect("store")
    assert ae.decision_problem("এখন বিক্রি না করে হিমাগারে রাখুন। যন্ত্র ও শ্রমিক প্রস্তুত রাখুন।", store) is None
    assert "selling now" in ae.decision_problem("এখন বিক্রি না করে হিমাগারে রাখুন। এখনই যৌথ ট্রাকে বিক্রি করুন।", store)
    blocked = ae.Expect("sell", middleman_blocked=True)
    assert "middleman" in ae.decision_problem("এখন যৌথ ট্রাকে বিক্রি করুন। ফড়িয়ার কাছেই বিক্রি করুন।", blocked)
    assert ae.decision_problem("ফড়িয়ার এই দামে বিক্রি করবেন না, এখন যৌথ ট্রাকে বিক্রি করুন।", blocked) is None


def is_advisory(text: str) -> bool:
    t = VOICE_PIPELINE.transcribe_and_normalize(text=text)
    return ae.is_advisory(t.raw_transcript, t.normalized_text, t.entities)


def state_of(body: dict) -> KrishiAgentState:
    return KrishiAgentState.model_validate(body["orchestration"]["state"])


async def decision_cases(state: KrishiAgentState) -> None:
    focus = supervisor.reply_focus(state)
    rules, needs_approval = supervisor.compose_voice_reply(state, focus)
    facts, expect = supervisor.decision_facts(state, focus), supervisor.decision_expectation(state, focus)

    async def decide(**stub: object) -> tuple[str, ae.AnswerMeta]:
        use_stub(**stub)
        return await ae.word_decision(state.scrubbed_query, facts, rules, expect, supervisor.APPROVAL_BN, False)

    for mode, why in (("invented", "999 taka"), ("contradiction", "advised storing"), ("english", "not in Bangla"),
                      ("words", "in words"), ("length", "cut off")):
        text, meta = await decide(mode=mode)
        assert text == rules and meta.engine == "rules" and meta.guard == "replaced" and why in meta.reason, (mode, meta)
        assert meta.model is None and "gemma4:e4b wrote a reply" in meta.reason, meta
    for stub, why in (({"listed": False}, "waking up"), ({"status": 503}, "waking up"), ({"status": 429}, "busy"),
                      ({"status": 504}, "took too long"), ({"mode": "timeout"}, "took too long")):
        text, meta = await decide(**stub)
        assert text == rules and meta.engine == "rules" and meta.guard == "not_needed" and why in meta.reason, (stub, meta)
        assert meta.reason.endswith("this is the rules reply"), meta.reason
    use_stub()
    text, meta = await ae.word_decision(state.scrubbed_query, facts, rules, expect, None, True)
    assert text == rules and "offline" in meta.reason and not STUB.requests, "offline mode must not call the writer"


def floors(state: KrishiAgentState) -> None:
    assert state.cold_storage_arbitrage_plan.distress_sale_blocked and state.farmer_offer_tk_per_kg is not None
    for crop, floor in ((Crop.CARDINAL_POTATO, "১৫"), (Crop.GREEN_CHILI, "৩০"), (Crop.BRINJAL, "১৪"), (Crop.BORO_RICE, "৪১")):
        text, _ = supervisor.compose_voice_reply(state.model_copy(update={"crop": crop}))
        assert f"উৎপাদন খরচের (কেজি {floor} টাকা)" in text, (crop, text)
    price = state.model_copy(update={"rag_crag_result": state.rag_crag_result.model_copy(update={"intents": ["PRICE"]})})
    assert supervisor.reply_focus(price) == "price"
    text, _ = supervisor.compose_voice_reply(price, "price")
    assert text.startswith("মডেলের হিসাবে আজ"), text
    assert ae.check_decision(text, ae.compact(supervisor.decision_facts(price, "price")),
                             supervisor.decision_expectation(price, "price")) is None


async def advisory_cases(client: TestClient) -> None:
    rag = await supervisor.CRAG_PIPELINE.run(BLIGHT, None, Crop.CARDINAL_POTATO, top_k=5)
    use_stub(mode="numbers")
    nothing = rag.model_copy(update={"crag": rag.crag.model_copy(update={"verdict": "INCORRECT"})})
    text, meta = await ae.advisory_reply(BLIGHT, nothing, False)
    assert meta.guard == "replaced" and "numbers" in meta.reason and not meta.verified_from_library, meta
    use_stub()
    text, meta = await ae.advisory_reply(BLIGHT, nothing, False)
    assert meta.engine == "llm" and not meta.verified_from_library and not meta.sources and not ae._CITE.search(text), meta
    assert text.endswith(ae.HELPLINE_BN) and text.count("১৬১২৩") == 1, text

    use_stub(mode="fake")
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    assert body["answer"]["guard"] == "replaced" and "not retrieved (FAKE-DOC-99)" in body["answer"]["reason"], body["answer"]
    use_stub(listed=False)
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    answer = body["answer"]
    assert answer["engine"] == "rules" and "waking up" in answer["reason"] and "[DAE-BLIGHT-01]" in body["spoken_response_bn"]
    assert [s["doc_id"] for s in answer["sources"]] == ["DAE-BLIGHT-01"], answer

    use_stub()
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    answer, retrieved = body["answer"], {s.source for s in rag.verified_context}
    assert body["status"] == "COMPLETED" and body["orchestration"] is None and body["follow_up_question_bn"] is None, body
    assert answer["mode"] == "advisory" and answer["engine"] == "llm" and answer["guard"] == "passed", answer
    assert answer["sources"] and {s["doc_id"] for s in answer["sources"]} <= retrieved, (answer, retrieved)
    assert "[DAE-BLIGHT-01]" in body["spoken_response_bn"] and "DAE-" not in body["voice"]["ssml"], body["voice"]["ssml"]


def remote_ollama_checks() -> None:
    ollama_local.settings = ae.settings
    assert ollama_local.ollama_headers() == {"Authorization": "Bearer stub-token"}
    assert ollama_local.ollama_headers("http://localhost:11434") == {} and not ollama_local.ollama_is_remote("http://192.168.1.5:11434")

    async def run() -> None:
        blackout = NETWORK_BLACKOUT.set(True)
        try:
            statuses = await EDGE_ENGINE.probe_runtimes()
        finally:
            NETWORK_BLACKOUT.reset(blackout)
        remote = next(s for s in statuses if s.runtime is Runtime.OLLAMA)
        assert not remote.reachable and "blackout" in remote.detail, remote
        for vram, chip in ((1600.0, "GPU"), (0.0, "CPU")):
            async def probe() -> list[RuntimeStatus]:
                return [RuntimeStatus(runtime=Runtime.OLLAMA, endpoint=REMOTE, reachable=True, models=["krishi-bangla:latest"],
                                      detail="stub")]

            async def live(*_args, _vram=vram, **_kwargs):
                return ("ollama", "আলুর দাম এখন স্থির।", 100, 40, 900.0, 12.0, _vram)

            EDGE_ENGINE.probe_runtimes, EDGE_ENGINE._live = probe, live
            result = await EDGE_ENGINE.run_local_inference(LocalInferenceRequest(prompt="আলুর দাম কত?", model_name="krishi-bangla-1.5b"))
            assert f"on the advisor model server (advisor.example.test, {chip}), not this kiosk" in result.generated_by, result.generated_by
            assert result.hardware_profile.startswith("Advisor model server") and result.vram_mb == round(vram), result
            assert "across the internet" in result.offline_resilience.cloud_dependency
        del EDGE_ENGINE.probe_runtimes, EDGE_ENGINE._live

    asyncio.run(run())
    ollama_local.settings = settings


async def status_checks() -> None:
    async def healthy() -> dict:
        return {"status": "ok", "detector": True, "speech_to_text": True, "dialect_retriever": "krishi-dialect-e5-small-v1"}

    async def asleep() -> None:
        await asyncio.sleep(10)

    model_status._server_health, model_status._cache = healthy, None
    use_stub()
    report = await model_status.model_status()
    assert report.advisor.ready and report.advisor.where == "model server" and report.advisor.name == "gemma4:e4b", report.advisor
    assert all(m.ready for m in (report.detector, report.speech_to_text, report.dialect_retriever)), report
    use_stub(listed=False)
    assert (await model_status.model_status()).checked_at == report.checked_at, "a second look within 20 s is cached"
    model_status._server_health, model_status._cache = asleep, None
    started = time.perf_counter()
    report = await model_status.model_status()
    assert time.perf_counter() - started < 5 and not report.advisor.ready and "waking up" in report.advisor.detail, report.advisor

    pinged: list[str] = []

    async def ping(url: str, headers: dict[str, str]) -> None:
        pinged.append(f"{url} {headers.get('Authorization', '')}")

    model_status._ping, model_status._last_warm = ping, float("-inf")
    assert (await model_status.warm())["status"] == "warming"
    await asyncio.sleep(0)
    assert (await model_status.warm())["status"] == "already warming"
    assert f"{REMOTE}/api/tags Bearer stub-token" in pinged and len(pinged) == 1 + bool(model_server.URL), pinged


async def live_plumbing(state: KrishiAgentState) -> str:
    """One real generation on this node's Ollama with our fine-tuned model: the plumbing, not the wording."""
    try:
        names = [m["name"] for m in httpx.get("http://localhost:11434/api/tags", timeout=1.5).json().get("models", [])]
    except (httpx.HTTPError, ValueError):
        return "live: skipped (no Ollama on localhost:11434)"
    if "krishi-bangla:latest" not in names:
        return "live: skipped (krishi-bangla:latest not installed)"
    ae._http, ae.settings = REAL_HTTP, settings.model_copy(update={"ollama_host": "http://localhost:11434",
                                                                    "advisor_model": "krishi-bangla:latest"})
    focus = supervisor.reply_focus(state)
    rules, _ = supervisor.compose_voice_reply(state, focus)
    text, meta = await ae.word_decision(state.scrubbed_query, supervisor.decision_facts(state, focus), rules,
                                        supervisor.decision_expectation(state, focus), None, False)
    assert meta.mode == "decision" and (meta.latency_ms is not None or "took too long" in meta.reason), meta
    assert (meta.engine == "llm") == (meta.guard == "passed") and (text == rules) == (meta.engine == "rules"), meta
    assert meta.engine == "rules" or meta.runtime == "ollama on this node"
    return f"live: krishi-bangla:latest answered in {meta.latency_ms} ms; guard {meta.guard} ({meta.reason})"


units_and_guard()
assert is_advisory(BLIGHT) and is_advisory("ইউরিয়া সার কখন দিতে হয়?") and is_advisory("kivabe alur rog dur korbo?")
assert not is_advisory("ফড়িয়া ১২ টাকা দিচ্ছে, আলু বেচমু?") and not is_advisory("ক্রিকেট খেলার স্কোর কত?")
remote_ollama_checks()

with TestClient(app) as client:
    use_stub()
    body = client.post("/edge/voice-interact", json={"preset_id": "rangpur_potato_distress"}).json()
    answer, state = body["answer"], state_of(body)
    assert answer["mode"] == "decision" and answer["engine"] == "llm" and answer["guard"] == "passed", answer
    assert answer["runtime"] == "ollama on the model server" and answer["tokens_per_s"] == 14.0, answer
    spoken = body["spoken_response_bn"]
    assert spoken.startswith("এখন যৌথ ট্রাকে সরাসরি বিক্রি করুন।") and spoken.endswith(supervisor.APPROVAL_BN), spoken
    assert not re.search(r"[0-9*<]", spoken) and "৪০.৬" in spoken, "digits are Bangla; markup and thinking are gone"
    generate = next(r for r in STUB.requests if r.url.path == "/api/generate")
    sent = json.loads(generate.content)
    assert generate.headers["authorization"] == "Bearer stub-token" and sent["stream"] is False and "think" not in sent
    assert sent["options"] == {"temperature": 0.2, "num_predict": 220} and sent["system"] == ae.DECISION_SYSTEM, sent
    assert all(r.headers["authorization"] == "Bearer stub-token" for r in STUB.requests)
    trace = next(e for e in state.trace_events if e.agent_name == "voice_synthesizer")
    assert "worded by gemma4:e4b (ollama on the model server)" in trace.payload_summary, trace.payload_summary

    asyncio.run(decision_cases(state))
    floors(state)

    use_stub(listed=False)
    for preset in VOICE_PRESETS:   # every rules reply must pass the guard it is the fallback for
        body = client.post("/edge/voice-interact", json={"preset_id": preset}).json()
        preset_state = state_of(body)
        focus = supervisor.reply_focus(preset_state)
        problem = ae.check_decision(body["spoken_response_bn"], ae.compact(supervisor.decision_facts(preset_state, focus)),
                                    supervisor.decision_expectation(preset_state, focus))
        assert problem is None and body["answer"]["engine"] == "rules", (preset, problem, body["spoken_response_bn"])
        if preset == "sunamganj_haor_flood":
            assert focus == "flood" and body["spoken_response_bn"].startswith("হাওরে"), body["spoken_response_bn"]

    sale = client.post("/edge/voice-interact", json={"text": "ফড়িয়া ১২ টাকা দিচ্ছে, আলু বেচমু?"}).json()
    assert sale["status"] == "NEEDS_CLARIFICATION" and sale["answer"]["mode"] == "clarification", sale["answer"]
    assert "পরিমাণ" in sale["follow_up_question_bn"] and sale["answer"]["engine"] == "rules"

    asyncio.run(advisory_cases(client))
    asyncio.run(status_checks())
    status = client.get("/edge/model-status").json()
    assert set(status) >= {"detector", "speech_to_text", "dialect_retriever", "advisor", "price_forecast", "checked_at"}, status
    print(asyncio.run(live_plumbing(state)))
print("answer engine: all checks passed")
