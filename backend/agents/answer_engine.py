"""Answer engine: the agents decide, a language model words the farmer's reply, and a guard keeps it to the facts.

The writer is an Ollama-compatible server at KNX_OLLAMA_HOST (this node's Ollama, or our advisor model server, which speaks
GET /api/tags, GET /api/ps and POST /api/generate) running KNX_ADVISOR_MODEL. Its text reaches a farmer only when every
number in it is one of the facts, its decision is the agents' and it is plain Bangla. Otherwise, and whenever the model is
not listed (the server is asleep), busy, slow, or the node is offline, the rules reply (fixed Bangla sentences) is shown
and AnswerMeta says why. Advisory questions are answered from the knowledge library's passages, citing [DOC-ID].
"""

from __future__ import annotations

import json
import re
import time
import unicodedata
from dataclasses import dataclass
from typing import Any, Literal

import httpx

from config import settings
from edge_node.bangla_voice import NUMBER_WORDS, VoiceEntities
from edge_node.ollama_local import PROBE_TIMEOUT_S, REMOTE_PROBE_TIMEOUT_S, ollama_headers, ollama_is_remote
from rag.crag_pipeline import RagQueryResult
from rag.knowledge_seed import KNOWLEDGE_DOCS
from schemas.answer_models import AnswerMeta, AnswerSource

try:  # B3's shield for farmer text and passages; the local control-token strip below runs either way
    from guardrails.prompt_shield import shield_user_text
except ImportError:
    shield_user_text = None


def nfc(text: str) -> str:
    # The code base spells য়/ড় with a separate nukta; NFC gives that form for model text and our keywords alike.
    return unicodedata.normalize("NFC", text)


DECISION_TOKENS, ADVISORY_TOKENS, MAX_TOKENS = 220, 300, 350   # about 70 ms a token on the advisor server's CPUs
MAX_REPLY_CHARS = 900
MAX_PASSAGES, PASSAGE_CHARS, MAX_TOOL_STRIPS = 5, 400, 3        # prompt length dominates CPU latency
HELPLINE_BN = "নিশ্চিত হতে আপনার উপজেলা কৃষি অফিস বা কৃষি কল সেন্টার ১৬১২৩-এ ফোন করুন।"
STATUS_REASON = {
    503: "the advisor model is waking up", 429: "the advisor model is busy", 504: "the advisor model took too long",
    404: "the advisor model is not served by the model server", 413: "the prompt was too long for the advisor model",
    422: "the advisor model server refused the request", 502: "the advisor model's runtime refused the request",
}

_STYLE = ("বাংলাদেশে প্রচলিত শব্দ লিখুন (পানি, সেচ), পশ্চিমবঙ্গের নয় (জল)। 'সর্বোচ্চ', 'অন্তত', 'মধ্যে' এমন সীমা যেমন আছে "
          "তেমন রাখুন; তথ্যে না থাকলে দুটি কথার মধ্যে কারণ-ফল জুড়বেন না।")
DECISION_SYSTEM = (
    "আপনি কৃষিনেক্সাস, বাংলাদেশের কৃষকের বাজার ও সংরক্ষণ পরামর্শক। নিচের তথ্য (JSON) থেকে কৃষককে সহজ, কথ্য বাংলায় উত্তর দিন। "
    "নিয়ম: ১) answer_first যা বলে তা দিয়ে শুরু করুন: decision হলে প্রথম বাক্যেই decision_bn-এর সিদ্ধান্ত, price হলে আগে দাম, "
    "flood হলে আগে বন্যার ঝুঁকি ও করণীয়; সিদ্ধান্ত কখনো বদলাবেন না। ২) শুধু JSON-এ থাকা তথ্য ও সংখ্যা ব্যবহার করুন; নতুন "
    "সংখ্যা, দাম বা তথ্য যোগ করবেন না, নিজে হিসাব বা এককের রূপান্তর করবেন না। ৩) সব সংখ্যা অঙ্কে লিখুন (যেমন ২২ টাকা), কথায় "
    f"নয়। ৪) {_STYLE} ৫) সর্বোচ্চ ৬টি ছোট বাক্য; শুধু বাংলা; সম্ভাষণ, তালিকা, শিরোনাম বা ইংরেজি নয়; কৃষকের সম্মতি চাইবেন না।")
