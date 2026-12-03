"""Self-check for the advisor model server's front (deploy/model-server/llm_front.py), with a fake model container behind it:
only the three routes exist, a sleeping container is woken and never waited on, requests are cleaned and capped, callers are
rate-limited, and a spent daily budget stops both generation and wake-ups.
Run from the repository root:  backend/.venv/Scripts/python deploy/model-server/tests/check_llm_front.py"""

import asyncio
import sys
import time
from pathlib import Path

from starlette.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm_front  # noqa: E402

MODELS = ["advisor:12b", "krishi-bangla:latest"]
clock = {"t": 1_800_000_000.0}
record: dict = {}
calls = {"wake": 0, "generate": []}
slow = {"s": 0.0}


async def status() -> dict:
    return record


async def generate(payload: dict) -> dict:
    calls["generate"].append(payload)
    await asyncio.sleep(slow["s"])
    if payload["prompt"] == "boom":
        return {"status": 500, "body": {"error": "out of memory"}}
    return {"status": 200, "body": {"model": payload["model"], "response": "উত্তর", "eval_count": 5, "eval_duration": 10**8}}


async def wake() -> None:
    calls["wake"] += 1


def today() -> str:
    return time.strftime("%Y-%m-%d", time.gmtime(clock["t"]))


def this_month() -> str:
    return time.strftime("%Y-%m", time.gmtime(clock["t"]))


client = TestClient(llm_front.build(status, generate, wake, models=MODELS, budget_s=100, month_budget_s=250,
                                    now=lambda: clock["t"]))
ask = {"model": "advisor:12b", "prompt": "আলু কখন বেচব?", "system": "বাংলায় উত্তর দিন।", "stream": True,
       "options": {"num_predict": 99999, "temperature": 0.2, "num_gpu": 0}, "keep_alive": "24h", "raw": True, "images": ["x"]}

# Asleep: nothing is listed, the container is woken once (not on every call), and a generate is refused at once.
assert client.get("/api/tags").json() == {"models": []}
assert client.get("/api/ps").json() == {"models": []}
assert calls["wake"] == 1, calls
refused = client.post("/api/generate", json=ask)
assert refused.status_code == 503 and "asleep" in refused.json()["detail"], refused.text
assert calls["wake"] == 1 and calls["generate"] == [], calls
clock["t"] += llm_front.WAKE_EVERY_S + 1
client.get("/api/tags")
assert calls["wake"] == 2, calls

# Awake: the models are listed with their GPU memory, and only the cleaned request reaches the model.
record.update(ready_until=clock["t"] + 500, day=today(), used_s=10.0,
              models=[{"name": "advisor:12b", "size_vram": 8 * 2**30}, {"name": "someone-elses:1b", "size_vram": 1}])
assert [m["name"] for m in client.get("/api/tags").json()["models"]] == ["advisor:12b"]
assert client.get("/api/ps").json()["models"][0]["size_vram"] == 8 * 2**30
answer = client.post("/api/generate", json=ask)
assert answer.status_code == 200 and answer.json()["response"] == "উত্তর", answer.text
sent = calls["generate"][-1]
assert sent == {"model": "advisor:12b", "prompt": ask["prompt"], "system": ask["system"], "stream": False,
                "options": {"num_predict": llm_front.MAX_PREDICT, "temperature": 0.2}, "keep_alive": -1}, sent
assert calls["wake"] == 2, "an awake container is not woken again"

# What is refused: other models, a model that is allowed but not loaded, bad bodies, oversized prompts, other routes.
assert client.post("/api/generate", json={**ask, "model": "someone-elses:1b"}).status_code == 404
assert client.post("/api/generate", json={**ask, "model": "krishi-bangla:latest"}).status_code == 503
assert client.post("/api/generate", json={**ask, "prompt": "  "}).status_code == 422
assert client.post("/api/generate", json=[1, 2]).status_code == 422
assert client.post("/api/generate", content=b"not json").status_code == 422
assert client.post("/api/generate", json={**ask, "options": {"num_predict": "many"}}).status_code == 422
assert client.post("/api/generate", json={**ask, "prompt": "x" * (llm_front.MAX_CHARS + 1)}).status_code == 413
for method, path in [("post", "/api/pull"), ("delete", "/api/delete"), ("post", "/api/create"), ("post", "/api/chat"),
                     ("post", "/api/embed"), ("post", "/api/show"), ("get", "/docs"), ("get", "/openapi.json")]:
    assert getattr(client, method)(path).status_code in (404, 405), path
assert client.post("/api/generate", json={**ask, "prompt": "boom"}).status_code == 502

# A model container that was replaced and is cold again: the caller gets 504, not an endless wait.
llm_front.GENERATE_WAIT_S, slow["s"] = 0.05, 0.5
assert client.post("/api/generate", json=ask).status_code == 504
llm_front.GENERATE_WAIT_S, slow["s"] = 60, 0.0

# The idle window passed: asleep again.
clock["t"] = record["ready_until"] + 1
assert client.get("/api/tags").json() == {"models": []}

# The daily budget is spent: no generation and no more wake-ups, until the next day.
record.update(ready_until=clock["t"] + 500, used_s=100.0, day=today())
health = client.get("/health").json()
assert health["budget_spent"] is True and health["serves"] == MODELS, health
record.update(ready_until=0)
woken = calls["wake"]
clock["t"] += llm_front.WAKE_EVERY_S + 1
spent = client.post("/api/generate", json=ask)
assert spent.status_code == 503 and "budget" in spent.json()["detail"] and calls["wake"] == woken, spent.text
clock["t"] += 86_400
client.get("/api/tags")
assert calls["wake"] == woken + 1, "a new day has a new budget"

# The month's budget is spent: no wake-ups even on a new day, until the next month.
record.update(ready_until=0, day=today(), used_s=0.0, month=this_month(), used_month_s=250.0)
woken = calls["wake"]
clock["t"] += llm_front.WAKE_EVERY_S + 1
assert client.post("/api/generate", json=ask).status_code == 503 and calls["wake"] == woken
assert client.get("/health").json()["compute_seconds_this_month"] == 250
record.update(used_month_s=0.0)

# Rate limit per caller address.
record.update(ready_until=clock["t"] + 500, day=today(), used_s=0.0)
codes = [client.post("/api/generate", json=ask).status_code for _ in range(llm_front.GENERATE_PER_MIN + 1)]
assert codes[-1] == 429 and codes[0] == 200, codes
clock["t"] += 61
assert client.post("/api/generate", json=ask).status_code == 200

print("llm front: all checks passed")
