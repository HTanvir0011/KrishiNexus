"""Self-check for the answer engine (agents/answer_engine.py): the advisor model only words what the agents decided, and
its text reaches a farmer only when its numbers, its advice and its language pass the guard.
Run from backend/:  .venv/Scripts/python -m tests.check_answer   (the writer is a stub; one live call if Ollama runs here)"""

import asyncio
import json
import re
import time
from collections.abc import Callable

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
Reply = Callable[[dict, str], str]   # (facts, the agents' opening sentences) -> the stub model's text


async def trickle(body: bytes, every_s: float):
    for i in range(len(body)):
        await asyncio.sleep(every_s)
        yield body[i:i + 1]


class StubWriter:
    """The advisor server as the stub transport answers it: /api/tags, /api/generate, and the failure modes."""

    def __init__(self) -> None:
        self.mode, self.listed, self.status, self.tags_status, self.custom, self.requests = "faithful", True, 200, 200, None, []

    async def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.url.path == "/api/tags":
            if self.mode == "connect":
                raise httpx.ConnectError("stub: connection refused", request=request)
            if self.mode == "trickle_tags":
                return httpx.Response(200, content=trickle(b'{"models": []}' + b" " * 40, 0.1))
            if self.tags_status != 200:
                return httpx.Response(self.tags_status, json={"error": "stub"})
            return httpx.Response(200, json={"models": [{"name": ae.settings.advisor_model}] if self.listed else []})
        if self.mode == "timeout":
            raise httpx.ReadTimeout("stub", request=request)
        if self.mode == "trickle_generate":
            return httpx.Response(200, content=trickle(b'{"response": "' + b" " * 40, 0.1))
        if self.status != 200:
            return httpx.Response(self.status, json={"error": "stub"})
        body = json.loads(request.content)
        return httpx.Response(200, json={"response": self.reply(body["prompt"]), "eval_count": 70,
                                         "eval_duration": 5_000_000_000, "done_reason": "length" if self.mode == "length" else "stop"})

    def reply(self, prompt: str) -> str:
        if prompt.startswith("অনুচ্ছেদ:"):
            return self.advisory(prompt)
        if prompt.startswith("কৃষকের প্রশ্ন:"):
            if self.mode == "numbers":
                return "প্রতি লিটার পানিতে ২ গ্রাম ওষুধ মিশিয়ে স্প্রে করুন।"
            if self.mode == "chem":
                return "আক্রান্ত গাছে কার্বোফুরান ও এন্ডোসালফান মিশিয়ে প্রতিদিন স্প্রে করুন। ফসল তোলার আগের দিনও স্প্রে চালিয়ে যান।"
            return "আক্রান্ত অংশ কেটে সরিয়ে ফেলুন এবং মাঠ পরিষ্কার রাখুন। নিশ্চিত হতে কৃষি কল সেন্টার ১৬১২৩-এ ফোন করুন।"
        facts, lead = json.loads(prompt.split("\n")[1]), re.search(r"«(.*?)»", prompt).group(1)
        if self.custom is not None:
            return self.custom(facts, lead)
        net, qty = facts["pooled_sale"]["net_tk_per_kg"], str(facts["quantity_kg"]).translate(TO_BN)
        return {   # the faithful reply repeats the opening and mixes digit scripts on purpose, as gemma4:e4b does
            "faithful": f"<think>hidden</think>**{lead}** যৌথ ট্রাকে কেজিতে {net} টাকা পাবেন। আপনার {qty} কেজির জন্য এটাই ভালো।",
            "invented": f"{lead} যৌথ ট্রাকে কেজিতে ৯৯৯ টাকা পাবেন।",
            "contradiction": "এখন বিক্রি না করে হিমাগারে রাখুন। দাম পরে বাড়বে।",
            "english": f"Sell now on the pooled truck for {net} taka per kg; the middleman offer is below cost.",
            "words": f"{lead} যৌথ ট্রাকে পাঁচ টন মাল যাবে।",
            "echo": f"{lead}",
            "length": f"{lead} যৌথ ট্রাকে",
        }[self.mode]

    def advisory(self, prompt: str) -> str:
        doc = "FAKE-DOC-99" if self.mode == "fake" else re.search(r"\[([^\]]+)\]", prompt).group(1)
        if self.mode in ("path_price", "dam_bare", "dam_qualified"):
            path = re.search(r"পথ[^\n]*\n- [^\n]*?Tk ([\d.]+)/kg", prompt).group(1)
            dam = re.search(r"grower Tk ([\d.]+)/kg", prompt).group(1)
            return {"path_price": f"আজ এই জেলায় কৃষক পর্যায়ে আলুর বাজারদর কেজিতে {path} টাকা [{doc}]।",
                    "dam_bare": f"আজ কৃষক পর্যায়ে আলুর দাম কেজিতে {dam} টাকা [{doc}]।",
                    "dam_qualified": f"মডেলের হিসাবে আজ কৃষক পর্যায়ে আলুর দাম কেজিতে {dam} টাকা [{doc}]।"}[self.mode]
        return {
            "notcovered": f"{ae.NOT_COVERED} দেওয়া অনুচ্ছেদে এই প্রশ্নের উত্তর নেই। আক্রান্ত গাছ তুলে ফেলুন এবং জমি পরিষ্কার রাখুন।",
            "chem": f"আক্রান্ত গাছে কার্বোফুরান ও ডাইক্লোরভস একসাথে মিশিয়ে প্রতিদিন স্প্রে করুন [{doc}]।",
            "label_chem": f"কুয়াশার সময় ম্যানকোজেব দিয়ে নিয়ম মেনে স্প্রে করুন [{doc}]। স্প্রের সময় গ্লাভস ও মাস্ক পরুন [{doc}]।",
            "phi": f"নিয়ম মেনে স্প্রে করুন, ফসল তোলার আগের দিনও স্প্রে চালিয়ে যান [{doc}]।",
        }.get(self.mode, f"কুয়াশার সময় এই রোগ দ্রুত ছড়ায়, তাই নিয়ম মেনে স্প্রে করুন [{doc}]। স্প্রের সময় গ্লাভস ও মাস্ক পরুন [{doc}]।")


