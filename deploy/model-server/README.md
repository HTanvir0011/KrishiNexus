---
title: KrishiNexus Models
emoji: 🥔
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
license: agpl-3.0
short_description: Potato grader, Bangla speech-to-text, dialect retriever
---

# KrishiNexus model server

The trained models of [KrishiNexus OS](https://tanvir.health), served to its hosted demo, which runs on a 512 MB
server and cannot hold them. Source: [github.com/HTanvir0011/KrishiNexus](https://github.com/HTanvir0011/KrishiNexus)
(`deploy/model-server/`). The demo calls this server only for the model step; grading rules, certificates and
decisions stay on the demo, and it falls back to its own simpler methods when this server is asleep or slow.

| Endpoint | Model | What it returns |
|---|---|---|
| `POST /detect` | `yolov11n-krishi-bd-v2.1`: two-stage YOLO11n-seg trained on the Diamant potato dataset (finds each potato, then segments scab, rot, greening and damage) | per-potato boxes, labels and defect area, the model's measured test scores, and a warning when potatoes are too small in the photo |
| `POST /transcribe` | `krishi-whisper-bn-v1`: Whisper Small fine-tuned on Common Voice 13 Bengali (int8, faster-whisper) | the Bangla transcript, a confidence and the audio length |
| `POST /embed` | `krishi-dialect-e5-small-v1`: multilingual-e5-small fine-tuned on dialect questions (int8 ONNX) | sentence vectors for ranking knowledge documents |
| `GET /health` | | which models are installed |

Measured results, including the targets each model missed, are in the repository's `docs/training-plan.md`.

**Data:** photos and recordings are processed in memory and dropped; nothing is stored and request bodies are not
logged. POST calls are rate-limited per visitor (60 a minute); setting the `KNX_MODEL_SERVER_TOKEN` secret here and
on the caller makes them require that token too.

**Licences:** the detector was trained with Ultralytics YOLO (AGPL-3.0), hence this Space's licence, on the Diamant
Potato Dataset (CC BY 4.0). Whisper is MIT and Common Voice CC0; multilingual-e5-small is MIT.

## Advisor language model

A second, separate server in this folder: the language model that words farmers' replies. It is the Modal app
`krishinexus-llm`. It is not part of the server above, and `publish.py` does not deploy it.

| File | What it is |
|---|---|
| `modal_llm.py` | The Modal app: Ollama 0.40.19 in one container (16 reserved CPU cores, 32 GiB, no GPU) that starts when the front asks and sleeps after 10 idle minutes, plus the `pull` and `create` jobs that put models into its volume |
| `llm_front.py` | The front, the only part the internet reaches: pure FastAPI on a quarter of a CPU. It validates, rate-limits and enforces the compute budget |
| `tests/check_llm_front.py` | Self-check for the front, with a fake model container behind it |

It serves `gemma4:26b-a4b-it-qat` (Gemma 4 26B-A4B, Google's quantization-aware 4-bit build), which words the replies,
and the fine-tuned `krishi-bangla:latest`.

| Endpoint | What it returns |
|---|---|
| `GET /api/tags`, `GET /api/ps` | the served models that can answer now. While the container is asleep the list is empty and the front asks it to start |
| `POST /api/generate` | one reply, not streamed. Only `model`, `prompt`, `system` and the options `temperature`, `top_p`, `top_k`, `num_predict`, `seed`, `stop` and `repeat_penalty` are passed on |
| `GET /health` | the models served, the models ready, the compute seconds used today and this month, and whether a budget is spent |

Nothing else of Ollama's API is exposed: no pull, delete, create, chat or embeddings.

**Limits:** 30 generations and 240 reads a minute per caller address; a reply holds at most 512 tokens; prompt and
system together at most 24,000 characters. The model container may run 8 hours a day and 16 hours a month; past
either, the front stops waking it. The front checks no caller token, so keep its URL unpublished.

**Status codes:** 503 while the model is asleep or a budget is spent, 429 rate limit, 504 after 60 s without an
answer, 404 for a model it does not serve, 413 oversize, 422 bad body, 502 runtime error.

Deploy from the repository root, with a Python that has `modal` installed and `modal token new` done:

```bash
modal deploy deploy/model-server/modal_llm.py                                     # the endpoint; prints its URL
modal run deploy/model-server/modal_llm.py::pull --models gemma4:26b-a4b-it-qat   # download the model into the volume
modal volume put krishinexus-ollama backend/models/lora/krishi-bangla-q8_0.gguf /import/krishi-bangla-q8_0.gguf
modal volume put krishinexus-ollama backend/models/lora/Modelfile /import/Modelfile
modal run deploy/model-server/modal_llm.py::create                                # register the fine-tuned krishi-bangla
```

A node uses it as it would a local Ollama: `KNX_OLLAMA_HOST=<that URL>` and `KNX_ADVISOR_MODEL=gemma4:26b-a4b-it-qat`.
For a GPU, set `GPU = "L4"` in `modal_llm.py` (Modal gives GPUs only to workspaces with a payment method).

Self-check, from the repository root, with a Python that has FastAPI and httpx (the backend's virtual environment
does). It needs no Modal account and prints `llm front: all checks passed`:

```bash
python deploy/model-server/tests/check_llm_front.py
```

Measured speeds, the model comparison, the cost and the node's settings are in the repository's `docs/deployment.md`.
