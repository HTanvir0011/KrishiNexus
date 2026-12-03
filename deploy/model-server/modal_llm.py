"""The advisor language model on Modal (https://modal.com): Ollama in one container that scales to zero, behind a small
front (llm_front.py) that exposes only what a node needs. Run these from the repository root with a Python that has
`modal` installed and `modal token new` done:

    modal deploy deploy/model-server/modal_llm.py                              # the endpoint; prints its URL
    modal run deploy/model-server/modal_llm.py::pull --models gemma4:26b-a4b-it-qat   # download a model into the volume
    modal volume put krishinexus-ollama backend/models/lora/krishi-bangla-q8_0.gguf /import/krishi-bangla-q8_0.gguf
    modal volume put krishinexus-ollama backend/models/lora/Modelfile /import/Modelfile
    modal run deploy/model-server/modal_llm.py::create                         # register the fine-tuned krishi-bangla

A node uses it as it would a local Ollama: KNX_OLLAMA_HOST=<that URL>, KNX_ADVISOR_MODEL=<MODELS[0]>.

Two parts, so that junk traffic can never keep the model container alive:
- `web`: the front, on a quarter of a CPU. It validates and rate-limits, and enforces a daily compute budget.
- `Advisor`: the model container. It starts only when the front asks, loads the models, and sleeps after SCALEDOWN_S idle.

The model: gemma4:26b-a4b-it-qat is Gemma 4 26B-A4B, a mixture-of-experts model that uses about 4B of its 26B parameters
for each token, in Google's quantization-aware 4-bit build. That is what makes it usable on CPUs: measured on 16 cores
it reads a prompt at about 125 tokens a second and writes at about 18, so a decision reply takes 8-11 s and cited
advice about 14 s. The q4_K_M build of the same model wrote at 10 tokens a second. On the same six Bangla cases it beat
gemma4:e4b (which softened limits and dropped product names) and Qwen 3.6 35B-A3B (slower in Bangla, drifted from sources).

Hardware: Modal gives GPUs only to workspaces with a payment method, so this runs on CPUs by default (GPU = None).
With a payment method, set GPU = "L4": replies then take a few seconds.
Billing: see CPUS below; Modal's Starter plan includes $30 of compute a month and stops (never charges) without a card.
"""

import subprocess
import threading
import time
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
MODELS = ["gemma4:26b-a4b-it-qat", "krishi-bangla:latest"]   # the first words farmers' replies; the second is our fine-tuned model
GPU = None                     # "L4" once the workspace has a payment method
CPUS, MEMORY_MIB = 16, 32768    # physical cores, all reserved; about $1 an hour while the container is up
SCALEDOWN_S = 600              # an idle container stays this long, so a visitor's next question is not a cold start
BUDGET_S = 8 * 3600            # container seconds a day (about $8); past it the front stops waking the model until midnight UTC
MONTH_BUDGET_S = 16 * 3600     # and a month (about $16), so the other model server keeps its share of the $30 credit
OLLAMA = "http://127.0.0.1:11434"

ollama_image = (
    modal.Image.from_registry("ollama/ollama:0.40.19", add_python="3.12")
    .entrypoint([])
    .pip_install("httpx==0.28.1")
    # Bound to loopback: only this container reaches Ollama's full API. Models stay loaded while the container lives.
    # One reply at a time: on CPUs two parallel replies each take twice as long. Four model slots, because with two
    # each call to one model unloaded the other (measured: 7 s of loading and a third of the speed on every reply).
    .env({"OLLAMA_HOST": "127.0.0.1:11434", "OLLAMA_KEEP_ALIVE": "-1", "OLLAMA_MAX_LOADED_MODELS": "4",
          "OLLAMA_NUM_PARALLEL": "1", "OLLAMA_CONTEXT_LENGTH": "8192"})
)
front_image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install("fastapi==0.159.1")
    .add_local_file(HERE / "llm_front.py", "/root/llm_front.py")
)
app = modal.App("krishinexus-llm")
weights = modal.Volume.from_name("krishinexus-ollama", create_if_missing=True)
state = modal.Dict.from_name("krishinexus-llm-state", create_if_missing=True)   # the model container's heartbeat


def day_month(t: float) -> str:
    return time.strftime("%Y-%m", time.gmtime(t))


def _serve() -> subprocess.Popen:
    import httpx

    process = subprocess.Popen(["ollama", "serve"])
    for _ in range(120):
        try:
            if httpx.get(f"{OLLAMA}/api/tags", timeout=2).status_code == 200:
                return process
        except httpx.HTTPError:
            pass
        time.sleep(0.5)
    raise RuntimeError("ollama serve did not start")