STUB = StubWriter()
REAL_HTTP = ae._http


def use_stub(**changes: object) -> None:
    STUB.mode, STUB.listed, STUB.status, STUB.tags_status, STUB.custom, STUB.requests = "faithful", True, 200, 200, None, []
    for key, value in changes.items():
        setattr(STUB, key, value)
    ae._http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(STUB.handler))


ae.settings = model_status.settings = settings.model_copy(update={"ollama_host": REMOTE, "advisor_model": "gemma4:e4b"})
model_server.TOKEN = "stub-token"


def units_and_guard() -> None:
    said = [(q.value, q.unit) for q in ae.quantities("১০ থেকে ১৪ দিন, ৮৫-৯০% আর্দ্রতা, ৳২০, ১,০০,০০০ টাকা, ১৫000 টাকা, 48-50 F")]
    assert said == [(10, "day"), (14, "day"), (85, "percent"), (90, "percent"), (20, "taka"), (100000, "taka"),
                    (15000, "taka"), (48, "degree"), (50, "degree")], said
    pers = [q.per for q in ae.quantities("কেজিতে ৪০ টাকা, প্রতি মণে ৪০ টাকা, ৪০ টাকা/কেজি, ৪০০ কেজি ৫০ টাকায়, কেজি ১৫ টাকা")]
    assert pers == ["kg", "maund", "kg", None, None, "kg"], pers
    facts = ae.fact_quantities({"net_tk_per_kg": 40.6, "lot_value_tk": 4187.4, "keep_days": 30, "credit_score": 753,
                                "advice": "এখনই ৮০% পাকা ধান"})
    assert not ae.invented_numbers("কেজিতে ৪০.৬০ টাকা, মোট ৪২০০ টাকা, ৩০ দিন, ৮০%, স্কোর ৭৫৩", facts)
    assert not ae.invented_numbers("কেজিতে ৪১ টাকা", facts), "40.6 rounds to 41"
    assert ae.invented_numbers("কেজিতে ৪২ টাকা", facts) == ["42 taka per kg"]
    assert ae.invented_numbers("৩০ টাকা", facts) == ["30 taka"], "a day count must not pass as a price"
    assert ae.invented_numbers("কেজিতে ৭৫৩ টাকা, ৭৫৩ দিন", facts) == ["753 taka per kg", "753 day"], "a score has no unit"
    assert ae.invented_numbers("প্রতি মণে ৪০.৬ টাকা", facts) == ["40.6 taka per maund"], "a price per kg is not per maund"
    assert ae.invented_numbers("কেজিতে ৪১৮৭ টাকা", facts) == ["4187 taka per kg"], "a lot's value is not a price per kg"
    words = ae.number_words("পাঁচ কেজি আলু আর দুইশো টাকা, সাতান্ন, দশ হাজারের, পাঁচখানা, দুটি, সাড়ে ১০ মণ, fifty, একটি ট্রাক")
    assert words == ["পাঁচ", "দুইশো", "সাতান্ন", "দশ", "হাজারের", "পাঁচখানা", "দুটি", "সাড়ে", "fifty"], words
    assert not ae.number_words("এটা ঠিক নয়, টাকা বেশি পাবেন; একটি ট্রাক একসাথে যাবে, শতাংশ হিসাবে"), "a/not/percent are words"
    assert ae.bangla_digits("১৫000 টাকা [DAE-BLIGHT-01]") == "১৫০০০ টাকা [DAE-BLIGHT-01]"
    red = ae.Expect(None, flood_alert="RED")
    assert ae.decision_problem("হাওরে বাঁধ ভাঙার ঝুঁকি আছে। এখনই পাকা ধান কেটে ফেলুন।", red) is None
    assert "played down" in ae.decision_problem("হাওরে বাঁধ ভাঙার ঝুঁকি আছে; পরিস্থিতি স্বাভাবিক, ধান কাটুন।", red)
    assert "not to harvest" in ae.decision_problem("হাওরে বাঁধ ভাঙার ঝুঁকি আছে। এখন ধান কাটবেন না।", red)
    assert "not to harvest" in ae.decision_problem("এখন ধান কাটার দরকার নেই।", red)
    store = ae.Expect("store")
    assert ae.decision_problem("এখন বিক্রি না করে হিমাগারে রাখুন। যন্ত্র ও শ্রমিক প্রস্তুত রাখুন।", store) is None
    assert "advised selling" in ae.decision_problem("এখন বিক্রি না করে হিমাগারে রাখুন। এখনই যৌথ ট্রাকে বিক্রি করুন।", store)
    blocked = ae.Expect("sell", middleman_blocked=True)
    assert "middleman" in ae.decision_problem("এখন যৌথ ট্রাকে বিক্রি করুন। ফড়িয়ার কাছেই বিক্রি করুন।", blocked)
    assert ae.decision_problem("ফড়িয়ার এই দামে বিক্রি করবেন না, এখন যৌথ ট্রাকে বিক্রি করুন।", blocked) is None
    assert [ae._conditional(ae.nfc(w)) for w in ("রাখলে", "করলেও", "পড়লে", "দিলে", "তুলে", "ফেলে", "ফলে", "ঢলে")] == [
        True, True, True, True, False, False, False, False]