ADVISORY_SYSTEM = (
    "আপনি কৃষিনেক্সাস, বাংলাদেশের কৃষকের পরামর্শক। নিচে দেওয়া অনুচ্ছেদগুলো থেকেই কৃষকের প্রশ্নের উত্তর সহজ কথ্য বাংলায় দিন। "
    "নিয়ম: ১) অনুচ্ছেদ বা টুলের ফলাফলে নেই এমন কোনো তথ্য, সংখ্যা বা ওষুধের নাম যোগ করবেন না। ২) সংখ্যা অঙ্কে লিখুন। ৩) যে "
    "অনুচ্ছেদ থেকে তথ্য নিলেন, বাক্যের শেষে তার আইডি [আইডি] আকারে দিন; টুলের ফলাফলের কোনো আইডি নেই। "
    f"৪) {_STYLE} ৫) সর্বোচ্চ ৬টি ছোট বাক্য; তালিকা বা শিরোনাম নয়; শুধু বাংলা।")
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


def _http() -> httpx.AsyncClient:
    return httpx.AsyncClient(headers={"User-Agent": f"KrishiNexusOS/{settings.app_version} (answer-engine)"})


def _host() -> str:
    return settings.ollama_host.rstrip("/")


def runtime_label() -> str:
    # Update 3: no hardware claim; the model server may run on CPUs or a GPU.
    return "ollama on the model server" if ollama_is_remote(_host()) else "ollama on this node"


def _listed(model: str, names: list[str]) -> bool:
    bare = model.removesuffix(":latest")
    return any(name.removesuffix(":latest") == bare for name in names)


async def advisor_models(timeout: float | None = None) -> list[str] | None:
    """The models the advisor server lists right now, or None when it does not answer within the probe timeout."""
    host = _host()
    wait = timeout or (REMOTE_PROBE_TIMEOUT_S if ollama_is_remote(host) else PROBE_TIMEOUT_S)
    try:
        async with _http() as client:
            response = await client.get(f"{host}/api/tags", headers=ollama_headers(host), timeout=wait)
            response.raise_for_status()
            return [str(m["name"]) for m in response.json().get("models", [])]
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        return None


async def write(system: str, prompt: str, num_predict: int) -> Draft:
    host, model = _host(), settings.advisor_model
    names = await advisor_models()
    if names is None or not _listed(model, names):
        if ollama_is_remote(host):
            raise WriterUnavailable(STATUS_REASON[503])   # the server lists a model only while it is up: asleep is normal
        raise WriterUnavailable(f"the advisor model {model} is not installed on this node" if names is not None
                                else "no advisor model server answered on this node")
    started = time.perf_counter()
    try:
        async with _http() as client:
            response = await client.post(f"{host}/api/generate", headers=ollama_headers(host),
                                         timeout=settings.advisor_timeout_s, json={
                                             "model": model, "system": system, "prompt": prompt, "stream": False,
                                             "options": {"temperature": 0.2, "num_predict": min(num_predict, MAX_TOKENS)}})
    except httpx.TimeoutException as exc:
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
# Numbers: every number the model says must be one of the facts, in the same unit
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
_KEY_UNITS = (("_tk_per_kg", "taka"), ("_tk", "taka"), ("_pct", "percent"), ("_kg", "kg"), ("_maund", "maund"),
              ("_tonne", "tonne"), ("_days", "day"), ("_hours", "hour"), ("_mm", "mm"), ("_c", "degree"))


@dataclass(frozen=True)
class Qty:
    value: float
    decimals: int
    unit: str | None
    text: str


def latin(text: str) -> str:
    return nfc(text).translate(_TO_LATIN)


def bangla_digits(text: str) -> str:
    """Update 4: the model mixes digit scripts ("১৫000"); a farmer hears Bangla digits. Citation ids keep theirs."""
    return re.sub(r"\[[^\]]*\]|\d+", lambda m: m.group() if m.group().startswith("[") else m.group().translate(_TO_BANGLA), text)


