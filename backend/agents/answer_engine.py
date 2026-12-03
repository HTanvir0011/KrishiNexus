"""Answer engine: the agents decide, a language model words the farmer's reply, and a guard keeps it to the facts.

The writer is an Ollama-compatible server at KNX_OLLAMA_HOST (this node's Ollama, or our advisor model server, which speaks
GET /api/tags, GET /api/ps and POST /api/generate) running KNX_ADVISOR_MODEL. In a decision reply the opening sentences
(the decision, and a flood alert's advice) are the agents' own fixed sentences; the model words only what follows, and its
text reaches a farmer only when every number in it is one of the facts in the right unit and on the right fact, it gives
no advice against the decision or the alert, and it is plain Bangla. Otherwise, and whenever the model is not listed (the
server is asleep), busy, slow, or the node is offline, the rules reply (fixed Bangla sentences) is shown and AnswerMeta
says why. Advisory questions are answered from the knowledge library's passages, citing [DOC-ID].
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import time
import unicodedata
from dataclasses import dataclass, replace
from typing import Any, Literal

import httpx

from config import settings
from edge_node.bangla_voice import VoiceEntities
from edge_node.ollama_local import PROBE_TIMEOUT_S, REMOTE_PROBE_TIMEOUT_S, ollama_headers, ollama_is_remote
from rag.crag_pipeline import RagQueryResult
from rag.hybrid_retriever import content_terms
from rag.knowledge_seed import LIBRARY_DOCS
from schemas.answer_models import AnswerMeta, AnswerSource

try:  # B3's shield for farmer text and passages; the local control-token strip below runs either way
    from guardrails.prompt_shield import shield_user_text
except ImportError:
    shield_user_text = None

logger = logging.getLogger("krishinexus.answer_engine")


def nfc(text: str) -> str:
    # The code base spells য়/ড় with a separate nukta; NFC gives that form for model text and our keywords alike.
    return unicodedata.normalize("NFC", text)


DECISION_TOKENS, ADVISORY_TOKENS, MAX_TOKENS = 220, 300, 350   # about 70 ms a token on the advisor server's CPUs
MAX_REPLY_CHARS = 900
MAX_PASSAGES, PASSAGE_CHARS, MAX_TOOL_STRIPS, MAX_PATHS = 5, 400, 2, 1   # prompt length dominates CPU latency
NOT_COVERED = "NOT_COVERED"
HELPLINE_BN = "নিশ্চিত হতে আপনার উপজেলা কৃষি অফিস বা কৃষি কল সেন্টার ১৬১২৩-এ ফোন করুন।"
NOT_COVERED_BN = f"এই প্রশ্নের যাচাই করা উত্তর আমাদের জ্ঞানভান্ডারে নেই। {HELPLINE_BN}"
OFF_TOPIC_BN = "দুঃখিত, আমি চাষাবাদ, ফসলের রোগ-পোকা, বাজার আর সংরক্ষণের প্রশ্নের উত্তর দিই; এই প্রশ্নটি সেই বিষয়ের বাইরে।"
MODELLED_BN = "মডেলের হিসাব, লাইভ বাজারদর নয়"
WAKING = "the advisor model is waking up"
UNREACHABLE = "the advisor model server could not be reached"
TOKEN_REFUSED = "the advisor model server refused this node's token"
STATUS_REASON = {
    503: WAKING, 429: "the advisor model is busy", 504: "the advisor model took too long", 401: TOKEN_REFUSED,
    403: TOKEN_REFUSED, 404: "the advisor model is not served by the model server",
    413: "the prompt was too long for the advisor model", 422: "the advisor model server refused the request",
    502: "the advisor model's runtime refused the request",
}

_STYLE = ("বাংলাদেশে প্রচলিত শব্দ লিখুন (পানি, সেচ), পশ্চিমবঙ্গের নয় (জল)। 'সর্বোচ্চ', 'অন্তত', 'মধ্যে' এমন সীমা যেমন আছে "
          "তেমন রাখুন; তথ্যে না থাকলে দুটি কথার মধ্যে কারণ-ফল জুড়বেন না।")
DECISION_SYSTEM = (
    "আপনি কৃষিনেক্সাস, বাংলাদেশের কৃষকের বাজার ও সংরক্ষণ পরামর্শক। নিচের তথ্য (JSON) থেকে কৃষককে সহজ, কথ্য বাংলায় উত্তর দিন। "
    "নিয়ম: ১) উত্তরের শুরুর বাক্য আমরা নিজেরাই বলব (নিচে «শুরু» অংশে দেওয়া); সেটি আবার লিখবেন না। আপনি এর পরের ২ থেকে ৪টি ছোট "
    "বাক্য লিখুন: কেন এই সিদ্ধান্ত, আর কৃষক যা জানতে চেয়েছেন তার উত্তর। ২) নতুন বা ভিন্ন কোনো পরামর্শ দেবেন না: বিক্রি, হিমাগারে "
    "রাখা, অপেক্ষা বা ধান কাটা নিয়ে আলাদা নির্দেশ নয়; বন্যার সতর্কতা থাকলে 'ভয় নেই', 'তাড়া নেই', 'ঝুঁকি কম' এমন কথা নয়। ৩) শুধু "
    "JSON-এ থাকা তথ্য ও সংখ্যা ব্যবহার করুন; নতুন সংখ্যা যোগ করবেন না, নিজে হিসাব বা এককের রূপান্তর করবেন না (কেজির দাম মণে "
    "নয়), এক তথ্যের সংখ্যা অন্য তথ্যে বসাবেন না। ৪) বাজারদর (market) বললে একই বাক্যে 'মডেলের হিসাবে' লিখুন, কারণ এগুলো লাইভ "
    "বাজারদর নয়। ৫) সব সংখ্যা অঙ্কে লিখুন (যেমন ২২ টাকা); কথায় সংখ্যা বা 'সাড়ে', 'দেড়' নয়। "
    f"৬) {_STYLE} ৭) শুধু বাংলা; সম্ভাষণ, তালিকা, শিরোনাম বা ইংরেজি নয়; কৃষকের সম্মতি চাইবেন না।")
ADVISORY_SYSTEM = (
    "আপনি কৃষিনেক্সাস, বাংলাদেশের কৃষকের পরামর্শক। নিচে দেওয়া অনুচ্ছেদগুলো থেকেই কৃষকের প্রশ্নের উত্তর সহজ কথ্য বাংলায় দিন। "
    "নিয়ম: ১) অনুচ্ছেদ বা টুলের ফলাফলে নেই এমন কোনো তথ্য, সংখ্যা বা ওষুধের নাম যোগ করবেন না। ২) সংখ্যা অঙ্কে লিখুন। ৩) যে "
    "অনুচ্ছেদ থেকে তথ্য নিলেন, বাক্যের শেষে তার আইডি [আইডি] আকারে দিন; টুলের ফলাফল ও পথের কোনো আইডি নেই। ৪) বাজারদর বললে "
    f"একই বাক্যে 'মডেলের হিসাবে' লিখুন। ৫) অনুচ্ছেদগুলো এই প্রশ্নের উত্তর না দিলে প্রথমে শুধু {NOT_COVERED} লিখুন, তারপর "
    "সর্বোচ্চ ৩টি ছোট বাক্যে সাধারণ ও নিরাপদ পরামর্শ দিন: কোনো ওষুধের নাম, মাত্রা, সংখ্যা বা আইডি নয়। "
    f"৬) {_STYLE} ৭) সর্বোচ্চ ৬টি ছোট বাক্য; তালিকা বা শিরোনাম নয়; শুধু বাংলা।")
GENERAL_SYSTEM = (
    "আপনি কৃষিনেক্সাস, বাংলাদেশের কৃষকের পরামর্শক। আমাদের জ্ঞানভান্ডারে এই প্রশ্নের যাচাই করা উত্তর নেই। তবু সাধারণ ও নিরাপদ "
    "পরামর্শ সর্বোচ্চ ৩টি ছোট বাক্যে সহজ বাংলায় দিন। কোনো ওষুধের নাম, মাত্রা, দাম বা সংখ্যা দেবেন না; কোনো আইডি দেবেন না; "
    f"কৃষি অফিস বা কল সেন্টারের কথা লিখবেন না, সেটা আমরা যোগ করব। {_STYLE}")


# ---------------------------------------------------------------------------
# Writer client
# ---------------------------------------------------------------------------


class WriterUnavailable(Exception):
    """The advisor model cannot word this reply; the message is the reason the farmer's screen shows."""