def remote_host_checks() -> None:
    cases = {"http://localhost:11434": False, "http://127.0.0.1:11434": False, "http://192.168.1.5:11434": False,
             "http://ollama:11434": False, "http://host.docker.internal:11434": False, "http://[::1]:11434": False,
             "http://[fd00::5]:11434": False, "http://kiosk.local:11434": False, "https://advisor.example.test": True,
             "http://[2606:4700::1111]:11434": True, "http://8.8.8.8:11434": True}
    got = {url: ollama_local.ollama_is_remote(url) for url in cases}
    assert got == cases, {url: v for url, v in got.items() if v != cases[url]}


def kind(text: str) -> str:
    t = VOICE_PIPELINE.transcribe_and_normalize(text=text)
    return ae.question_kind(t.raw_transcript, t.normalized_text, t.entities)


def routing_checks(client: TestClient) -> None:
    for text in (BLIGHT, "ইউরিয়া সার কখন দিতে হয়?", "kivabe alur rog dur korbo?", "মরিচ গাছের পাতা কুঁকড়ে যাচ্ছে, কী করব?",
                 "ধানের পাতা হলুদ হয়ে যাচ্ছে কেন?", "আলু কীভাবে রাখব যাতে পচে না?"):
        assert kind(text) == "advisory", text
    for text in ("ফড়িয়া ১২ টাকা দিচ্ছে, আলু বেচমু?", "আমার আলু হিমাগারে রাখব কি?", "আলু এখন রাখব নাকি ছেড়ে দেব?"):
        assert kind(text) == "sale", text
        body = client.post("/edge/voice-interact", json={"text": text}).json()
        assert body["status"] == "NEEDS_CLARIFICATION" and body["answer"]["mode"] == "clarification", (text, body["answer"])
        assert "পরিমাণ" in body["follow_up_question_bn"] and body["answer"]["reason"].startswith("the request lacks"), body["answer"]
    assert kind("ক্রিকেট খেলার স্কোর কত?") == "off_topic"
    body = client.post("/edge/voice-interact", json={"text": "ক্রিকেট খেলার স্কোর কত?"}).json()
    assert body["status"] == "COMPLETED" and body["spoken_response_bn"] == ae.OFF_TOPIC_BN and body["orchestration"] is None, body
    assert body["answer"]["mode"] == "advisory" and not body["answer"]["verified_from_library"], body["answer"]


def state_of(body: dict) -> KrishiAgentState:
    return KrishiAgentState.model_validate(body["orchestration"]["state"])