def _unit_at(rest: str) -> str | None:
    """The unit right after a number: a Bangla unit may carry a suffix (টাকায়), an English one is a whole word."""
    rest = rest.lstrip("  -").lower()
    for stem, unit in _UNIT_STEMS:
        if rest.startswith(stem) and not (stem.isascii() and stem.isalpha()
                                          and not re.match(r"(?:e?s)?(?![a-z])", rest[len(stem):])):
            return unit
    return None


def quantities(text: str) -> list[Qty]:
    text = latin(text)
    found: list[tuple[re.Match[str], str | None, bool]] = []
    for match in _NUMBER.finditer(text):
        unit = _unit_at(text[match.end():])
        before = text[max(0, match.start() - 10):match.start()].rstrip().lower()
        if unit is None and (before.endswith("৳") or re.search(r"(?<![a-z])(?:tk|taka)\.?$", before)):
            unit = "taka"
        elif unit is None and before.endswith(nfc("শতকরা")):
            unit = "percent"
        found.append((match, unit, bool(_RANGE.match(text, match.end()))))
    out: list[Qty] = []
    following: str | None = None
    for match, unit, ranged in reversed(found):   # "১০ থেকে ১৪ দিন": the range's first number takes the last one's unit
        unit = unit or (following if ranged else None)
        following = unit
        raw = match.group()
        out.append(Qty(float(raw.replace(",", "")), len(raw.split(".")[1]) if "." in raw else 0, unit, raw))
    return out[::-1]


def fact_quantities(value: Any, key: str = "") -> list[Qty]:
    if value is None or isinstance(value, bool):
        return []
    if isinstance(value, int | float):
        unit = next((u for suffix, u in _KEY_UNITS if key.endswith(suffix)), None)
        return [Qty(abs(float(value)), 0, unit, str(value))]
    if isinstance(value, str):
        return quantities(value)
    if isinstance(value, dict):
        return [q for k, v in value.items() for q in fact_quantities(v, k)]
    if isinstance(value, list | tuple):
        return [q for v in value for q in fact_quantities(v, key)]
    return []


def _close(said: Qty, fact: Qty) -> bool:
    gap = abs(said.value - fact.value)
    if gap <= 0.5 * 10 ** -said.decimals + 1e-9:
        return True
    digits = said.text.replace(",", "")
    zeros = len(digits) - len(digits.rstrip("0")) if said.decimals == 0 else 0
    # "৪২০০ টাকা" for 4,187: a round figure may round further, within half its last place and 1% of the fact
    return said.value >= 100 and zeros > 0 and gap <= min(0.5 * 10 ** zeros, 0.01 * fact.value)


def invented_numbers(text: str, facts: list[Qty]) -> list[str]:
    return [f"{q.text}{f' {q.unit}' if q.unit else ''}" for q in quantities(text)
            if not any(_close(q, f) for f in facts if q.unit is None or f.unit is None or q.unit == f.unit)]


_SPELLED = frozenset(nfc(w) for w in (*NUMBER_WORDS, "হাজার", "লাখ", "লক্ষ", "কোটি", "শত", "দেড়", "আড়াই", "সাড়ে"))


def _spelled(token: str) -> bool:
    return token in _SPELLED or any(token.endswith(s) and token[: -len(s)] in _SPELLED for s in (nfc("শো"), nfc("শ")))


def spelled_numbers(text: str) -> list[str]:
    """Number words next to a unit ("পাঁচ কেজি"): the guard cannot compare them, so the reply is not used."""
    words = nfc(text).split()
    return [f"{a} {b}" for a, b in zip(words, words[1:]) if _spelled(a) and _unit_at(b) is not None]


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
    return None


def sentences(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=[।!?.])\s+", text) if s.strip()]


_CLAUSE = re.compile(nfc(r"[,;:।!?]|\s(?:কিন্তু|তবে|বরং|এবং|আর|তাই|ও|অথবা|নয়তো|যাতে)\s"))
_SELL = tuple(nfc(s) for s in ("বিক্রি", "বিক্রয়", "বেচ", "বেঁচ", "ব্যাচ"))
_KEEP = tuple(nfc(s) for s in ("রাখ", "রেখে"))
_KEEP_NOUN = tuple(nfc(s) for s in ("সংরক্ষণ", "মজুত", "মজুদ"))
_HARVEST = tuple(nfc(s) for s in ("কাট", "কেটে"))
_KEEP_IDIOM = frozenset(nfc(w) for w in ("প্রস্তুত", "ঢেকে", "মাথায়", "খেয়াল", "নজর", "মনে", "চালু", "খোলা", "শুকনো", "আলাদা",
                                         "ঠিক", "যোগাযোগ"))