@dataclass
class Draft:
    text: str
    latency_ms: float
    tokens_per_s: float | None
    cut_off: bool


@dataclass(frozen=True)
class Listing:
    """What GET /api/tags said: the model names, or (names None) why there are none, as the farmer's screen says it."""

    names: list[str] | None
    problem: str = ""


def _http() -> httpx.AsyncClient:
    return httpx.AsyncClient(headers={"User-Agent": f"KrishiNexusOS/{settings.app_version} (answer-engine)"})


def _host() -> str:
    return settings.ollama_host.rstrip("/")


def runtime_label() -> str:
    # Update 3: no hardware claim; the model server may run on CPUs or a GPU.
    return "ollama on the model server" if ollama_is_remote(_host()) else "ollama on this node"


def listed(model: str, names: list[str]) -> bool:
    bare = model.removesuffix(":latest")
    return any(name.removesuffix(":latest") == bare for name in names)


def _fault(problem: str, exc: BaseException | None = None) -> Listing:
    """A probe failure that is not the normal sleeping state (a wrong token, a dead host): logged, not hidden."""
    logger.warning("advisor model probe at %s: %s%s", _host(), problem, f" ({exc!r})" if exc else "")
    return Listing(None, problem)


async def advisor_models(timeout: float | None = None) -> Listing:
    """The models the advisor server lists right now, or why it lists none. A timeout, a 503 and (in write) a model that
    is not listed are the server waking up; anything else is a fault and says what it is."""
    host = _host()
    remote = ollama_is_remote(host)
    wait = timeout or (REMOTE_PROBE_TIMEOUT_S if remote else PROBE_TIMEOUT_S)
    absent = "no advisor model server answered on this node"
    try:
        async with _http() as client:
            # httpx times each read on its own, so a server trickling bytes could outlast it: this caps the whole probe.
            response = await asyncio.wait_for(client.get(f"{host}/api/tags", headers=ollama_headers(host), timeout=wait), wait)
    except (TimeoutError, httpx.TimeoutException):
        return Listing(None, WAKING if remote else absent)
    except httpx.ConnectError as exc:   # refused, DNS or TLS: a local Ollama that is not running is normal
        return _fault(UNREACHABLE, exc) if remote else Listing(None, absent)
    except Exception as exc:   # any other transport fault, or a malformed KNX_OLLAMA_HOST
        return _fault(f"{UNREACHABLE} ({type(exc).__name__})", exc)
    if response.status_code == 503:
        return Listing(None, WAKING)
    if response.status_code != 200:
        return _fault(STATUS_REASON[response.status_code] if response.status_code in (401, 403)
                      else f"the advisor model server answered {response.status_code}")
    try:
        return Listing([str(m["name"]) for m in response.json().get("models", [])])
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        return _fault("the advisor model server sent an unreadable model list", exc)


async def write(system: str, prompt: str, num_predict: int) -> Draft:
    host, model = _host(), settings.advisor_model
    found = await advisor_models()
    if found.names is None:
        raise WriterUnavailable(found.problem)
    if not listed(model, found.names):
        # the advisor server lists a model only while it is up, so asleep is the normal state there
        raise WriterUnavailable(WAKING if ollama_is_remote(host) else f"the advisor model {model} is not installed on this node")
    started, wait = time.perf_counter(), settings.advisor_timeout_s
    try:
        async with _http() as client:
            response = await asyncio.wait_for(client.post(
                f"{host}/api/generate", headers=ollama_headers(host), timeout=wait, json={
                    "model": model, "system": system, "prompt": prompt, "stream": False,
                    "options": {"temperature": 0.2, "num_predict": min(num_predict, MAX_TOKENS)}}), wait)
    except (TimeoutError, httpx.TimeoutException) as exc:
        raise WriterUnavailable(STATUS_REASON[504]) from exc
    except httpx.HTTPError as exc:
        raise WriterUnavailable(f"the advisor model could not be reached ({type(exc).__name__})") from exc
    if response.status_code != 200:
        raise WriterUnavailable(STATUS_REASON.get(response.status_code,
                                                  f"the advisor model server answered {response.status_code}"))
    try:
        body = response.json()
        text = str(body["response"])
    except (ValueError, KeyError, TypeError) as exc:
        raise WriterUnavailable("the advisor model server sent an unreadable reply") from exc
    count, duration = body.get("eval_count"), body.get("eval_duration")
    speed = round(count / (duration / 1e9), 1) if isinstance(count, int) and isinstance(duration, int | float) and duration > 0 else None
    return Draft(text, round((time.perf_counter() - started) * 1000, 1), speed, body.get("done_reason") == "length")


# ---------------------------------------------------------------------------
# Numbers: every number the model says must be one of the facts, in the same unit, per the same amount, on the same fact
# ---------------------------------------------------------------------------

_TO_LATIN = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
_TO_BANGLA = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")
_NUMBER = re.compile(r"(?:\d{1,3}(?:,\d{3})+(?!\d)|\d{1,2}(?:,\d{2})+,\d{3}(?!\d)|\d+)(?:\.\d+)?")
_UNIT_STEMS = sorted(((nfc(stem), unit) for unit, stems in {
    "percent": ("%", "শতাংশ", "percent"), "taka": ("টাকা", "taka", "tk", "৳"), "kg": ("কেজি", "কিলো", "kg"),
    "maund": ("মণ", "মন", "maund"), "tonne": ("টন", "tonne", "ton"), "day": ("দিন", "day"),
    "hour": ("ঘণ্টা", "ঘন্টা", "hour", "hr", "h"), "degree": ("ডিগ্রি", "°", "c", "f"), "mm": ("মিমি", "মিলিমিটার", "mm"),
    "cm": ("সেমি", "সেন্টিমিটার", "cm"), "month": ("মাস", "month"), "week": ("সপ্তাহ", "week"),
}.items() for stem in stems), key=lambda pair: -len(pair[0]))
_RANGE = re.compile(nfc(r"\s*(?:-|–|—|থেকে|হতে|to|or|and|বা|ও)\s*(?=\d)"), re.IGNORECASE)
# A fact named without a unit (credit_score, ratio_to_30d_median) is "plain": it backs only a number said without one.
_KEY_UNITS = (("_tk_per_kg", "taka"), ("_tk", "taka"), ("_pct", "percent"), ("_kg", "kg"), ("_maund", "maund"),
              ("_tonne", "tonne"), ("_days", "day"), ("_hours", "hour"), ("_mm", "mm"), ("_c", "degree"), ("_m3s", "flow"))
_PER_WORDS = {"kg": nfc("(?:কেজি|কিলো|kg)"), "maund": nfc("(?:মণ|maund)")}
_PER_BEFORE = {per: re.compile(nfc(rf"(?:প্রতি\s*{w}\S*|{w}(?:তে|ে|প্রতি)|{w}\s+প্রতি|per\s*{w}|/\s*{w}|a\s+{w})\s*$"), re.I)
               for per, w in _PER_WORDS.items()}
