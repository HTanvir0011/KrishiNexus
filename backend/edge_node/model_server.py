"""Client for the KrishiNexus model server (deploy/model-server): the trained potato detector, the Bangla speech model and
the dialect retriever, for nodes too small to hold them. The hosted demo has 512 MB; the three need about 2 GB.

Set KNX_MODEL_SERVER_URL (and KNX_MODEL_SERVER_TOKEN when the server requires one). Unset, unreachable, asleep or
slow, every caller falls back to what the node does on its own and says so; nothing here is required to run.
"""

from __future__ import annotations

import os
from typing import Any

import httpx

URL = os.getenv("KNX_MODEL_SERVER_URL", "").rstrip("/")
TOKEN = os.getenv("KNX_MODEL_SERVER_TOKEN")
_client: httpx.Client | None = None   # a self-check routes calls to the server app in-process (tests/check_model_server.py)


class ModelServerError(Exception):
    """The model server is not configured, not reachable, or refused the request."""


def configured() -> bool:
    return bool(URL) or _client is not None


def post(path: str, body: dict[str, Any], timeout: float) -> dict[str, Any]:
    if not configured():
        raise ModelServerError("no model server configured")
    headers = {"Authorization": f"Bearer {TOKEN}"} if TOKEN else {}
    try:
        response = (_client.post(path, json=body, headers=headers, timeout=timeout) if _client is not None
                    else httpx.post(f"{URL}{path}", json=body, headers=headers, timeout=timeout))
    except httpx.HTTPError as exc:
        raise ModelServerError(f"model server unreachable or slow ({type(exc).__name__})") from exc
    if response.status_code != 200:
        try:
            detail = response.json().get("detail", "")
        except ValueError:
            detail = ""
        raise ModelServerError(f"model server answered {response.status_code}{f': {detail}' if detail else ''}")
    return response.json()