_NEG = frozenset(nfc(w) for w in ("না", "নয়", "নেই", "নাই", "আটকে", "বন্ধ"))
_NOW = frozenset(nfc(w) for w in ("এখন", "এখনই", "আজ", "আজই", "সরাসরি", "যৌথ", "ট্রাক", "ট্রাকে"))
_URGENT = frozenset(nfc(w) for w in ("এখনই", "আজই", "জরুরি", "অবিলম্বে"))
_MIDDLEMAN = tuple(nfc(w) for w in ("ফড়িয়া", "ফরিয়া", "পাইকার", "বেপারী", "ব্যাপারী", "আড়তদার", "দালাল", "মধ্যস্বত্ব",
                                    "সিন্ডিকেট"))
_MIDDLEMAN_PHRASES = tuple(nfc(w) for w in ("কম দামে", "এই দামে", "লোকসানে"))
_BYPASS = tuple(nfc(w) for w in ("বদলে", "ছাড়া", "এড়িয়ে", "বাদ দিয়ে", "না দিয়ে"))
_FLOOD = tuple(nfc(w) for w in ("হাওর", "বাঁধ", "বন্যা", "ঢল"))


def _tokens(text: str) -> list[str]:
    return re.findall(r"[ঀ-৥ৰ-৿‌‍]+|[A-Za-z]+", nfc(text))


def _stances(clause: str) -> list[tuple[str, bool, list[str]]]:
    """(sell/keep/harvest, negated, the clause's tokens) for each advice verb; a conditional ('রাখলে', 'যদি') advises nothing."""
    tokens = _tokens(clause)
    if nfc("যদি") in tokens:
        return []
    found: list[tuple[int, str, str]] = []
    for i, token in enumerate(tokens):
        verb = next((t for t in tokens[i + 1:] if t not in _NEG), "")
        if token.startswith(_SELL) and not token.endswith(("র", "তে")):
            found.append((i, "sell", verb if token in _SELL else token))   # a bare noun (বিক্রি) takes the next verb
        elif token.startswith(_KEEP) and not token.endswith("র") and (i == 0 or tokens[i - 1] not in _KEEP_IDIOM):
            found.append((i, "keep", token))
        elif token.startswith(_KEEP_NOUN) and verb.startswith(nfc("কর")):
            found.append((i, "keep", verb))
        elif token.startswith(_HARVEST) and not token.endswith("র"):
            found.append((i, "harvest", token))
    out = []
    for n, (i, kind, verb) in enumerate(found):
        if verb.endswith(nfc("লে")):
            continue
        end = found[n + 1][0] if n + 1 < len(found) else len(tokens)
        negated = any(t in _NEG for t in tokens[i + 1:end]) or (i > 0 and tokens[i - 1] in _NEG)
        out.append((kind, negated, tokens))
    return out


def _sentence_stances(sentence: str) -> list[tuple[str, bool, list[str]]]:
    return [s for clause in _CLAUSE.split(sentence) if clause and clause.strip() for s in _stances(clause)]


def _middleman(sentence: str) -> bool:
    return (any(t.startswith(_MIDDLEMAN) and not t.startswith(nfc("পাইকারি")) for t in _tokens(sentence))
            or any(p in sentence for p in _MIDDLEMAN_PHRASES))


@dataclass(frozen=True)
class Expect:
    """What the agents decided, for checking a worded reply against it."""

    action: Literal["sell", "store"] | None
    middleman_blocked: bool = False
    flood_alert: str | None = None
    focus: Literal["decision", "price", "flood"] = "decision"


