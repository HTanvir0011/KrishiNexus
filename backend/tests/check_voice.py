"""Self-check for the voice path's decision safeguards: the local model's verdict never overrides the tool's, and a place
the farmer names wins over the screen's default district.
Run from backend/:  .venv/Scripts/python -m tests.check_voice   (no Ollama needed: the model's reply is stubbed)"""

import asyncio

from starlette.testclient import TestClient

from edge_node import ollama_local
from edge_node.ollama_local import EDGE_ENGINE, LocalInferenceRequest, Runtime, RuntimeStatus
from main import app

STORE_OR_SELL = "৪০০ কেজি আলু আছে। আজ দাম ৮ টাকা, ৩ মাস পর ২৮ টাকা আশা করছি। রাখব না বেচব?"
FLOOD = "তাহিরপুর হাওরে এপ্রিল মাসে উজানে ৭২ ঘণ্টায় ৩৮০ মিমি বৃষ্টি, রাডারে পানির সংকেত -৮ ডিবি। ধান কাটব কখন?"


async def answer(prompt: str, reply: str | None) -> tuple[str, str]:
    """The local model's answer when the runtime replies `reply` (None: no runtime reachable)."""
    async def probe() -> list[RuntimeStatus]:
        return [RuntimeStatus(runtime=Runtime.OLLAMA, endpoint="stub", reachable=reply is not None,
                              models=["krishi-bangla:latest"], detail="stub")]

    async def live(*_args, **_kwargs):
        return ("ollama", reply, 100, 40, 900.0, 12.0, 1600.0) if reply is not None else None

    EDGE_ENGINE.probe_runtimes, EDGE_ENGINE._live = probe, live
    result = await EDGE_ENGINE.run_local_inference(LocalInferenceRequest(prompt=prompt, model_name="krishi-bangla-1.5b"))
    return result.output_text, result.generated_by


async def guard_checks() -> None:
    _, _, verdict = await ollama_local._tool_result(STORE_OR_SELL)
    label, tool_answer, _ = verdict
    wrong = next(v for v in ollama_local.VERDICT_DECISION_BN if v != label)
    # A model reply with another verdict is replaced by the tool's answer, in the trained format.
    text, by = await answer(STORE_OR_SELL, f"<arbitrage_math_trace>…</arbitrage_math_trace> {wrong}: …")
    assert text == tool_answer and "differed" in by, (text, by)
    # A reply that agrees keeps the model's own wording.
    agreeing = f"<arbitrage_math_trace>model working</arbitrage_math_trace> {label}: model words"
    text, by = await answer(STORE_OR_SELL, agreeing)
    assert text == agreeing and "differed" not in by, (text, by)
    # No runtime: the tool's answer, not a retrieval summary.
    text, by = await answer(STORE_OR_SELL, None)
    assert text == tool_answer and "tool's answer" in by, (text, by)

    _, _, flood = await ollama_local._tool_result(FLOOD)
    alert, flood_answer, _ = flood
    other = next(a for a in ("(RED)", "(GREEN)") if a != alert)
    text, _ = await answer(FLOOD, f"তাহিরপুর হাওরে বাঁধ ভাঙার সম্ভাবনা ১০% {other}। …")
    assert text == flood_answer and alert in text, (alert, text)


asyncio.run(guard_checks())

with TestClient(app) as client:
    # The screen defaulted to Rangpur, but the farmer says Bogura, Shibganj: the farmer's words win.
    said = "আমি বগুড়ার শিবগঞ্জ থেকে বলছি, ১০ মণ আলু আছে, ফড়িয়া ১২ টাকা কেজি দিতে চায়। কী করব?"
    body = client.post("/edge/voice-interact", json={"text": said, "district": "Rangpur", "upazila": "Mithapukur"}).json()
    state = body["orchestration"]["state"]
    assert state["district"] == "Bogura" and state["upazila"] == "Shibganj", (state["district"], state["upazila"])
    # Without a place in the words, the screen's district still applies.
    plain = client.post("/edge/voice-interact", json={"text": "১০ মণ আলু আছে, ফড়িয়া ১২ টাকা কেজি দিতে চায়। কী করব?",
                                                      "district": "Rangpur", "upazila": "Mithapukur"}).json()
    assert plain["orchestration"]["state"]["district"] == "Rangpur", plain["orchestration"]["state"]["district"]
print("voice: all checks passed")
