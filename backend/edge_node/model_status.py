"""Which trained models can answer right now (GET /edge/model-status), and a wake-up call for the ones that sleep
(POST /edge/warm): the model servers scale to zero, so a page a person opens asks them to start before the first question.
"""

from __future__ import annotations

from config import now_bdt
from schemas.answer_models import ModelReadiness, ModelStatusReport


async def model_status() -> ModelStatusReport:
    unknown = ModelReadiness(name="unknown", where="not installed", ready=False, detail="status check not implemented yet")
    return ModelStatusReport(detector=unknown, speech_to_text=unknown, dialect_retriever=unknown, advisor=unknown,
                             price_forecast=unknown, checked_at=now_bdt().isoformat())


async def warm() -> dict[str, str]:
    """Ask sleeping model servers to start; returns at once."""
    return {"status": "not implemented"}