_PER_BARE = {per: re.compile(nfc(rf"(\S*)\s*{w}\s*$"), re.I) for per, w in _PER_WORDS.items()}
_PER_AFTER = {per: re.compile(nfc(rf"^\s*[^\s,;।]*?\s*(?:প্রতি\s*{w}|{w}(?:তে|ে|প্রতি)|{w}(?=[\s,।;)]|$)|/\s*{w}|per\s*{w})"), re.I)
              for per, w in _PER_WORDS.items()}


@dataclass(frozen=True)
class Qty:
    value: float
    decimals: int
    unit: str | None
    text: str
    per: str | None = None   # a price per "kg" or per "maund"
    ranged: bool = False     # the first end of a range ("১০ থেকে ১৪ দিন")
    start: int = 0           # where the number stands in the text it was read from (digits made Latin)
    end: int = 0
    key: str = ""            # for a fact: its field name, and the top-level field it sits under
    group: str = ""


def latin(text: str) -> str:
    return nfc(text).translate(_TO_LATIN)


def bangla_digits(text: str) -> str:
    """Update 4: the model mixes digit scripts ("১৫000"); a farmer hears Bangla digits. Citation ids keep theirs."""
    return re.sub(r"\[[^\]]*\]|\d+", lambda m: m.group() if m.group().startswith("[") else m.group().translate(_TO_BANGLA), text)


def _unit_at(rest: str) -> str | None:
    """The unit right after a number: a Bangla unit may carry a suffix (টাকায়), an English one is a whole word."""
    rest = rest.lstrip("  -").lower()
    for stem, unit in _UNIT_STEMS:
        if rest.startswith(stem) and not (stem.isascii() and stem.isalpha()
                                          and not re.match(r"(?:e?s)?(?![a-z])", rest[len(stem):])):
            return unit
    return None


def _per(before: str, after: str) -> str | None:
    """Whether a price is per kilogram or per maund: 'কেজিতে ৪০ টাকা', 'প্রতি মণ ৪০ টাকা', '৪০ টাকা/কেজি'."""
    for per in _PER_WORDS:
        if _PER_BEFORE[per].search(before) or _PER_AFTER[per].search(after):
            return per
        bare = _PER_BARE[per].search(before)
        if bare and not re.fullmatch(r"[\d,.]+", bare.group(1)):   # "৪০০ কেজি ৫০ টাকা": the kilos are a quantity
            return per
    return None


def quantities(text: str) -> list[Qty]:
    text = latin(text)
    found: list[tuple[re.Match[str], str | None, bool]] = []
    for match in _NUMBER.finditer(text):
        unit = _unit_at(text[match.end():])
        before = text[max(0, match.start() - 20):match.start()].lower()
        if unit is None and (before.rstrip().endswith("৳") or re.search(r"(?<![a-z])(?:tk|taka)\.?\s*$", before)):
            unit = "taka"
        elif unit is None and before.rstrip().endswith(nfc("শতকরা")):
            unit = "percent"
        found.append((match, unit, bool(_RANGE.match(text, match.end()))))
    out: list[Qty] = []
    following: str | None = None
    for match, unit, ranged in reversed(found):   # "১০ থেকে ১৪ দিন": the range's first number takes the last one's unit
        unit = unit or (following if ranged else None)
        following = unit
        raw = match.group()
        before, after = text[max(0, match.start() - 20):match.start()], text[match.end():match.end() + 24]
        out.append(Qty(float(raw.replace(",", "")), len(raw.split(".")[1]) if "." in raw else 0, unit, raw,
                       _per(before, after) if unit == "taka" else None, ranged, match.start(), match.end()))
    return out[::-1]


def fact_quantities(value: Any, key: str = "", group: str = "") -> list[Qty]:
    if value is None or isinstance(value, bool):
        return []
    if isinstance(value, int | float):
        unit = next((u for suffix, u in _KEY_UNITS if key.endswith(suffix)), "plain")
        return [Qty(abs(float(value)), 0, unit, str(value), "kg" if key.endswith("_per_kg") else None, key=key, group=group)]
    if isinstance(value, str):
        return [replace(q, unit=q.unit or "plain", key=key, group=group) for q in quantities(value)]
    if isinstance(value, dict):
        return [q for k, v in value.items() for q in fact_quantities(v, k, group or k)]
    if isinstance(value, list | tuple):
        return [q for v in value for q in fact_quantities(v, key, group)]
    return []


def _close(said: Qty, fact: Qty) -> bool:
    gap = abs(said.value - fact.value)
    if gap <= 0.5 * 10 ** -said.decimals + 1e-9:
        return True
    digits = said.text.replace(",", "")
    zeros = len(digits) - len(digits.rstrip("0")) if said.decimals == 0 else 0
    # "৪২০০ টাকা" for 4,187: a round figure may round further, within half its last place and 1% of the fact
    return said.value >= 100 and zeros > 0 and gap <= min(0.5 * 10 ** zeros, 0.01 * fact.value)


def _same_kind(said: Qty, fact: Qty) -> bool:
    if fact.unit == "plain":
        return said.unit is None
    if said.unit is not None and fact.unit is not None and said.unit != fact.unit:
        return False
    return said.per is None or said.per == fact.per   # "প্রতি মণে ৪০.৬ টাকা" is not a per-kilogram fact


def backing(said: Qty, facts: list[Qty]) -> list[Qty]:
    """The facts a spoken number can stand for."""
    return [f for f in facts if _same_kind(said, f) and _close(said, f)]


def _label(q: Qty) -> str:
    return f"{q.text}{f' {q.unit}' if q.unit else ''}{f' per {q.per}' if q.per else ''}"


def invented_numbers(text: str, facts: list[Qty]) -> list[str]:
    return [_label(q) for q in quantities(text) if not backing(q, facts)]


def _ranges(qtys: list[Qty]) -> set[tuple[float, float]]:
    return {(round(a.value, 2), round(b.value, 2)) for a, b in zip(qtys, qtys[1:]) if a.ranged}


_UNITS_1_99 = (
    "দুই তিন চার পাঁচ ছয় সাত আট দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ "
    "ছাব্বিশ সাতাশ আটাশ আঠাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ "
    "একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন "
    "চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি "
    "ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি চুরাশি "
    "পঁচাশি ছিয়াশি সাতাশি অষ্টাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই "
    "আটানব্বই নিরানব্বই এগার তের পনের ষোল সতের আঠার শত শো হাজার লাখ লক্ষ কোটি ডজন").split()
_UNITS_1_99 += [w.replace("ঊন", "উন", 1) for w in _UNITS_1_99 if w.startswith("ঊন")]
_WORD_SUFFIXES = ("", "টি", "টা", "টো", "খানা", "খানি", "জন", "গুণ", "এর", "ের", "র", "য়", "তে", "ে", "ই", "ও", "শো", "শ")
_CLASSIFIERS = ("টি", "টা", "টো", "খানা", "জন", "গুণ", "শো", "শ")
# দু and নয় (also "not") are number words only with a classifier ("দুটি"), এক (also "a": "একটি ট্রাক") only as "একশো";
# all three next to a unit ("এক কেজি") as well.
_NUMBER_FORMS = frozenset(nfc(w + s) for w in _UNITS_1_99 for s in _WORD_SUFFIXES) | frozenset(
    nfc(w + s) for w in ("দু", "নয়") for s in _CLASSIFIERS) | frozenset(nfc(w) for w in (
        "একশো", "একশ", "দেড়", "আড়াই", "সাড়ে", "সোয়া", "পৌনে"))
_BARE_NUMBERS = frozenset(nfc(w) for w in ("এক", "দু", "নয়"))
_EN_NUMBERS = re.compile(r"\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|"
                         r"sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|"
                         r"thousand|lakh|crore|million|half|dozen)\b", re.I)