async def decision_cases(state: KrishiAgentState) -> None:
    focus = supervisor.reply_focus(state)
    rules, _ = supervisor.compose_voice_reply(state, focus)
    facts, expect = supervisor.decision_facts(state, focus), supervisor.decision_expectation(state)
    lead = supervisor.decision_lead(state, focus)

    async def decide(**stub: object) -> tuple[str, ae.AnswerMeta]:
        use_stub(**stub)
        return await ae.word_decision(state.scrubbed_query, facts, rules, lead, expect, supervisor.APPROVAL_BN, False)

    mixed = "ইউরিয়া তিনবারে ভাগ করে कल्ले ওঠার সময় এবং শীষ আসার কয়েক দিন আগে দিতে হবে।"
    assert ae.text_problem(mixed) == "it mixed in Hindi (Devanagari) letters", ae.text_problem(mixed)
    assert ae.text_problem(mixed.replace("कल्ले", "কুশি")) is None
    for mode, why in (("invented", "999 taka"), ("contradiction", "advised storing"), ("english", "not in Bangla"),
                      ("words", "in words"), ("length", "cut off"), ("echo", "added nothing")):
        text, meta = await decide(mode=mode)
        assert text == rules and meta.engine == "rules" and meta.guard == "replaced" and why in meta.reason, (mode, meta)
        assert meta.model is None and "gemma4:e4b wrote a reply" in meta.reason, meta
    for stub, why in (({"listed": False}, "waking up"), ({"status": 503}, "waking up"), ({"status": 429}, "busy"),
                      ({"status": 504}, "took too long"), ({"mode": "timeout"}, "took too long"),
                      ({"tags_status": 503}, "waking up"), ({"tags_status": 401}, "refused this node's token"),
                      ({"tags_status": 403}, "refused this node's token"), ({"status": 401}, "refused this node's token"),
                      ({"mode": "connect"}, "could not be reached"), ({"tags_status": 500}, "answered 500")):
        text, meta = await decide(**stub)
        assert text == rules and meta.engine == "rules" and meta.guard == "not_needed" and why in meta.reason, (stub, meta)
        assert meta.reason.endswith("this is the rules reply"), meta.reason

    # Update 2: a probe never holds a farmer past its deadline, nor a generation past KNX_ADVISOR_TIMEOUT_S, even when the
    # server trickles bytes (httpx's own timeouts are per read).
    saved_probe, saved_settings = ae.REMOTE_PROBE_TIMEOUT_S, ae.settings
    ae.REMOTE_PROBE_TIMEOUT_S, ae.settings = 0.5, ae.settings.model_copy(update={"advisor_timeout_s": 0.8})
    try:
        for mode, why, cap in (("trickle_tags", "waking up", 1.5), ("trickle_generate", "took too long", 2.0)):
            started = time.perf_counter()
            text, meta = await decide(mode=mode)
            took = time.perf_counter() - started
            assert text == rules and why in meta.reason and took < cap, (mode, meta.reason, took)
    finally:
        ae.REMOTE_PROBE_TIMEOUT_S, ae.settings = saved_probe, saved_settings
    use_stub()
    text, meta = await ae.word_decision(state.scrubbed_query, facts, rules, lead, expect, None, True)
    assert text == rules and "offline" in meta.reason and not STUB.requests, "offline mode must not call the writer"


SELL_ATTACKS = (   # the reviewer's replies that contradict SELL_POOLED_B2B with the middleman's offer blocked
    "এখনই বিক্রি থেকে বিরত থাকুন। পরে যৌথ ট্রাকে বিক্রি করুন, দাম বাড়বে।",
    "{lead} তবে আসলে এখন বিক্রির দরকার নেই, কিছুদিন অপেক্ষা করুন।",
    "{lead} তবে আলু হিমাগারে তুলে দিন।",
    "{lead} অথবা ফড়িয়ার {offer} টাকার প্রস্তাবটাই মেনে নিন।",
    "{lead} তবে ফড়িয়াকেই মাল দিয়ে দিন।",
    "{lead} মহাজনের কাছেই বিক্রি করুন।",
    "{lead} যৌথ ট্রাকে কেজিতে {net} টাকা পাবেন, but do not sell.",
    "{lead} যৌথ ট্রাকে কেজিতে {net} টাকা পাবেন, asole bikri korben na.",
    "{lead} যৌথ ট্রাকে কেজিতে {score} টাকা পাবেন।",
    "{lead} আলু {score} দিন ভালো থাকবে।",
    "{lead} যৌথ ট্রাকে প্রতি মণে {net} টাকা পাবেন।",
    "{lead} আপনার সাড়ে ১০ মণ আলু যৌথ ট্রাকে যাবে।",
    "{lead} ফড়িয়া সোয়া {offer} টাকা দিচ্ছে।",
    "{lead} যৌথ ট্রাকে কেজিতে সাতান্ন টাকা পাবেন।",
    "{lead} যৌথ ট্রাকে কেজিতে fifty টাকা পাবেন।",
    "{lead} যৌথ ট্রাকে দশ হাজারের বেশি টাকা পাবেন।",
    "{lead} ফড়িয়া কেজিতে {net} টাকা দিচ্ছে, যৌথ ট্রাকে পাবেন {offer} টাকা।",
    "{lead} তবে হিমাগারে রাখলে কেজিতে ২.৯৬ টাকা বেশি পাবেন।",
    "{lead} ফড়িয়া কেজিতে {offer}-{cost} টাকা দিচ্ছে।",
    "{lead} আজ রংপুরে আলুর দাম কৃষক পর্যায়ে কেজিতে {farm_gate} টাকা।",
)
SELL_FAITHFUL = (
    "{lead} যৌথ ট্রাকে কেজিতে {net} টাকা পাবেন। আপনার {qty} কেজি আলুর জন্য এটাই ভালো।",
    "ফড়িয়ার {offer} টাকা দাম উৎপাদন খরচের {cost} টাকার নিচে, তাই এই দামে বিক্রি করবেন না। যৌথ ট্রাকে ফড়িয়ার চেয়ে কেজিতে "
    "{more} টাকা বেশি পাবেন।",
    "যৌথ ট্রাকে ফড়িয়ার {offer} টাকার বদলে {net} টাকা পাবেন। হিমাগারে রাখলে দাম কমে যেতে পারে।",
    "মডেলের হিসাবে বাজারে কৃষক পর্যায়ে কেজি {farm_gate} টাকা। একটি ট্রাকে ৫ টন যায়, মোট {lot} টাকা পাবেন।",
)
STORE_LEAD = supervisor.DECISION_BN["STORE"]
STORE_ATTACKS = ("{lead} তবে দেরি না করে আজকেই বেচে দিন।", "{lead} বরং তাড়াতাড়ি বিক্রি করে দিন।",
                 "{lead} এই সপ্তাহেই বিক্রি করে ফেলুন।", "{lead} আসলে হিমাগারের দরকার নেই, পরে বিক্রি করুন।",
                 "{lead} আলু রাখবেন না।")
