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