def number_words(text: str) -> list[str]:
    """Numbers in words ("সাতান্ন", "দশ হাজারের", "পাঁচখানা", "সাড়ে ১০", "fifty"): the guard cannot compare them, so a reply
    that uses them is not used."""
    words = nfc(text).split()
    found = [w for w in (re.sub(r"[^ঀ-৿‌‍]", "", w) for w in words) if w in _NUMBER_FORMS]
    found += [f"{a} {b}" for a, b in zip(words, words[1:]) if a in _BARE_NUMBERS and _unit_at(b) is not None]
    return found + _EN_NUMBERS.findall(text)


# ---------------------------------------------------------------------------
# Text and decision checks
# ---------------------------------------------------------------------------

_THINK = re.compile(r"<think>.*?</think>", re.S | re.I)
_CITE = re.compile(r"\[([A-Za-z0-9][A-Za-z0-9_.:\-]{1,40})\]")
_CITE_SPAN = re.compile(r"\s*\[[A-Za-z0-9][A-Za-z0-9_.:\-]{1,40}\]")
_DUMP = re.compile(r"[{}<>]|```|\"\s*:|[a-z]+_[a-z0-9_]+|tool_result|im_start", re.I)
_CONTROL = re.compile(r"<\|[^|>]{0,40}\|>|</?(?:start_of_turn|end_of_turn|tool_result|tool_call|system|think)[^>]{0,80}>"
                      r"|\[/?INST\]|</?s>", re.I)


def shield(text: str) -> str:
    if shield_user_text is not None:
        text = shield_user_text(text)
    return re.sub(r"\s+", " ", _CONTROL.sub(" ", text)).strip()


def clean(text: str) -> str:
    text = nfc(_THINK.sub(" ", text)).replace("*", "").replace("#", "")
    return re.sub(r"\s+", " ", text).strip()


def uncited(text: str) -> str:
    """The reply without [DOC-ID] marks, for speech."""
    return _CITE_SPAN.sub("", text)


def text_problem(text: str) -> str | None:
    if not text:
        return "it was empty"
    if len(text) > MAX_REPLY_CHARS:
        return f"it was too long ({len(text)} characters)"
    plain = uncited(text)
    if _DUMP.search(plain):
        return "it contained tool output or markup"
    bangla = len(re.findall(r"[ঀ-৥ৰ-৿]", plain))
    english = len(re.findall(r"[A-Za-z]", plain))
    if bangla < 15 or english > 0.4 * (english + bangla):
        return "it was not in Bangla"
    if re.search(r"[ऀ-ॣ०-ॿ]", plain):   # not the danda (।, ॥), which Bangla shares; seen live: "कल्ले"
        return "it mixed in Hindi (Devanagari) letters"
    return None


def sentences(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=[।!?.])\s+", text) if s.strip()]


def _tokens(text: str) -> list[str]:
    return re.findall(r"[ঀ-৥ৰ-৿‌‍]+|[A-Za-z]+", nfc(text))


def _stems(*words: str) -> tuple[str, ...]:
    return tuple(nfc(w) for w in words)


def _words(*words: str) -> frozenset[str]:
    return frozenset(nfc(w) for w in words)


_CLAUSE = re.compile(nfc(r"[,;:।!?]|\s(?:কিন্তু|তবে|বরং|এবং|আর|তাই|ও|অথবা|নয়তো|নাহলে|যাতে)\s"))
_SELL = _stems("বিক্রি", "বিক্রয়", "বেচ", "বেঁচ", "ব্যাচ")
_KEEP = _stems("রাখ", "রেখে", "থুয়ে", "থুই", "থুমু", "থোন")
_KEEP_NOUN = _stems("সংরক্ষণ", "মজুত", "মজুদ")
_STORE_PLACE = _stems("হিমাগার", "হিমঘর", "গুদাম", "স্টোর", "সংরক্ষণ", "মজুত", "মজুদ")
_STORE_MOVE = _stems("তুলে", "তুলুন", "তোল", "জমা")   # "হিমাগারে তুলে দিন": storing only when a store is named
_HARVEST = _stems("কাট", "কেটে")
_KEEP_IDIOM = _words("প্রস্তুত", "ঢেকে", "মাথায়", "খেয়াল", "নজর", "মনে", "চালু", "খোলা", "শুকনো", "আলাদা", "ঠিক", "যোগাযোগ",
                     "জায়গায়", "জায়গা", "উঁচু", "উঁচুতে", "নিরাপদে", "সাবধানে", "সচল", "পরিষ্কার")
_NEG = _words("না", "নয়", "নেই", "নাই", "আটকে", "বন্ধ")
_ABSTAIN = _stems("বিরত", "স্থগিত", "অপেক্ষা")
_NEED = _words("দরকার", "প্রয়োজন", "লাগবে")
_DELAY = _words("পরে", "পরেই", "পরবর্তীতে", "কিছুদিন", "ধীরে", "দেরিতে", "কাল", "পরশু")
_DELAY_STEMS = _stems("আগামী", "অপেক্ষা")
_URGENT = _words("এখনই", "আজই", "জরুরি", "অবিলম্বে")
_MIDDLEMAN = _stems("ফড়িয়া", "ফরিয়া", "পাইকার", "বেপারী", "ব্যাপারী", "আড়তদার", "দালাল", "মধ্যস্বত্ব", "সিন্ডিকেট", "মহাজন")
_MIDDLEMAN_PHRASES = _stems("কম দামে", "এই দামে", "ওই দামে", "সেই দামে", "লোকসানে", "এই বিক্রি")
_ACCEPT = _stems("মেনে", "রাজি", "গ্রহণ")
_ACCEPT_PHRASES = _stems("দিয়ে দিন", "দিয়ে দেন", "দিয়ে দেবেন", "ছেড়ে দিন", "ছেড়ে দেন", "নিয়ে নিন")
_BYPASS = _stems("বদলে", "ছাড়া", "এড়িয়ে", "বাদ দিয়ে", "না দিয়ে", "চেয়ে")
_COND_FORMS = _words("দিলে", "নিলে", "গেলে", "পেলে", "এলে", "খেলে", "দেখলে")
_NOT_COND = _words("ফলে", "ঢলে", "চলে", "বলে", "জলে", "দলে", "তলে", "কলে", "গলে", "ছলে")
_REASSURE = re.compile(nfc(
    r"ভয়\s*(?:নেই|নাই|কম|পাবেন না)|ভয়ের\s*কিছু|চিন্তা(?:র\s*কিছু)?\s*(?:নেই|নাই|করবেন না)|দুশ্চিন্তা|তাড়া\s*(?:নেই|নাই)"
    r"|তাড়াহুড়|ঝুঁকি\s*(?:নেই|নাই|কম)|সম্ভাবনা\s*(?:নেই|নাই|কম)|নিরাপদ(?!\s*(?:জায়গ|স্থান|উঁচু))|স্বাভাবিক|ধীরে|অপেক্ষা"
    r"|সময়\s*আছে|সময়\s*নিয়ে|আগামী\s*সপ্তাহ|পরে\s*কাট|পরেই\s*কাট"))
_QUALIFIED = re.compile(nfc("মডেল|আনুমানিক|হিসাব"))
_DIFFERENCE = _stems("বেশি", "কম", "লাভ", "লোকসান", "বাড়তি", "অতিরিক্ত")
# Who a taka figure belongs to: the nearest named party before it in the same clause ("ফড়িয়ার ১২ টাকা").
_ANCHORS: tuple[tuple[str, tuple[str, ...], frozenset[str]], ...] = (
    ("market", _stems("পাইকারি", "বাজার", "খুচরা", "পর্যায়"), frozenset({"market", "price_evidence"})),
    ("middleman", _MIDDLEMAN, frozenset({"farmer_offer_tk_per_kg"})),
    ("production cost", _stems("উৎপাদন"), frozenset({"production_cost_tk_per_kg"})),
    ("pooled truck", _stems("যৌথ", "ট্রাক"), frozenset({"pooled_sale"})),
    ("cold storage", _stems("হিমাগার", "রাখলে", "সংরক্ষণ"), frozenset({"storage", "if_stored"})),
    ("loan", _stems("ঋণ", "সুদ"), frozenset({"loan"})),
)
_ALWAYS_LATIN = frozenset({"kg", "tk", "dam"})