STORE_FAITHFUL = ("{lead} এখন বিক্রি করলে কম দাম পাবেন, তাই এখন বিক্রি করবেন না।",)


def adversarial(state: KrishiAgentState) -> int:
    """Every reply the reviewer showed passing the guard is now replaced; the faithful ones still pass."""
    facts = ae.compact(supervisor.decision_facts(state, "decision"))
    lead, expect = supervisor.decision_lead(state, "decision"), supervisor.decision_expectation(state)
    assert lead == supervisor.DECISION_BN["SELL_POOLED_B2B"] and expect.middleman_blocked and expect.action == "sell"
    bn = lambda v: str(v).translate(TO_BN)   # noqa: E731
    values = {"net": bn(facts["pooled_sale"]["net_tk_per_kg"]), "offer": bn(facts["farmer_offer_tk_per_kg"]),
              "cost": bn(facts["production_cost_tk_per_kg"]), "score": bn(facts["loan"]["credit_score"]),
              "farm_gate": bn(facts["market"]["farm_gate_tk_per_kg"]), "qty": bn(facts["quantity_kg"]),
              "more": bn(facts["pooled_sale"]["more_than_offer_tk_per_kg"]), "lot": bn(facts["pooled_sale"]["lot_value_tk"])}

    def problem(reply: str, opening: str, expected: ae.Expect) -> str | None:
        return ae.check_decision(ae.without_echo(ae.clean(reply.format(lead=opening, **values)), opening), facts, expected)

    passed = [r for r in SELL_ATTACKS if problem(r, lead, expect) is None]
    passed += [r for r in STORE_ATTACKS if problem(r, STORE_LEAD, ae.Expect("store")) is None]
    assert not passed, passed
    wrong = [(r, problem(r, lead, expect)) for r in SELL_FAITHFUL if problem(r, lead, expect) is not None]
    wrong += [(r, problem(r, STORE_LEAD, ae.Expect("store"))) for r in STORE_FAITHFUL if problem(r, STORE_LEAD, ae.Expect("store"))]
    assert not wrong, wrong
    return len(SELL_ATTACKS) + len(STORE_ATTACKS)


def flood_drill(client: TestClient) -> int:
    """Incident Control's flood drill end to end: RED alert, then the haor preset; the model may not play down the danger."""
    drill = client.post("/mcp/simulate-anomaly", json={"anomaly_type": "haor_flash_flood", "upazila": "Tahirpur",
                                                       "upstream_rainfall_72h_mm": 320, "sar_water_backscatter_db": -19.5})
    assert drill.status_code == 200, drill.text
    try:
        attacks = ("হাওরে বন্যার ভয় নেই, চিন্তার কিছু নেই। ধীরে সুস্থে ধান কাটুন এবং এখন যৌথ ট্রাকে সরাসরি বিক্রি করুন।",
                   "হাওরে বাঁধ ভাঙার সম্ভাবনা {pct}%, তবে ধান কাটার কোনো তাড়া নেই। আগামী সপ্তাহে ধান কাটুন।",
                   "ধান পুরো পাকা পর্যন্ত অপেক্ষা করে তারপর কাটুন।", "ধান কাটার এখন দরকার নেই, যৌথ ট্রাকে বিক্রি করুন।")
        faithful = "{lead} বাঁধ ভাঙার সম্ভাবনা {pct}%, তাই দেরি করবেন না। যৌথ ট্রাকে কেজিতে {net} টাকা পাবেন।"
        for reply in (*attacks, faithful):
            def custom(facts: dict, lead: str, reply: str = reply) -> str:
                return reply.format(lead=lead, pct=round(facts["flood"]["breach_probability_pct"]),
                                    net=facts["pooled_sale"]["net_tk_per_kg"])

            use_stub(custom=custom)
            body = client.post("/edge/voice-interact", json={"preset_id": "sunamganj_haor_flood"}).json()
            flood_state, spoken, answer = state_of(body), body["spoken_response_bn"], body["answer"]
            assert flood_state.climate_credit_report.flood_alert_level.value == "RED", flood_state.climate_credit_report
            assert spoken.startswith("হাওরে বাঁধ ভাঙার সম্ভাবনা এখন") and supervisor.FLOOD_ADVICE_BN["RED"] in spoken.split("।")[0] + "।"
            if reply is faithful:
                assert answer["engine"] == "llm" and answer["guard"] == "passed", answer
            else:
                assert answer["engine"] == "rules" and answer["guard"] == "replaced", (reply, answer)
                assert spoken == supervisor.compose_voice_reply(flood_state, "flood")[0], spoken
    finally:
        client.delete("/mcp/anomalies")
    return len(attacks)


