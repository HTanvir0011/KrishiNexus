"""Self-check for the model server (deploy/model-server/app.py) and the hosted node's client (edge_node.model_server):
a node without weights grades a potato photo with the server's cascade, transcribes with its Whisper, and ranks with its
dialect retriever; when the server cannot answer, each falls back to what the node does alone and says so.
Needs the trained weights in backend/models (yolo/run2, whisper, retrieval); skips what is missing.
Run from backend/:  .venv/Scripts/python -m tests.check_model_server"""

import base64
import importlib.util
import sys
from pathlib import Path

from starlette.testclient import TestClient

from edge_node import bangla_voice, model_server, optical_grader
from rag import dialect_encoder, hybrid_retriever
from tests.photos import photo, textured_heap

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("model_server_app", ROOT / "deploy" / "model-server" / "app.py")
server_app = importlib.util.module_from_spec(spec)
sys.modules["model_server_app"] = server_app
spec.loader.exec_module(server_app)
from main import app  # noqa: E402

server = TestClient(server_app.app)
health = server.get("/health").json()
print("model server:", health)

# The hosted node: no weights of its own, the model server in their place.
optical_grader.yolo_detect = lambda *a, **k: None
bangla_voice.local_speech_to_text = lambda: False
model_server._client = server

with TestClient(app) as client:
    heap = textured_heap()

    def grade() -> dict:
        res = client.post("/edge/grade-crop", json={"crop": "Cardinal Potato", "image_base64": heap})
        assert res.status_code == 200, res.text[:300]
        return res.json()

    if health["detector"]:
        remote = grade()
        assert remote["inspector_model_version"] == optical_grader.INSPECTOR_MODEL_VERSION, remote["inspector_model_version"]
        assert any("Diamant segmenter" in r for r in remote["grading_reasons"]), remote["grading_reasons"]
        assert client.post("/edge/grade-crop", json={"crop": "Cardinal Potato", "image_base64": photo("clutter")}).status_code == 422
        print("detect: graded by", remote["inference_backend"], "->", remote["grade_letter"], len(remote["bounding_boxes"]), "boxes")

    if health["speech_to_text"]:
        assert client.get("/health").json()["speech_to_text"] is True
        said = "আমার দশ মণ আলু আছে।"
        mp3 = client.post("/edge/tts", json={"text": said})
        if mp3.status_code == 200:   # the online voice needs internet; without it this part is skipped
            heard = client.post("/edge/voice-interact", json={
                "audio_base64": "data:audio/mpeg;base64," + base64.b64encode(mp3.content).decode()}).json()
            assert "on the model server" in heard["transcription"]["stt_backend"], heard["transcription"]["stt_backend"]
            print("transcribe:", heard["transcription"]["raw_transcript"])

    if health["dialect_retriever"]:
        dialect_encoder.MODEL_DIR = Path("no-local-model")
        dialect_encoder.get_dialect_encoder.cache_clear()
        retriever = hybrid_retriever.HybridRetriever()
        assert getattr(retriever.dialect, "remote", False) and retriever.doc_passages is None
        hits = retriever.search("এলা আলু বেচমু না হিমাগারত থুমু?", question="এলা আলু বেচমু না হিমাগারত থুমু?")
        assert hits and retriever.doc_passages is not None
        print("embed: top document", hits[0].doc_id)

    # The server stops answering: every path falls back and says so.
    class Down:
        def post(self, *_a, **_k):
            raise model_server.httpx.ConnectError("down")
    model_server._client = Down()
    fallback = grade()
    assert fallback["inference_backend"] == "classical-cv", fallback["inference_backend"]
    assert any("model server was not used" in r for r in fallback["grading_reasons"]), fallback["grading_reasons"]
    refused = client.post("/edge/voice-interact", json={"audio_base64": "data:audio/mpeg;base64,AAAA"})
    assert refused.status_code == 422 and "model server" in refused.text, refused.text[:200]
    if health["dialect_retriever"]:
        assert retriever._dialect_probabilities("নতুন প্রশ্ন") is None   # ranks without it, no error
print("model server: all checks passed")