# cpu is (request, limit), kept equal: a burst to 32 threads read prompts 3x faster but halved the writing speed (measured).
@app.cls(image=ollama_image, gpu=GPU, cpu=(CPUS, CPUS), memory=MEMORY_MIB, volumes={"/root/.ollama": weights},
         scaledown_window=SCALEDOWN_S, max_containers=1, timeout=180, startup_timeout=900)
@modal.concurrent(max_inputs=2)
class Advisor:
    @modal.enter()
    def start(self) -> None:
        import httpx

        self.lock, self.tick = threading.Lock(), time.time()
        self.process = _serve()
        installed = {m["name"] for m in httpx.get(f"{OLLAMA}/api/tags", timeout=10).json()["models"]}
        self.models = [m for m in MODELS if m in installed]
        self.thinkers = set()
        for model in self.models:
            shown = httpx.post(f"{OLLAMA}/api/show", json={"model": model}, timeout=30).json()
            if "thinking" in shown.get("capabilities", []):
                self.thinkers.add(model)   # replies must be the answer itself, quickly: thinking is switched off
            httpx.post(f"{OLLAMA}/api/generate", json={"model": model, "keep_alive": -1}, timeout=800)   # into memory
        self._beat()

    def _beat(self, up: bool = True) -> None:
        """Tell the front this container is alive until its idle window ends, and add the time since the last beat."""
        import httpx

        with self.lock:
            now = time.time()
            day, month, last = time.strftime("%Y-%m-%d", time.gmtime(now)), day_month(now), state.get("advisor", {})
            used = (last.get("used_s", 0.0) if last.get("day") == day else 0.0) + now - self.tick
            used_month = (last.get("used_month_s", 0.0) if last.get("month") == month else 0.0) + now - self.tick
            self.tick = now
            try:
                vram = {m["name"]: m.get("size_vram", 0) for m in httpx.get(f"{OLLAMA}/api/ps", timeout=5).json()["models"]}
            except (httpx.HTTPError, ValueError, KeyError):
                vram = {}
            state["advisor"] = {"ready_until": now + SCALEDOWN_S - 45 if up else 0, "day": day, "used_s": used,
                                "month": month, "used_month_s": used_month,
                                "models": [{"name": m, "size_vram": vram.get(m, 0)} for m in self.models]}

    @modal.method()
    def warm(self) -> list[str]:
        self._beat()
        return self.models

    @modal.method()
    def generate(self, payload: dict) -> dict:
        import httpx

        if payload.get("model") in self.thinkers:
            payload = {**payload, "think": False}
        try:
            response = httpx.post(f"{OLLAMA}/api/generate", json=payload, timeout=150)
            body = response.json()
            body.pop("context", None)   # the token ids of the whole exchange: large, and no caller uses them
            out = {"status": response.status_code, "body": body}
        except (httpx.HTTPError, ValueError) as exc:
            out = {"status": 502, "body": {"error": f"the model runtime did not answer ({type(exc).__name__})"}}
        self._beat()
        return out

    @modal.exit()
    def stop(self) -> None:
        self._beat(up=False)
        self.process.terminate()


@app.function(image=front_image, cpu=0.25, memory=256, scaledown_window=1200, max_containers=1, timeout=120)
@modal.concurrent(max_inputs=40)
@modal.asgi_app(label="krishinexus-llm")
def web():  # type: ignore[no-untyped-def]
    from llm_front import build

    async def status() -> dict:
        return await state.get.aio("advisor", {})

    async def generate(payload: dict) -> dict:
        return await Advisor().generate.remote.aio(payload)

    async def wake() -> None:
        await Advisor().warm.spawn.aio()

    # shortcut: no caller token; the URL is unpublished, callers are rate-limited and the model has a daily budget.
    # Add a Modal Secret and check KNX_MODEL_SERVER_TOKEN in llm_front when the URL has to be public.
    return build(status, generate, wake, models=MODELS, budget_s=BUDGET_S, month_budget_s=MONTH_BUDGET_S)


@app.function(image=ollama_image, volumes={"/root/.ollama": weights}, timeout=3600)
def pull(models: str) -> None:
    """Download models from the Ollama library into the volume: --models gemma4:e4b,gemma4:12b"""
    process = _serve()
    for model in models.split(","):
        subprocess.run(["ollama", "pull", model.strip()], check=True)
    subprocess.run(["ollama", "list"], check=True)
    process.terminate()
    process.wait()
    weights.commit()


@app.function(image=ollama_image, volumes={"/root/.ollama": weights}, timeout=1800)
def create(name: str = "krishi-bangla", modelfile: str = "/root/.ollama/import/Modelfile") -> None:
    """Register a GGUF uploaded to the volume (see the module docstring) under a model name."""
    process = _serve()
    subprocess.run(["ollama", "create", name, "-f", modelfile], check=True)
    subprocess.run(["ollama", "list"], check=True)
    process.terminate()
    process.wait()
    weights.commit()
