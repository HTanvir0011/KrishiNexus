"""Wire models for the answer engine: who wrote a farmer's reply, what it was checked against, and which trained models
are ready. Shared by the agents (backend), the web app and the phone app; fields are additive and optional on the wire.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class AnswerSource(BaseModel):
    doc_id: str
    title: str


class AnswerMeta(BaseModel):
    """How the Bangla reply was produced. The tools decide; a language model only words the reply, and its text is shown
    only when its numbers and its decision match the tools' (``guard``)."""

    mode: Literal["decision", "advisory", "clarification"] = Field(
        description="decision: a sell/store/flood plan from the agents; advisory: a farming question answered from the "
                    "knowledge library; clarification: the node asked the farmer for a missing detail.")
    engine: Literal["llm", "rules"] = Field(description="llm: a language model worded the reply; rules: fixed sentences.")
    model: str | None = Field(default=None, description="The model's name when engine is llm, e.g. 'gemma3:12b'.")
    runtime: str | None = Field(default=None, description="Where it ran, e.g. 'ollama on the model server'.")
    guard: Literal["passed", "replaced", "not_needed"] = Field(
        default="not_needed",
        description="passed: the model's numbers and decision match the tools'; replaced: they did not, so the rules "
                    "reply is shown; not_needed: no model text was used.")
    reason: str = Field(default="", description="One plain sentence, e.g. why the rules reply is shown.")
    sources: list[AnswerSource] = Field(default_factory=list, description="Knowledge documents the reply cites.")
    verified_from_library: bool = Field(
        default=True, description="False when the reply is general guidance the knowledge library does not cover.")
    latency_ms: float | None = None
    tokens_per_s: float | None = None


class ModelReadiness(BaseModel):
    name: str
    where: Literal["this node", "model server", "not installed"]
    ready: bool
    detail: str = ""


class ModelStatusReport(BaseModel):
    """GET /edge/model-status: the trained models behind the demo and whether each can answer right now."""

    detector: ModelReadiness
    speech_to_text: ModelReadiness
    dialect_retriever: ModelReadiness
    advisor: ModelReadiness
    price_forecast: ModelReadiness
    checked_at: str