def decision_problem(text: str, expect: Expect) -> str | None:
    said = sentences(nfc(text))
    stances = [_sentence_stances(s) for s in said]
    lead = stances[:2] if expect.focus == "decision" else stances
    if expect.action == "sell":
        for sentence, st in zip(said, stances):
            if any(kind == "keep" and not neg for kind, neg, _ in st):
                return "it advised storing, but the agents decided to sell"
            if any(kind == "sell" and neg for kind, neg, _ in st) and not _middleman(sentence):
                return "it told the farmer not to sell, but the agents decided to sell"
        if not any(kind == "sell" and not neg for st in lead for kind, neg, _ in st):
            return "it did not say to sell" + (" first" if expect.focus == "decision" else "")
    elif expect.action == "store":
        for st in stances:
            if any(kind == "sell" and not neg and _NOW & set(tokens) for kind, neg, tokens in st):
                return "it advised selling now, but the agents decided to store"
            if any(kind == "keep" and neg for kind, neg, _ in st):
                return "it told the farmer not to store, but the agents decided to store"
        if not any(kind == "keep" and not neg for st in lead for kind, neg, _ in st):
            return "it did not say to store" + (" first" if expect.focus == "decision" else "")
    if expect.middleman_blocked:
        for sentence, st in zip(said, stances):
            sells = [neg for kind, neg, _ in st if kind == "sell"]
            if _middleman(sentence) and False in sells and True not in sells and not any(b in sentence for b in _BYPASS):
                return "it advised selling to the middleman, whose offer the circuit breaker blocked"
    if expect.flood_alert:
        window = said[:2] if expect.focus == "flood" else said
        if not any(w in s for s in window for w in _FLOOD):
            return "it did not mention the flood risk" + (" first" if expect.focus == "flood" else "")
        harvest = [(neg, tokens) for st in stances for kind, neg, tokens in st if kind == "harvest"]
        if expect.flood_alert in ("RED", "ORANGE"):
            if nfc("স্বাভাবিক") in nfc(text):
                return f"it called the haor normal during a {expect.flood_alert} alert"
            if any(neg for neg, _ in harvest):
                return f"it told the farmer not to harvest during a {expect.flood_alert} alert"
            if not harvest:
                return f"it did not tell the farmer to harvest during a {expect.flood_alert} alert"
        elif any(not neg and _URGENT & set(tokens) for neg, tokens in harvest):
            return f"it urged an emergency harvest that a {expect.flood_alert} alert does not call for"
    return None


def check_decision(text: str, facts: dict[str, Any], expect: Expect) -> str | None:
    problem = text_problem(text)
    if problem:
        return problem
    if _CITE.search(text):
        return "it cited documents in a decision reply"
    invented = invented_numbers(text, fact_quantities(facts))
    if invented:
        return f"it used numbers the agents did not give it ({', '.join(invented[:3])})"
    spelled = spelled_numbers(text)
    if spelled:
        return f"it wrote a quantity in words ({spelled[0]}), which cannot be checked"
    return decision_problem(text, expect)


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


async def word_decision(question: str, facts: dict[str, Any], rules_text: str, expect: Expect, approval_line: str | None,
                        offline: bool) -> tuple[str, AnswerMeta]:
    """The model's wording of the agents' decision when it passes the guard; otherwise the rules reply, with the reason."""

    def rules(reason: str, guard: Literal["replaced", "not_needed"] = "not_needed",
              latency: float | None = None) -> tuple[str, AnswerMeta]:
        return rules_text, AnswerMeta(mode="decision", engine="rules", guard=guard, reason=reason, latency_ms=latency)

    if offline:
        return rules("offline mode: the reply is composed on this node from fixed Bangla sentences")
    facts = compact(facts)
    prompt = (f"তথ্য:\n{json.dumps(facts, ensure_ascii=False, separators=(',', ':'))}\n\n"
              f"কৃষকের প্রশ্ন: {shield(question)}\n\nউত্তর:")
    try:
        draft = await write(DECISION_SYSTEM, prompt, DECISION_TOKENS)
    except WriterUnavailable as exc:
        return rules(f"{exc}; this is the rules reply")
    text = clean(draft.text)
    problem = "it was cut off at the length limit" if draft.cut_off else check_decision(text, facts, expect)
    if problem:
        return rules(f"{settings.advisor_model} wrote a reply, but {problem}; this is the rules reply", "replaced",
                     draft.latency_ms)
    text = bangla_digits(text) + (f" {approval_line}" if approval_line else "")
    return text, AnswerMeta(mode="decision", engine="llm", model=settings.advisor_model, runtime=runtime_label(),
                            guard="passed", reason="its numbers and its decision match the agents' facts",
                            latency_ms=draft.latency_ms, tokens_per_s=draft.tokens_per_s)