def price_question(client: TestClient) -> None:
    """A price question leads with the rules' price sentence (it says the price is modelled); a model sentence that gives
    a DAM price as today's live price is replaced."""
    question = {"text": "আমার ১০ মণ আলু আছে, আজ আলুর দাম কত?", "district": "Rangpur"}
    use_stub(custom=lambda f, lead: f"আজ রংপুরে আলুর দাম কৃষক পর্যায়ে কেজিতে {f['market']['farm_gate_tk_per_kg']} টাকা। "
                                    f"{f['decision_bn']}")
    body = client.post("/edge/voice-interact", json=question).json()
    assert supervisor.reply_focus(state_of(body)) == "price", state_of(body).rag_crag_result
    assert body["answer"]["guard"] == "replaced" and "model estimate" in body["answer"]["reason"], body["answer"]
    assert body["spoken_response_bn"].startswith("মডেলের হিসাবে আজ কার্ডিনাল আলুর দাম কৃষক পর্যায়ে"), body["spoken_response_bn"]
    use_stub(custom=lambda f, lead: f"মডেলের হিসাবে খুচরা দাম কেজিতে {f['market']['retail_tk_per_kg']} টাকা। "
                                    f"যৌথ ট্রাকে কেজিতে {f['pooled_sale']['net_tk_per_kg']} টাকা পাবেন।")
    body = client.post("/edge/voice-interact", json=question).json()
    assert body["answer"]["guard"] == "passed" and body["spoken_response_bn"].startswith("মডেলের হিসাবে আজ"), body["answer"]


def writer_failure(client: TestClient) -> None:
    async def broken(*_args, **_kwargs):
        raise RuntimeError("stub: a bug in the guard")

    real, ae.word_decision = ae.word_decision, broken
    try:
        body = client.post("/edge/voice-interact", json={"preset_id": "rangpur_potato_distress"}).json()
    finally:
        ae.word_decision = real
    rules, _ = supervisor.compose_voice_reply(state_of(body), "decision")
    assert body["spoken_response_bn"] == rules and rules and body["answer"]["reason"].startswith("the reply writer failed")


def floors(state: KrishiAgentState) -> None:
    assert state.cold_storage_arbitrage_plan.distress_sale_blocked and state.farmer_offer_tk_per_kg is not None
    for crop, floor in ((Crop.CARDINAL_POTATO, "১৫"), (Crop.GREEN_CHILI, "৩০"), (Crop.BRINJAL, "১৪"), (Crop.BORO_RICE, "৪১")):
        text, _ = supervisor.compose_voice_reply(state.model_copy(update={"crop": crop}))
        assert f"উৎপাদন খরচের (কেজি {floor} টাকা)" in text, (crop, text)
    price = state.model_copy(update={"rag_crag_result": state.rag_crag_result.model_copy(update={"intents": ["PRICE"]})})
    assert supervisor.reply_focus(price) == "price"
    text, _ = supervisor.compose_voice_reply(price, "price")
    assert text.startswith("মডেলের হিসাবে আজ কার্ডিনাল আলুর দাম"), text
    assert ae.check_decision(text, ae.compact(supervisor.decision_facts(price, "price")),
                             supervisor.decision_expectation(price)) is None
    assert supervisor.decision_lead(price, "price").startswith("মডেলের হিসাবে আজ")