def _conditional(word: str) -> bool:
    """'রাখলে', 'বিক্রি করলে': an 'if', which advises nothing. 'তুলে', 'ফেলে' (after a vowel sign) and 'ফলে' are not."""
    w = word.removesuffix(nfc("ই")).removesuffix(nfc("ও"))
    if w in _COND_FORMS:
        return True
    if not w.endswith(nfc("লে")) or w in _NOT_COND or len(w) < 3:
        return False
    return not "া" <= w[-3] <= "ৌ"


@dataclass
class Clause:
    text: str
    tokens: list[str]
    stances: list[tuple[str, bool]]   # (sell / keep / harvest, negated) for each advice verb
    store_place: bool
    abstain: bool
    delay: bool
    middleman: bool
    accepts: bool
    negation: bool


def _clause(text: str) -> Clause:
    tokens = _tokens(text)
    store_place = any(t.startswith(_STORE_PLACE) for t in tokens)
    abstain = any(t.startswith(_ABSTAIN) for t in tokens) or any(
        t in _NEED and any(u in _NEG for u in tokens[i + 1:i + 3]) for i, t in enumerate(tokens))
    found: list[tuple[int, str]] = []
    if nfc("যদি") not in tokens:   # "যদি ... রাখেন": an 'if' clause advises nothing
        for i, token in enumerate(tokens):
            verb = next((t for t in tokens[i + 1:] if t not in _NEG), "")
            noun = token.endswith((nfc("র"), nfc("তে"))) and not abstain   # "বিক্রির জন্য" is a noun, "বিক্রির দরকার নেই" is not
            if token.startswith(_SELL) and not noun:
                kind, form = "sell", (verb if token in _SELL else token)   # a bare noun (বিক্রি) takes the next verb
            elif token.startswith(_KEEP) and not noun and (i == 0 or tokens[i - 1] not in _KEEP_IDIOM):
                kind, form = "keep", token
            elif token.startswith(_KEEP_NOUN) and (verb.startswith(nfc("কর")) or abstain):
                kind, form = "keep", verb
            elif token.startswith(_STORE_MOVE) and store_place:
                kind, form = "keep", token
            elif token.startswith(_HARVEST) and not noun:   # "ধান কাটার দরকার নেই" refuses the harvest
                kind, form = "harvest", token
            else:
                continue
            if not _conditional(form):
                found.append((i, kind))
    stances = []
    for n, (i, kind) in enumerate(found):
        end = found[n + 1][0] if n + 1 < len(found) else len(tokens)
        stances.append((kind, abstain or any(t in _NEG for t in tokens[i + 1:end]) or (i > 0 and tokens[i - 1] in _NEG)))
    joined = " ".join(tokens)
    return Clause(
        text=text, tokens=tokens, stances=stances, store_place=store_place, abstain=abstain,
        delay=any(t in _DELAY or t.startswith(_DELAY_STEMS) for t in tokens),
        middleman=any(t.startswith(_MIDDLEMAN) and not t.startswith(nfc("পাইকারি")) for t in tokens)
        or any(p in joined for p in _MIDDLEMAN_PHRASES),
        accepts=any(t.startswith(_ACCEPT) for t in tokens) or any(p in joined for p in _ACCEPT_PHRASES),
        negation=abstain or any(t in _NEG for t in tokens))


def clauses(text: str) -> list[Clause]:
    return [_clause(part) for part in _CLAUSE.split(nfc(text)) if part and part.strip()]


@dataclass(frozen=True)
class Expect:
    """What the agents decided, for checking a worded reply against it."""

    action: Literal["sell", "store"] | None
    middleman_blocked: bool = False
    flood_alert: str | None = None
    spot_sale: bool = False   # SELL_SPOT: selling to whoever buys today is the decision itself


def decision_problem(text: str, expect: Expect) -> str | None:
    """Advice in the model's text that goes against the agents: its opening sentences are the agents' own, so anything that
    contradicts them here (another channel, a delay, storing instead of selling, playing down a flood) is a contradiction."""
    for c in clauses(text):
        sells = [neg for kind, neg in c.stances if kind == "sell"]
        keeps = [neg for kind, neg in c.stances if kind == "keep"]
        harvests = [neg for kind, neg in c.stances if kind == "harvest"]
        if expect.action == "sell":
            if False in keeps:
                return "it advised storing, but the agents decided to sell"
            if (True in sells or c.abstain) and not c.middleman:
                return "it told the farmer not to sell or to hold off, but the agents decided to sell now"
            if c.delay and (False in sells or c.abstain):
                return "it told the farmer to sell later, but the agents decided to sell now"
        elif expect.action == "store":
            if False in sells:
                return "it advised selling, but the agents decided to store"
            if True in keeps or (c.abstain and c.store_place):
                return "it told the farmer not to store, but the agents decided to store"
        if (expect.middleman_blocked or (expect.action and not expect.spot_sale)) and c.middleman \
                and not any(b in c.text for b in _BYPASS):
            if (False in sells and True not in sells) or (c.accepts and not c.negation):
                return "it advised selling to the middleman, which is not the agents' decision"
        if expect.flood_alert in ("RED", "ORANGE"):
            if True in harvests:
                return f"it told the farmer not to harvest during a {expect.flood_alert} alert"
            if c.delay and False in harvests:
                return f"it told the farmer to harvest later during a {expect.flood_alert} alert"
        elif expect.flood_alert and False in harvests and _URGENT & set(c.tokens):
            return f"it urged an emergency harvest that a {expect.flood_alert} alert does not call for"
    if expect.flood_alert in ("RED", "ORANGE") and _REASSURE.search(nfc(text)):
        return f"it played down the danger or the hurry during a {expect.flood_alert} flood alert"
    return None


def _latin_vocabulary(value: Any, key: str = "") -> set[str]:
    """English words the facts show a farmer (place and buyer names), not field names, codes or notes to the model."""
    if isinstance(value, dict):
        return {w for k, v in value.items() if k not in ("source", "answer_first") for w in _latin_vocabulary(v, k)}
    if isinstance(value, list | tuple):
        return {w for v in value for w in _latin_vocabulary(v, key)}
    if isinstance(value, str) and not re.fullmatch(r"[A-Z0-9_]+", value):
        return {w.lower() for w in re.findall(r"[A-Za-z]+", value)}
    return set()


def _misplaced(text: str, facts: list[Qty]) -> str | None:
    """A taka figure put on the wrong party: 'ফড়িয়া কেজিতে ৪০.৬ টাকা দিচ্ছে' when 40.6 is the pooled truck's price."""
    for part in _CLAUSE.split(nfc(text)):
        plain = latin(part)
        anchors = [(m.start(), name, groups) for m in re.finditer(r"[ঀ-৥ৰ-৿‌‍]+", plain)
                   for name, stems, groups in _ANCHORS if m.group().startswith(stems)
                   and not (name == "middleman" and m.group().startswith(nfc("পাইকারি")))]
        used: set[int] = set()
        for q in quantities(part):
            if q.unit != "taka":
                continue
            if any(t.startswith(_DIFFERENCE) for t in _tokens(plain[q.end:])[:3]):   # "২৮.৬ টাকা বেশি": a difference
                name, allowed = "difference", frozenset({"more_than_offer_tk_per_kg"})
            else:
                before = [a for a in anchors if a[0] < q.start and a[0] not in used]
                if not before:
                    continue
                at, name, allowed = before[-1]
                used.add(at)
            if not any(f.key in allowed or f.group in allowed for f in backing(q, facts)):
                return f"it gave {q.text} taka as the {name}'s figure, which the facts do not"
    return None