# ---------------------------------------------------------------------------
# Advisory replies: farming questions answered from the knowledge library
# ---------------------------------------------------------------------------

_DOCS = {doc.doc_id: doc for doc in KNOWLEDGE_DOCS}
_QUESTION_WORDS = frozenset(nfc(w) for w in (
    "কী", "কি", "কীভাবে", "কিভাবে", "কেন", "কখন", "কবে", "কোন", "কোনটি", "কোনটা", "কোথায়", "কত", "কতটুকু", "কতদিন", "কেমন",
    "কেমনে", "ক্যাংকা", "ক্যামনে", "কিতা", "কিলা", "কিল্লাই", "কুন", "কোনডা", "ক্যান", "কেনে", "পরামর্শ", "উপায়", "করণীয়",
    "kivabe", "kibhabe", "keno", "kokhon", "kobe", "kon", "koto", "kemne", "kamne", "ki", "kita", "how", "why", "what",
    "when", "which", "where"))
_TOPIC_CONCEPTS = frozenset({"cold", "storage", "temperature", "humidity", "rot", "spoilage", "store", "price", "late", "blight",
                             "disease", "pest", "insect", "pesticide", "fungicide", "formalin", "flood", "flash", "embankment",
                             "rain", "storm", "harvest", "credit", "loan", "market"})
_TOPIC_STEMS = tuple(nfc(s) for s in (
    "রোগ", "পোকা", "ধসা", "পচ", "পইচ", "ছত্রাক", "বালাই", "কীটনাশক", "সার", "ইউরিয়া", "পটাশ", "জিপসাম", "সেচ", "পানি",
    "বৃষ্টি", "আবহাওয়া", "ঝড়", "বন্যা", "কুয়াশা", "শীত", "তাপমাত্রা", "আর্দ্রতা", "বীজ", "জাত", "চারা", "রোপণ", "বপন",
    "চাষ", "ফলন", "আগাছা", "সংরক্ষণ", "হিমাগার", "গুদাম", "রাখ", "দাম", "বাজার", "ঋণ"))
_TOPIC_LATIN = ("disease", "pest", "insect", "blight", "rot", "fertili", "urea", "irrigat", "weather", "rain", "flood", "seed",
                "variet", "stor", "price", "rog", "poka", "sar", "sech", "bij", "brishti")


def is_advisory(raw: str, normalized: str, entities: VoiceEntities) -> bool:
    """A knowledge question (how/why/what/when about disease, pests, storage, fertiliser, water, weather, prices) rather
    than a sale request. Conservative: any quantity, offer, middleman or sale verb keeps the decision path."""
    if (entities.quantity_kg is not None or entities.middleman_role or entities.offered_faria_price_bdt is not None
            or entities.intent == "SELL_OR_STORE"):
        return False
    text = nfc(f"{raw} {normalized}")
    tokens = [t.lower() for t in _tokens(text)]
    if any(t.startswith(_SELL) or t.startswith(("sell", "bikri", "bech")) for t in tokens):
        return False
    question = "?" in text or "？" in text or any(t in _QUESTION_WORDS for t in tokens)
    topic = bool(set(entities.concepts) & _TOPIC_CONCEPTS) or any(t.startswith(_TOPIC_STEMS + _TOPIC_LATIN) for t in tokens)
    return question and topic


def _title(doc_id: str) -> str:
    doc = _DOCS.get(doc_id)
    return (getattr(doc, "title_bn", "") or doc.title) if doc else doc_id


def _clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + " …"


def _without_helpline(text: str) -> str:
    return " ".join(s for s in sentences(text) if "16123" not in latin(s))