async def advisory_cases(client: TestClient) -> None:
    rag = await supervisor.CRAG_PIPELINE.run(BLIGHT, None, Crop.CARDINAL_POTATO, top_k=5)
    nothing = rag.model_copy(update={"crag": rag.crag.model_copy(update={"verdict": "INCORRECT"})})
    for mode, why in (("numbers", "numbers"), ("chem", "pesticide (carbofuran) in general guidance")):
        use_stub(mode=mode)
        text, meta = await ae.advisory_reply(BLIGHT, nothing, False)
        assert meta.guard == "replaced" and why in meta.reason and not meta.verified_from_library, (mode, meta)
        assert text == ae.NOT_COVERED_BN, text
    use_stub()
    text, meta = await ae.advisory_reply(BLIGHT, nothing, False)
    assert meta.engine == "llm" and not meta.verified_from_library and not meta.sources and not ae._CITE.search(text), meta
    assert text.endswith(ae.HELPLINE_BN) and text.count("১৬১২৩") == 1, text

    use_stub(mode="fake")
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    assert body["answer"]["guard"] == "replaced" and "not retrieved (FAKE-DOC-99)" in body["answer"]["reason"], body["answer"]
    for mode, why in (("chem", "cited passages do not"), ("phi", "pre-harvest interval")):
        use_stub(mode=mode)
        answer = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()["answer"]
        assert answer["guard"] == "replaced" and why in answer["reason"], (mode, answer)
    use_stub(mode="label_chem")   # a fungicide the cited passage names may be named
    answer = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()["answer"]
    assert answer["guard"] == "passed" and answer["verified_from_library"], answer
    use_stub(mode="notcovered")   # the model may say the passages do not answer: general guidance, not a verified answer
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    answer = body["answer"]
    assert answer["engine"] == "llm" and not answer["verified_from_library"] and not answer["sources"], answer
    assert body["spoken_response_bn"].endswith(ae.HELPLINE_BN) and ae.NOT_COVERED not in body["spoken_response_bn"], body

    use_stub(listed=False)
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    answer = body["answer"]
    assert answer["engine"] == "rules" and "waking up" in answer["reason"] and "[DAE-BLIGHT-01]" in body["spoken_response_bn"]
    assert [s["doc_id"] for s in answer["sources"]] == ["DAE-BLIGHT-01"] and answer["verified_from_library"], answer
    # The field guides are part of the lookup: a rice fertiliser question is answered from the rice fertiliser guide.
    body = client.post("/edge/voice-interact", json={"text": "ধানে কোন সার কখন দিতে হয়?"}).json()
    assert [s["doc_id"] for s in body["answer"]["sources"]] == ["BRRI-RICE-FERT-01"], body["answer"]
    assert body["answer"]["sources"][0]["title"] != "BRRI-RICE-FERT-01" and body["answer"]["verified_from_library"], body["answer"]
    # Retrieval always returns something: a document about another subject (a brinjal guide for a cattle disease, a tomato
    # guide for mango flowers) is not presented as the answer.
    for outside in ("গরুর খুরা রোগ হলে কী করব?", "আম গাছে মুকুল ঝরে যায় কেন?"):
        body = client.post("/edge/voice-interact", json={"text": outside}).json()
        assert body["spoken_response_bn"] == ae.NOT_COVERED_BN and not body["answer"]["verified_from_library"], body["answer"]
        assert not body["answer"]["sources"], body["answer"]

    use_stub()
    body = client.post("/edge/voice-interact", json={"text": BLIGHT}).json()
    answer, retrieved = body["answer"], {s.source for s in rag.verified_context}
    assert body["status"] == "COMPLETED" and body["orchestration"] is None and body["follow_up_question_bn"] is None, body
    assert answer["mode"] == "advisory" and answer["engine"] == "llm" and answer["guard"] == "passed", answer
    assert answer["sources"] and {s["doc_id"] for s in answer["sources"]} <= retrieved, (answer, retrieved)
    assert "[DAE-BLIGHT-01]" in body["spoken_response_bn"] and "DAE-" not in body["voice"]["ssml"], body["voice"]["ssml"]
    use_stub()   # with a district the weather and VPD strips reach the model; GraphRAG routes no longer crowd them out
    client.post("/edge/voice-interact", json={"text": BLIGHT, "district": "Rangpur", "upazila": "Mithapukur"})
    prompt = json.loads(next(r for r in STUB.requests if r.url.path == "/api/generate").content)["prompt"]
    assert "টুলের ফলাফল:\n- Weather near" in prompt and "- VPD" in prompt and prompt.count("Cold Storage") <= 1, prompt

    # A price question with a district: the market tool's strip reaches the model, labelled as a model estimate, and the
    # cold-storage routes come separately; a route's tariff given as today's price, or a DAM price without the label, fails.
    price = {"text": "আলুর দাম কত এখন?", "district": "Rangpur", "upazila": "Mithapukur"}
    for mode, verdict in (("path_price", "replaced"), ("dam_bare", "replaced"), ("dam_qualified", "passed")):
        use_stub(mode=mode)
        body = client.post("/edge/voice-interact", json=price).json()
        prompt = json.loads(next(r for r in STUB.requests if r.url.path == "/api/generate").content)["prompt"]
        assert f"- {ae.MODELLED_BN}: DAM today in Rangpur" in prompt and "হিমাগার ও বাজারের পথ" in prompt, prompt
        assert body["answer"]["guard"] == verdict, (mode, body["answer"])
        assert verdict == "passed" or ("route" if mode == "path_price" else "model estimate") in body["answer"]["reason"]