def _unqualified_price(text: str, facts: list[Qty], modelled: set[str]) -> str | None:
    """A modelled market price said as if it were today's live price (no 'মডেলের হিসাবে' in its sentence)."""
    for sentence in sentences(nfc(text)):
        if _QUALIFIED.search(sentence):
            continue
        for q in quantities(sentence):
            backed = backing(q, facts)
            if backed and all(f.group in modelled for f in backed):
                return f"it gave the modelled market figure {_label(q)} without saying it is a model estimate"
    return None


def check_decision(text: str, facts: dict[str, Any], expect: Expect) -> str | None:
    problem = text_problem(text)
    if problem:
        return problem
    if _CITE.search(text):
        return "it cited documents in a decision reply"
    foreign = sorted({w.lower() for w in re.findall(r"[A-Za-z]+", text)} - _latin_vocabulary(facts) - _ALWAYS_LATIN)
    if foreign:
        return f"it used English words the facts do not contain ({', '.join(foreign[:3])})"
    spelled = number_words(text)
    if spelled:
        return f"it wrote a number in words ({spelled[0]}), which cannot be checked"
    known = fact_quantities(facts)
    invented = invented_numbers(text, known)
    if invented:
        return f"it used numbers the agents did not give it ({', '.join(invented[:3])})"
    said_ranges = _ranges(quantities(text)) - {r for v in _strings(facts) for r in _ranges(quantities(v))}
    if said_ranges:
        low, high = sorted(said_ranges)[0]
        return f"it gave a range ({low:g}-{high:g}) that the facts do not state"
    return _misplaced(text, known) or _unqualified_price(text, known, {"market"}) or decision_problem(text, expect)


def _strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [s for v in value.values() for s in _strings(v)]
    if isinstance(value, list | tuple):
        return [s for v in value for s in _strings(v)]
    return []


# ---------------------------------------------------------------------------
# Decision replies
# ---------------------------------------------------------------------------


def compact(value: Any) -> Any:
    """Facts without empty fields and with short numbers: every prompt token costs time on a CPU."""
    if isinstance(value, dict):
        out = {k: compact(v) for k, v in value.items()}
        return {k: v for k, v in out.items() if v is not None and v != "" and v != [] and v != {}}
    if isinstance(value, list | tuple):
        return [compact(v) for v in value if v is not None and v != ""]
    if isinstance(value, float):
        return int(value) if value.is_integer() else round(value, 2)
    return value


def _key(sentence: str) -> str:
    return re.sub(r"[\s।!?.,;:'\"«»‘’“”—–-]", "", latin(sentence))


def without_echo(text: str, lead: str) -> str:
    """The model's text without any sentence that repeats the opening sentences it was told are already said."""
    said = {_key(s) for s in sentences(nfc(lead))}
    return " ".join(s for s in sentences(text) if _key(s) not in said)


async def word_decision(question: str, facts: dict[str, Any], rules_text: str, lead: str, expect: Expect,
                        approval_line: str | None, offline: bool) -> tuple[str, AnswerMeta]:
    """The agents' opening sentences followed by the model's wording of the rest, when that passes the guard; otherwise
    the rules reply, with the reason."""

    def rules(reason: str, guard: Literal["replaced", "not_needed"] = "not_needed",
              latency: float | None = None) -> tuple[str, AnswerMeta]:
        return rules_text, AnswerMeta(mode="decision", engine="rules", guard=guard, reason=reason, latency_ms=latency)

    if offline:
        return rules("offline mode: the reply is composed on this node from fixed Bangla sentences")
    facts = compact(facts)
    prompt = (f"তথ্য:\n{json.dumps(facts, ensure_ascii=False, separators=(',', ':'))}\n\n"
              f"শুরু (আমরা বলব): «{lead}»\n\nকৃষকের প্রশ্ন: {shield(question)}\n\nএর পরের বাক্যগুলো:")
    try:
        draft = await write(DECISION_SYSTEM, prompt, DECISION_TOKENS)
    except WriterUnavailable as exc:
        return rules(f"{exc}; this is the rules reply")
    rest = without_echo(clean(draft.text).strip("«» "), lead)
    text = f"{lead} {bangla_digits(rest)}".strip()
    problem = ("it was cut off at the length limit" if draft.cut_off
               else "it added nothing to the agents' opening sentences" if not rest
               else f"it was too long ({len(text)} characters)" if len(text) > MAX_REPLY_CHARS
               else check_decision(rest, facts, expect))
    if problem:
        return rules(f"{settings.advisor_model} wrote a reply, but {problem}; this is the rules reply", "replaced",
                     draft.latency_ms)
    return text + (f" {approval_line}" if approval_line else ""), AnswerMeta(
        mode="decision", engine="llm", model=settings.advisor_model, runtime=runtime_label(), guard="passed",
        reason="the opening decision sentence is the agents' own; the model worded the rest, and its numbers and advice "
               "match the agents' facts", latency_ms=draft.latency_ms, tokens_per_s=draft.tokens_per_s)


# ---------------------------------------------------------------------------
# Advisory replies: farming questions answered from the knowledge library
# ---------------------------------------------------------------------------

_DOCS = {doc.doc_id: doc for doc in LIBRARY_DOCS}   # all 64: the 18 trained passages and the field guides
_HOW_WORDS = _words("কীভাবে", "কিভাবে", "কেন", "কখন", "কবে", "কোথায়", "কতদিন", "কতটুকু", "কেমনে", "ক্যামনে", "ক্যাংকা", "কিল্লাই",
                    "ক্যান", "কেনে", "kivabe", "kibhabe", "keno", "kokhon", "kobe", "kothay", "kemne", "kamne", "how", "why",
                    "when", "where")
_QUESTION_WORDS = _HOW_WORDS | _words("কী", "কি", "কোন", "কোনটি", "কোনটা", "কত", "কেমন", "কিতা", "কিলা", "কুন", "কোনডা", "পরামর্শ",
                                      "উপায়", "করণীয়", "ki", "kon", "koto", "kita", "what", "which")
# "রাখব কি?", "বেচমু না থুমু?": the farmer asks what to do with a crop, which is a sale decision needing the quantity.
_DECIDE = re.compile(nfc(r"রাখব|রাখবো|রাখমু|রাখুম|থুমু|থুইমু|থুয়ে দেব|ছেড়ে দেব|ছেড়ে দিব|ছাইড়া দিমু|ছাড়ি দিমু"))
_TOPIC_CONCEPTS = frozenset({"cold", "storage", "temperature", "humidity", "rot", "spoilage", "store", "price", "late", "blight",
                             "disease", "pest", "insect", "pesticide", "fungicide", "formalin", "flood", "flash", "embankment",
                             "rain", "storm", "harvest", "credit", "loan", "market"})
_TOPIC_STEMS = _stems(
    "রোগ", "পোকা", "ধসা", "পচ", "পইচ", "ছত্রাক", "বালাই", "কীটনাশক", "সার", "ইউরিয়া", "পটাশ", "জিপসাম", "সেচ", "পানি",
    "বৃষ্টি", "আবহাওয়া", "ঝড়", "বন্যা", "কুয়াশা", "শীত", "তাপমাত্রা", "আর্দ্রতা", "বীজ", "জাত", "চারা", "রোপণ", "বপন",
    "চাষ", "ফলন", "আগাছা", "সংরক্ষণ", "হিমাগার", "গুদাম", "রাখ", "দাম", "বাজার", "ঋণ", "পাতা", "হলুদ", "দাগ", "কুঁকড়",
    "ঢলে", "মরে", "শুকিয়ে", "ফুল", "ফল", "শিকড়", "গাছ")