async def advisory_reply(question: str, rag: RagQueryResult, offline: bool) -> tuple[str, AnswerMeta]:
    """An answer from the retrieved passages citing [DOC-ID]; general guidance with the helpline when nothing relevant was
    found; the top passage itself when no model can word it."""
    passages: dict[str, str] = {}
    tools: list[str] = []
    for strip in rag.verified_context:
        if strip.source == "GraphRAG" or strip.source.startswith("MCP:"):
            tools.append(_clip(shield(strip.text), PASSAGE_CHARS))
        elif strip.source in passages or len(passages) < MAX_PASSAGES:
            passages[strip.source] = f"{passages.get(strip.source, '')} {strip.text}".strip()
    passages = {doc_id: _clip(shield(text), PASSAGE_CHARS) for doc_id, text in passages.items()}
    tools = tools[:MAX_TOOL_STRIPS]
    # B2 may add a "nothing relevant" verdict: anything but CORRECT/AMBIGUOUS means the library does not cover it.
    library = rag.crag.verdict in ("CORRECT", "AMBIGUOUS") and bool(passages)

    if library:
        top = next(iter(passages))
        summary = getattr(_DOCS.get(top), "summary_bn", "")
        fallback = f"জ্ঞানভান্ডারের নথি ({_title(top)}) বলছে: {summary or passages[top]} [{top}]"
        fallback_sources = [AnswerSource(doc_id=top, title=_title(top))]
    else:
        fallback, fallback_sources = f"এই প্রশ্নের যাচাই করা উত্তর আমাদের জ্ঞানভান্ডারে নেই। {HELPLINE_BN}", []

    def rules(reason: str, guard: Literal["replaced", "not_needed"] = "not_needed",
              latency: float | None = None) -> tuple[str, AnswerMeta]:
        return fallback, AnswerMeta(mode="advisory", engine="rules", guard=guard, reason=reason, sources=fallback_sources,
                                    verified_from_library=library, latency_ms=latency)

    if offline:
        return rules("offline mode: the reply is the library's own text, without a language model")
    if library:
        lines = "\n".join(f"[{doc_id}] {text}" for doc_id, text in passages.items())
        tool_lines = "\n\nটুলের ফলাফল:\n" + "\n".join(f"- {t}" for t in tools) if tools else ""
        system, prompt = ADVISORY_SYSTEM, f"অনুচ্ছেদ:\n{lines}{tool_lines}\n\nকৃষকের প্রশ্ন: {shield(question)}\n\nউত্তর:"
    else:
        system, prompt = GENERAL_SYSTEM, f"কৃষকের প্রশ্ন: {shield(question)}\n\nউত্তর:"
    try:
        draft = await write(system, prompt, ADVISORY_TOKENS)
    except WriterUnavailable as exc:
        return rules(f"{exc}; this is the library's own text" if library else f"{exc}; this is the fixed reply")

    text = clean(draft.text) if library else _without_helpline(clean(draft.text))
    cited = list(dict.fromkeys(_CITE.findall(text)))
    problem = "it was cut off at the length limit" if draft.cut_off else text_problem(text)
    if problem is None and library:
        unknown = [c for c in cited if c not in passages]
        invented = invented_numbers(uncited(text), [q for t in (*passages.values(), *tools) for q in quantities(t)])
        problem = ("it cited no document" if not cited
                   else f"it cited documents that were not retrieved ({', '.join(unknown)})" if unknown
                   else f"it used numbers the passages do not contain ({', '.join(invented[:3])})" if invented else None)
    elif problem is None:
        problem = ("it cited documents although the library has no answer" if cited
                   else "it gave numbers the library cannot back" if quantities(text) else None)
    if problem:
        return rules(f"{settings.advisor_model} wrote a reply, but {problem}; this is the "
                     + ("library's own text" if library else "fixed reply"), "replaced", draft.latency_ms)
    text = bangla_digits(text if library else f"{text} {HELPLINE_BN}")
    return text, AnswerMeta(
        mode="advisory", engine="llm", model=settings.advisor_model, runtime=runtime_label(), guard="passed",
        reason=("it answers from the retrieved passages and cites only them" if library
                else "the library has no verified answer, so this is general guidance with the helpline"),
        sources=[AnswerSource(doc_id=c, title=_title(c)) for c in cited], verified_from_library=library,
        latency_ms=draft.latency_ms, tokens_per_s=draft.tokens_per_s)


def clarification(reason: str) -> AnswerMeta:
    return AnswerMeta(mode="clarification", engine="rules", reason=reason)