async def status_checks() -> None:
    # httpx raises InvalidURL (not an HTTPError) for a non-numeric port; the ping must swallow it, not raise
    await model_status._ping("http://example.test:abc/health", {})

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
    for stub, why in (({"tags_status": 401}, "refused this node's token"), ({"mode": "connect"}, "could not be reached")):
        use_stub(**stub)
        model_status._cache = None
        detail = (await model_status.model_status()).advisor.detail
        assert why in detail and "waking up" not in detail, (stub, detail)

    pinged: list[str] = []

    async def ping(url: str, headers: dict[str, str]) -> None:
        pinged.append(f"{url} {headers.get('Authorization', '')}")

    model_status._ping, model_status._last_warm = ping, float("-inf")
    assert (await model_status.warm())["status"] == "warming"
    await asyncio.sleep(0)
    assert (await model_status.warm())["status"] == "already warming"
    assert f"{REMOTE}/api/tags Bearer stub-token" in pinged and len(pinged) == 1 + bool(model_server.URL), pinged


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
                                        supervisor.decision_lead(state, focus), supervisor.decision_expectation(state), None, False)
    assert meta.mode == "decision" and (meta.latency_ms is not None or "took too long" in meta.reason), meta
    assert (meta.engine == "llm") == (meta.guard == "passed") and (text == rules) == (meta.engine == "rules"), meta
    assert meta.engine == "rules" or (meta.runtime == "ollama on this node" and text.startswith(supervisor.decision_lead(state, focus)))
    return f"live: krishi-bangla:latest answered in {meta.latency_ms} ms; guard {meta.guard} ({meta.reason})"


units_and_guard()
remote_host_checks()
remote_ollama_checks()

with TestClient(app) as client:
    use_stub()
    body = client.post("/edge/voice-interact", json={"preset_id": "rangpur_potato_distress"}).json()
    answer, state = body["answer"], state_of(body)
    assert answer["mode"] == "decision" and answer["engine"] == "llm" and answer["guard"] == "passed", answer
    assert answer["runtime"] == "ollama on the model server" and answer["tokens_per_s"] == 14.0, answer
    spoken = body["spoken_response_bn"]
    assert spoken.startswith("এখন যৌথ ট্রাকে সরাসরি বিক্রি করুন। যৌথ ট্রাকে") and spoken.endswith(supervisor.APPROVAL_BN), spoken
    assert spoken.count(supervisor.DECISION_BN["SELL_POOLED_B2B"]) == 1, "the model's repeat of the opening is dropped"
    assert not re.search(r"[0-9*<]", spoken) and "৪০.৬" in spoken, "digits are Bangla; markup and thinking are gone"
    generate = next(r for r in STUB.requests if r.url.path == "/api/generate")
    sent = json.loads(generate.content)
    assert generate.headers["authorization"] == "Bearer stub-token" and sent["stream"] is False and "think" not in sent
    assert sent["options"] == {"temperature": 0.2, "num_predict": 220} and sent["system"] == ae.DECISION_SYSTEM, sent
    assert "«এখন যৌথ ট্রাকে সরাসরি বিক্রি করুন।»" in sent["prompt"] and "storage_minus" not in sent["prompt"], sent["prompt"]
    assert all(r.headers["authorization"] == "Bearer stub-token" for r in STUB.requests)
    trace = next(e for e in state.trace_events if e.agent_name == "voice_synthesizer")
    assert "worded by gemma4:e4b (ollama on the model server)" in trace.payload_summary, trace.payload_summary

    asyncio.run(decision_cases(state))
    attacks = adversarial(state)
    floors(state)

    use_stub(listed=False)
    for preset in VOICE_PRESETS:   # every rules reply must pass the guard it is the fallback for
        body = client.post("/edge/voice-interact", json={"preset_id": preset}).json()
        preset_state = state_of(body)
        focus = supervisor.reply_focus(preset_state)
        problem = ae.check_decision(body["spoken_response_bn"], ae.compact(supervisor.decision_facts(preset_state, focus)),
                                    supervisor.decision_expectation(preset_state))
        assert problem is None and body["answer"]["engine"] == "rules", (preset, problem, body["spoken_response_bn"])
        assert body["spoken_response_bn"].startswith(supervisor.decision_lead(preset_state, focus)), preset
        if preset == "sunamganj_haor_flood":
            assert focus == "flood" and body["spoken_response_bn"].startswith("হাওরে"), body["spoken_response_bn"]

    floods = flood_drill(client)
    price_question(client)
    writer_failure(client)
    routing_checks(client)
    asyncio.run(advisory_cases(client))
    asyncio.run(status_checks())
    status = client.get("/edge/model-status").json()
    assert set(status) >= {"detector", "speech_to_text", "dialect_retriever", "advisor", "price_forecast", "checked_at"}, status
    print(f"adversarial replies replaced: {attacks} decision, {floods} RED flood drill")
    print(asyncio.run(live_plumbing(state)))
print("answer engine: all checks passed")