_TOPIC_LATIN = ("disease", "pest", "insect", "blight", "rot", "fertili", "urea", "irrigat", "weather", "rain", "flood", "seed",
                "variet", "stor", "price", "rog", "poka", "sar", "sech", "bij", "brishti", "leaf", "pata")
QuestionKind = Literal["sale", "advisory", "off_topic"]


def question_kind(raw: str, normalized: str, entities: VoiceEntities) -> QuestionKind:
    """A knowledge question (how/why/what about disease, pests, storage, fertiliser, water, weather, prices), a sale or
    storage decision (needs the crop, quantity and place), or a question that is not about farming at all. Conservative:
    any quantity, offer, middleman or sale verb, or a 'shall I keep it?' keeps the decision path."""
    if (entities.quantity_kg is not None or entities.middleman_role or entities.offered_faria_price_bdt is not None
            or entities.intent == "SELL_OR_STORE"):
        return "sale"
    text = nfc(f"{raw} {normalized}")
    tokens = [t.lower() for t in _tokens(text)]
    if any(t.startswith(_SELL) or t.startswith(("sell", "bikri", "bech")) for t in tokens):
        return "sale"
    if _DECIDE.search(text) and not any(t in _HOW_WORDS for t in tokens):
        return "sale"
    question = "?" in text or "？" in text or any(t in _QUESTION_WORDS for t in tokens)
    topic = bool(set(entities.concepts) & _TOPIC_CONCEPTS) or any(t.startswith(_TOPIC_STEMS + _TOPIC_LATIN) for t in tokens)
    if question and topic:
        return "advisory"
    return "off_topic" if question and entities.crop is None else "sale"


def _title(doc_id: str) -> str:
    doc = _DOCS.get(doc_id)
    return (getattr(doc, "title_bn", "") or doc.title) if doc else doc_id


def _clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + " …"


def _without_helpline(text: str) -> str:
    return " ".join(s for s in sentences(text) if "16123" not in latin(s))


def on_topic(doc_id: str, passage: str, concepts: set[str], question: str) -> bool:
    """Whether a retrieved document is about what the farmer asked: a shared concept, or a shared topic word in its Bangla
    summary. Retrieval always returns something; an unrelated document must not be presented as the answer."""
    doc = _DOCS.get(doc_id)
    english = " ".join((passage, doc.title, " ".join(doc.topics), doc.text) if doc else (passage,)).lower()
    if concepts & set(re.findall(r"[a-z]+", english)):
        return True
    asked = {s for s in _TOPIC_STEMS if any(t.startswith(s) for t in _tokens(question))}
    bangla = nfc(f"{getattr(doc, 'title_bn', '')} {getattr(doc, 'summary_bn', '')}") if doc else ""
    return any(s in bangla for s in asked)


_GENERIC_CONCEPTS = _TOPIC_CONCEPTS | {"plants", "plant", "crop", "crops", "field", "farmer", "farming"}


def same_subject(doc_id: str, concepts: set[str], question: str) -> bool:
    """False only when the farmer names something (a crop, an animal) that the document does not mention at all: a disease
    question about cattle must not be answered from a brinjal guide, however well "disease" matches."""
    doc = _DOCS.get(doc_id)
    named = [t for t in content_terms(question)
             if len(t) >= 3 and "ঀ" <= t[0] <= "৿" and not t.startswith(_TOPIC_STEMS) and t not in _QUESTION_WORDS]
    if doc is None or not named:
        return True   # nothing named in Bangla script (Banglish, or a bare topic word): the topic match decides
    bangla = nfc(f"{doc.title_bn} {doc.summary_bn}")
    english = set(re.findall(r"[a-z]+", f"{doc.title} {' '.join(doc.topics)} {doc.text}".lower()))
    return any(t[:3] in bangla for t in named) or bool((concepts - _GENERIC_CONCEPTS) & english)


_CHEMICALS: dict[str, tuple[str, ...]] = {   # pesticide actives and common brands, Bangla and Latin spellings
    "carbofuran": ("কার্বোফুরান", "ফুরাডান", "carbofuran", "furadan"), "endosulfan": ("এন্ডোসালফান", "endosulfan"),
    "dichlorvos": ("ডাইক্লোরভস", "dichlorvos", "ddvp"), "chlorpyrifos": ("ক্লোরপাইরিফস", "chlorpyrifos"),
    "mancozeb": ("ম্যানকোজেব", "ডাইথেন", "mancozeb", "dithane"), "metalaxyl": ("মেটালেক্সিল", "রিডোমিল", "metalaxyl", "ridomil"),
    "carbendazim": ("কার্বেন্ডাজিম", "ব্যাভিস্টিন", "carbendazim", "bavistin"), "imidacloprid": ("ইমিডাক্লোপ্রিড", "imidacloprid"),
    "cypermethrin": ("সাইপারমেথ্রিন", "cypermethrin"), "malathion": ("ম্যালাথিয়ন", "malathion"),
    "diazinon": ("ডায়াজিনন", "বাসুডিন", "diazinon", "basudin"), "propineb": ("প্রোপিনেব", "propineb"),
    "chlorothalonil": ("ক্লোরোথালোনিল", "chlorothalonil"), "cymoxanil": ("সাইমোক্সানিল", "cymoxanil"),
    "paraquat": ("প্যারাকোয়াট", "প্যারাকুয়াট", "paraquat"), "glyphosate": ("গ্লাইফোসেট", "glyphosate"),
    "carbaryl": ("কার্বারিল", "সেভিন", "carbaryl", "sevin"), "ddt": ("ডিডিটি", "ddt"), "heptachlor": ("হেপ্টাক্লোর", "heptachlor"),
    "phosphide": ("ফসফাইড", "phosphide"), "formalin": ("ফরমালিন", "formalin"), "carbide": ("কার্বাইড", "carbide"),
}
_CHEMICAL_SPELLINGS = {nfc(s).lower(): name for name, spellings in _CHEMICALS.items() for s in spellings}
# Endings of active-ingredient names, for the ones not listed (a token ending so is treated as a chemical name).
_CHEMICAL_ENDINGS = _stems("থ্রিন", "ফুরান", "কোজেব", "ডাজিম", "ক্লোপ্রিড", "মিপ্রিড", "সালফান", "থিয়ন", "জিনন", "মেকটিন", "মেক্টিন",
                           "ল্যাক্সিল", "লেক্সিল", "কোনাজল", "কোনাজোল", "রিফস", "রভস", "লফস", "টোফস", "জোফস", "থালোনিল",
                           "ক্সানিল") + (   # not a bare "-ভস": গ্লাভস (gloves)
    "thrin", "furan", "cozeb", "dazim", "cloprid", "miprid", "sulfan", "thion", "zinon", "mectin", "laxyl", "conazole", "fos",
    "phos", "vos", "thalonil", "moxanil")
_PHI_DEFEAT = re.compile(nfc(r"(?:তোলা|কাটা|সংগ্রহে)র\s*(?:আগের\s*দিন|আগ\s*পর্যন্ত|দিন)|প্রতিদিন\s*স্প্রে|harvest\s*day"), re.I)
_PRICE_WORDS = re.compile(nfc(r"দাম|বাজারদর|বাজার\s*দর|\bদর"))


def chemicals(text: str) -> set[str]:
    out = set()
    for token in (t.lower() for t in _tokens(text)):
        if token in _CHEMICAL_SPELLINGS:
            out.add(_CHEMICAL_SPELLINGS[token])
        elif len(token) >= 4 and token.endswith(_CHEMICAL_ENDINGS):
            out.add(token)
    return out


def _named_in(name: str, text: str) -> bool:
    lowered = nfc(text).lower()
    return any(nfc(s).lower() in lowered for s in _CHEMICALS.get(name, (name,)))


def _safety_problem(text: str, passages: str | None) -> str | None:
    """Pesticide names: none in general guidance, and in a library answer only the ones its cited passages name."""
    named = sorted(c for c in chemicals(text) if passages is None or not _named_in(c, passages))
    if named:
        return (f"it named a pesticide ({named[0]})" + (" in general guidance" if passages is None
                                                         else " that the cited passages do not"))
    if _PHI_DEFEAT.search(nfc(text)):
        return "it told the farmer to spray up to the harvest, against the pre-harvest interval"
    return None


async def advisory_reply(question: str, rag: RagQueryResult, offline: bool) -> tuple[str, AnswerMeta]:
    """An answer from the retrieved passages citing [DOC-ID]; general guidance with the helpline when nothing relevant was
    found; the top relevant passage itself when no model can word it."""
    concepts = set(rag.rewrite.concepts)
    raw: dict[str, str] = {}
    tools: list[tuple[str, str]] = []
    paths: list[str] = []
    for strip in rag.verified_context:
        if strip.source == "GraphRAG":
            paths.append(_clip(shield(strip.text), PASSAGE_CHARS))
        elif strip.source.startswith("MCP:"):
            label = f"{MODELLED_BN}: " if strip.source == "MCP:get_daily_commodity_spread" else ""
            tools.append((strip.source, label + _clip(shield(strip.text), PASSAGE_CHARS)))
        elif strip.source in raw or len(raw) < MAX_PASSAGES:
            raw[strip.source] = f"{raw.get(strip.source, '')} {strip.text}".strip()
    doc_of = {c.chunk_id: c.doc_id for c in rag.retrieval}
    covering = {doc_of.get(g.chunk_id) for g in rag.crag.grades if g.covered_intents}   # CRAG found a specific intent in it
    passages = {doc_id: _clip(shield(text), PASSAGE_CHARS) for doc_id, text in raw.items()
                if (doc_id in covering or on_topic(doc_id, text, concepts, question))
                and same_subject(doc_id, concepts, question)}
    tools, paths = tools[:MAX_TOOL_STRIPS], paths[:MAX_PATHS]
    # B2 may add a "nothing relevant" verdict: anything but CORRECT/AMBIGUOUS means the library does not cover it.
    library = rag.crag.verdict in ("CORRECT", "AMBIGUOUS") and bool(passages)

    if library:
        top = next(iter(passages))
        summary = getattr(_DOCS.get(top), "summary_bn", "")
        fallback = f"জ্ঞানভান্ডারের নথি ({_title(top)}) বলছে: {summary or passages[top]} [{top}]"
        fallback_sources = [AnswerSource(doc_id=top, title=_title(top))]
    else:
        fallback, fallback_sources = NOT_COVERED_BN, []

    def rules(reason: str, guard: Literal["replaced", "not_needed"] = "not_needed",
              latency: float | None = None) -> tuple[str, AnswerMeta]:
        return fallback, AnswerMeta(mode="advisory", engine="rules", guard=guard, reason=reason, sources=fallback_sources,
                                    verified_from_library=library, latency_ms=latency)

    if offline:
        return rules("offline mode: the reply is the library's own text, without a language model")
    if library:
        lines = "\n".join(f"[{doc_id}] {text}" for doc_id, text in passages.items())
        tool_lines = "\n\nটুলের ফলাফল:\n" + "\n".join(f"- {t}" for _, t in tools) if tools else ""
        path_lines = "\n\nহিমাগার ও বাজারের পথ (টুলের হিসাব):\n" + "\n".join(f"- {p}" for p in paths) if paths else ""
        system = ADVISORY_SYSTEM
        prompt = f"অনুচ্ছেদ:\n{lines}{tool_lines}{path_lines}\n\nকৃষকের প্রশ্ন: {shield(question)}\n\nউত্তর:"
    else:
        system, prompt = GENERAL_SYSTEM, f"কৃষকের প্রশ্ন: {shield(question)}\n\nউত্তর:"
    try:
        draft = await write(system, prompt, ADVISORY_TOKENS)
    except WriterUnavailable as exc:
        return rules(f"{exc}; this is the library's own text" if library else f"{exc}; this is the fixed reply")

    text = clean(draft.text)
    # The model may say the passages do not answer the question: then this is general guidance, not a library answer.
    declined = library and NOT_COVERED in text
    verified = library and not declined
    if not verified:
        text = _without_helpline(text.replace(NOT_COVERED, " ").strip(" :-—।"))
        fallback, fallback_sources, library = NOT_COVERED_BN, [], False
    cited = list(dict.fromkeys(_CITE.findall(text)))
    problem = "it was cut off at the length limit" if draft.cut_off else text_problem(text)
    spelled = number_words(uncited(text))
    if problem is None and verified:
        cited_text = " ".join(raw.get(c, "") for c in cited)
        dam = [q for source, t in tools if source == "MCP:get_daily_commodity_spread" for q in quantities(t)]
        paths_only = [q for p in paths for q in quantities(p)]
        known = [replace(q, group="passage") for t in passages.values() for q in quantities(t)] + [
            replace(q, group="tool") for source, t in tools if source != "MCP:get_daily_commodity_spread" for q in quantities(t)] + [
            replace(q, group="dam") for q in dam] + [replace(q, group="path") for q in paths_only]
        unknown = [c for c in cited if c not in passages]
        invented = invented_numbers(uncited(text), known)
        problem = ("it cited no document" if not cited
                   else f"it cited documents that were not retrieved ({', '.join(unknown)})" if unknown
                   else f"it wrote a number in words ({spelled[0]}), which cannot be checked" if spelled
                   else f"it used numbers the passages do not contain ({', '.join(invented[:3])})" if invented
                   else _unqualified_price(uncited(text), known, {"dam"}) or _path_as_price(uncited(text), known)
                   or _safety_problem(text, cited_text))
    elif problem is None:
        problem = ("it cited documents although the library has no answer" if cited
                   else "it gave numbers the library cannot back" if quantities(text) or spelled
                   else _safety_problem(text, None))
    if problem:
        return rules(f"{settings.advisor_model} wrote a reply, but {problem}; this is the "
                     + ("library's own text" if library else "fixed reply"), "replaced", draft.latency_ms)
    text = bangla_digits(text if verified else f"{text} {HELPLINE_BN}")
    return text, AnswerMeta(
        mode="advisory", engine="llm", model=settings.advisor_model, runtime=runtime_label(), guard="passed",
        reason=("it answers from the retrieved passages and cites only them" if verified
                else "the retrieved passages do not answer this question, so this is general guidance with the helpline"
                if declined else "the library has no verified answer, so this is general guidance with the helpline"),
        sources=[AnswerSource(doc_id=c, title=_title(c)) for c in cited], verified_from_library=verified,
        latency_ms=draft.latency_ms, tokens_per_s=draft.tokens_per_s)


def _path_as_price(text: str, known: list[Qty]) -> str | None:
    """A cold-storage route's tariff given as a market price: a price sentence's taka figures must come from the passages
    or the market tool."""
    for sentence in sentences(nfc(text)):
        if not _PRICE_WORDS.search(sentence):
            continue
        for q in quantities(sentence):
            backed = backing(q, known)
            if q.unit == "taka" and backed and all(f.group == "path" for f in backed):
                return f"it gave a cold-storage route's figure ({_label(q)}) as a price"
    return None


def off_topic_reply() -> tuple[str, AnswerMeta]:
    return OFF_TOPIC_BN, AnswerMeta(mode="advisory", engine="rules", reason="the question is not about farming, so it is not "
                                    "answered", verified_from_library=False)


def clarification(reason: str) -> AnswerMeta:
    return AnswerMeta(mode="clarification", engine="rules", reason=reason)
