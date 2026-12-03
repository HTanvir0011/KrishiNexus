"""Bangla / dialect / Banglish lexicon shared by retrieval, HyDE rewriting and memory.

Maps informal farmer speech (Standard Bangla, Rangpuri, Bogura Varendri, Sylheti and
romanised Banglish) onto canonical English agronomic concepts, crops and districts so
lexical (BM25) and dense retrieval work over an English-language knowledge base.
"""

from __future__ import annotations

import re
import unicodedata
from collections import Counter
from functools import lru_cache

from schemas.mcp_models import Crop

BANGLA_TO_ASCII_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")

# Surface form (Bangla, dialect or Banglish) -> canonical English concept tokens.
CONCEPT_LEXICON: dict[str, str] = {
    # storage and spoilage
    "কোল্ড স্টোরেজ": "cold storage", "কোল্ডস্টোরেজ": "cold storage", "হিমাগার": "cold storage",
    "হিমঘর": "cold storage", "cold storage": "cold storage", "himagar": "cold storage",
    "তাপমাত্রা": "temperature", "টেম্পারেচার": "temperature", "ঠান্ডা": "temperature cooling",
    "আর্দ্রতা": "humidity", "আদ্রতা": "humidity", "ভাপ": "humidity",
    "পচবে": "rot spoilage", "পচে": "rot spoilage", "পচা": "rot spoilage", "পচি": "rot spoilage",
    "পচন": "rot spoilage", "নষ্ট": "spoilage loss", "pocha": "rot spoilage", "poche": "rot spoilage",
    "রাখলে": "store storage", "রাখমু": "store storage", "রাখুম": "store storage", "রাখতাম": "store storage",
    "রাখব": "store storage", "মজুদ": "store storage",
    # selling and markets
    "বেচব": "sell market", "বেচমু": "sell market", "বেচুম": "sell market", "ব্যাচমু": "sell market",
    "বেচতাম": "sell market", "বেচি": "sell market", "বিক্রি": "sell market", "বেচা": "sell market",
    "becbo": "sell market", "bechbo": "sell market", "bikri": "sell market",
    "দাম": "price", "বাজারদর": "price", "dam": "price", "koto": "price", "কত টাকা": "price",
    "সিন্ডিকেট": "syndicate intermediary", "ফড়িয়া": "faria intermediary", "ফরিয়া": "faria intermediary",
    "দালাল": "intermediary middleman", "আড়তদার": "aratdar intermediary", "আড়ৎ": "arat wholesale",
    "আড়ত": "arat wholesale", "পাইকার": "paiker wholesale", "বেপারী": "bepari intermediary",
    "বাজার": "market", "হাট": "market haat",
    "কোটা": "quota", "ব্যবসায়ী": "trader", "ভাড়া": "tariff fee",
    "জায়গা": "space", "জায়গা": "space",
    # credit
    "ঋণ": "credit loan", "লোন": "credit loan", "টাকা ধার": "credit loan", "কর্জ": "credit loan",
    # disease and chemicals
    "ধসা": "late blight", "নাবি ধসা": "late blight", "মড়ক": "late blight disease", "ব্লাইট": "blight",
    "রোগ": "disease", "পোকা": "pest insect", "কীটনাশক": "pesticide", "বিষ": "pesticide",
    "ছত্রাকনাশক": "fungicide", "ফরমালিন": "formalin", "কার্বাইড": "calcium carbide",
    "dhosha": "late blight", "dhosa": "late blight", "nabi dhosha": "late blight", "blight": "blight",
    "rog": "disease", "poka": "pest insect", "bish": "pesticide", "oshudh": "pesticide fungicide",
    "oshud": "pesticide fungicide", "ঔষধ": "pesticide fungicide", "ওষুধ": "pesticide fungicide",
    # flood and weather
    "বন্যা": "flood", "ঢল": "flash flood", "পাহাড়ি ঢল": "flash flood", "পানি আইতাছে": "flood water rising",
    "বাঁধ": "embankment", "বাধ": "embankment", "বৃষ্টি": "rain", "ঝড়": "storm",
    "ধান কাটা": "harvest", "কাটমু": "harvest", "কাটব": "harvest",
    # transport
    "ট্রাক": "truck transport", "গাড়ি": "transport", "পরিবহন": "transport",
    # rice diseases and pests (field guides)
    "ব্লাস্ট": "blast", "ব্লাষ্ট": "blast", "blast": "blast", "চোখের মতো": "blast eye", "চোখের মত": "blast eye",
    "শীষ": "panicle", "শিষ": "panicle", "চিটা": "empty grains", "chita": "empty grains",
    "পাতা পোড়া": "bacterial leaf blight", "পাতাপোড়া": "bacterial leaf blight", "পাতা পুড়ে": "bacterial leaf blight",
    "খোল পোড়া": "sheath blight", "খোলপোড়া": "sheath blight", "সাপের খোলস": "sheath blight snake",
    "কারেন্ট পোকা": "brown planthopper current", "current poka": "brown planthopper current", "বাদামি গাছফড়িং": "brown planthopper",
    "গাছফড়িং": "planthopper", "বিপিএইচ": "brown planthopper", "bph": "brown planthopper", "planthopper": "planthopper",
    "মাজরা": "stem borer", "majra": "stem borer", "মরা ডিগ": "dead heart", "সাদা শীষ": "white head",
    "আলোর ফাঁদ": "light traps", "পার্চিং": "perches", "ডাল পুঁতে": "perches",
    "এডব্লিউডি": "alternate wetting drying awd", "awd": "alternate wetting drying awd",
    "ভেজানো ও শুকানো": "alternate wetting drying", "ভেজা-শুকনা": "alternate wetting drying",
    "সেচ": "irrigation irrigate", "sech": "irrigation irrigate", "পানি দিব": "irrigation", "পানি দেব": "irrigation",
    "ইউরিয়া": "urea", "গুটি ইউরিয়া": "guti urea granules", "টিএসপি": "tsp", "পটাশ": "potash", "এমওপি": "potash",
    "জিপসাম": "gypsum", "দস্তা": "zinc", "জিংক": "zinc", "খৈরা": "khaira zinc", "খইরা": "khaira zinc",
    "সার": "fertiliser", "shar": "fertiliser", "sar": "fertiliser", "জৈব সার": "compost organic", "কম্পোস্ট": "compost",
    "কেঁচো সার": "vermicompost", "ধৈঞ্চা": "dhaincha green manure", "মাটি পরীক্ষা": "soil testing", "mati porikkha": "soil testing",
    "বীজতলা": "seedbed nursery", "বীজ": "seed", "bij": "seed", "beej": "seed", "চারা": "seedlings",
    "গজা": "germination sprouting", "অঙ্কুর": "germination", "কুশি": "tillers",
    "ডুব": "submergence submerged", "জলমগ্ন": "submergence", "ভাসমান বীজতলা": "floating seedbed", "দাপোগ": "dapog",
    # potato
    "কাটুই": "cutworm", "katui": "cutworm", "জাব পোকা": "aphid aphids", "জাবপোকা": "aphid aphids", "jab poka": "aphid aphids",
    "ঢলে পড়": "wilt", "ঢলে পরে": "wilt", "নেতিয়ে": "wilt", "নেতানো": "wilt", "ঝিমিয়ে": "wilt", "ঝিমায়": "wilt",
    "dhole pore": "wilt", "dhole pora": "wilt", "dhole porche": "wilt", "dhole porse": "wilt", "dhole poreche": "wilt",
    "wilt": "wilt",
    "দাদ": "common scab", "স্ক্যাব": "common scab", "খসখসে": "scab", "মাটি তোলা": "earthing", "মাটি তুলে": "earthing",
    "ভাইরাস": "virus", "মোজাইক": "mosaic", "পাতা মোড়ানো": "leaf roll", "খোসা": "skin",
    "বীজ আলু": "seed potato", "সবুজ আলু": "green", "বিক্ষিপ্ত আলো": "diffused light",
    # brinjal, chili, tomato
    "ডগা ও ফল ছিদ্রকারী": "fruit shoot borer", "ফল ছিদ্রকারী": "fruit borer", "ছিদ্রকারী": "borer", "ডগা": "shoot shoots",
    "ফেরোমন": "pheromone", "বিটি বেগুন": "bt brinjal", "কলম": "grafting grafted", "গ্রাফটিং": "grafting",
    "ক্ষুদে পাতা": "little leaf", "ছোট পাতা": "little leaf", "পাতাফড়িং": "leafhopper", "জ্যাসিড": "leafhopper",
    "কোঁকড়া": "curl", "কোঁকড়ানো": "curl", "কোকড়ানো": "curl", "কুঁকড়ে": "curl", "কুকড়ে": "curl", "কুঁকড়া": "curl",
    "kukra": "curl", "kokra": "curl", "কুচকে": "curl",
    "সাদা মাছি": "whitefly whiteflies", "থ্রিপস": "thrips", "মাকড়": "mites", "মাইট": "mites",
    "গোড়া পচা": "damping rot collar", "গোড়া পচে": "damping rot collar", "ড্যাম্পিং": "damping",
    "পাকানো": "ripen ripening", "পাকাতে": "ripen ripening", "ফ্রিজ": "refrigerator", "ক্রেট": "crates",
    # onion, maize, wheat, mustard, jute, lentil
    "পার্পল ব্লচ": "purple blotch", "বেগুনি দাগ": "purple blotch", "কিউরিং": "curing", "মাচা": "rack macha",
    "ফল আর্মিওয়ার্ম": "fall armyworm", "আর্মিওয়ার্ম": "armyworm", "আর্মি ওয়ার্ম": "armyworm", "armyworm": "armyworm",
    "army worm": "armyworm", "লেদা পোকা": "armyworm", "মোচা": "cobs", "আফলাটক্সিন": "aflatoxin",
    "মৌমাছি": "bees honeybees", "অল্টারনারিয়া": "alternaria",
    "জাগ": "retting", "পচানো": "retting", "রিবন": "ribbon retting", "আঁশ": "fibre",
    "বিছা": "hairy caterpillar", "bicha": "hairy caterpillar", "শুঁয়োপোকা": "hairy caterpillar",
    "শুয়োপোকা": "hairy caterpillar", "ঘোড়া পোকা": "semilooper", "কাণ্ড পচা": "stem rot",
    "স্টেমফাইলিয়াম": "stemphylium", "জীবাণু সার": "rhizobium biofertiliser", "ডাল পোকা": "pulse beetle",
    # cross-cutting: safety, weather, markets, credit, helplines
    "বালাইনাশক": "pesticide", "স্প্রে": "spray", "spray": "spray", "মাস্ক": "mask", "হাতমোজা": "gloves",
    "বিষক্রিয়া": "poisoning", "মাথা ঘোরা": "dizzy", "বমি": "vomits", "সাবধান": "safety safely", "নিরাপদ": "safety safely",
    "পিএইচআই": "pre harvest interval", "phi": "pre harvest interval", "অপেক্ষার সময়": "interval",
    "স্প্রের পর": "interval", "স্প্রে করার পর": "interval", "স্প্রে করার কত দিন": "interval",
    "ওষুধ দেওয়ার পর": "interval",
    # everyday farm words: a question that uses them is about farming even when it names no crop
    "ফসল": "crop", "fosol": "crop", "গাছ": "plants", "gach": "plants", "gaach": "plants", "খেত": "field", "ক্ষেত": "field", "কৃষি": "agriculture", "কৃষক": "farmers",
    "ফোন কর": "call helpline", "ফোন দি": "call helpline", "তুলব": "harvest", "তুলমু": "harvest", "tulbo": "harvest",
    "আইপিএম": "integrated pest management ipm", "ipm": "integrated pest management ipm",
    "সমন্বিত বালাই": "integrated pest management", "উপকারী পোকা": "natural enemies",
    "পূর্বাভাস": "forecast", "সতর্ক": "warning warnings", "ঘূর্ণিঝড়": "cyclone storm", "সাইক্লোন": "cyclone storm",
    "cyclone": "cyclone", "জলোচ্ছ্বাস": "storm surge", "লোনা": "salt salinity", "লবণ": "salt salinity",
    "সিগন্যাল": "signal signals", "সংকেত": "signal signals",
    "তাপপ্রবাহ": "heatwave heat", "গরম": "heat", "লু হাওয়া": "heatwave", "শৈত্যপ্রবাহ": "cold wave", "শীত": "cold", "জাড়": "cold",
    "কুয়াশা": "fog foggy", "kuasha": "fog foggy",
    "সমবায়": "cooperative group", "দল বেঁধে": "group", "গ্রেড": "grade graded", "বাছাই": "sort sorting",
    "দাদন": "dadon credit", "dadon": "dadon credit", "মহাজন": "moneylenders", "বর্গা": "sharecroppers",
    "ব্যাংক": "bank", "bank": "bank", "হিসাব": "account",
    "কল সেন্টার": "call centre krishi", "call center": "call centre krishi", "call centre": "call centre krishi",
    "হেল্পলাইন": "helpline", "helpline": "helpline", "নম্বর": "call helpline", "number": "call helpline",
    "ইঁদুর": "rats rat", "ইদুর": "rats rat", "indur": "rats rat",
    "উঁচু বেড": "raised beds", "বেড": "beds", "মালচ": "mulch", "খুঁটি": "stake",
}

# Crops the Crop enum does not have: surface form -> the plain name the field guides use in ``crops``.
OTHER_CROP_TERMS: dict[str, str] = {
    "আমন": "Aman Rice", "aman": "Aman Rice",
    "টমেটো": "Tomato", "tomato": "Tomato",
    "পেঁয়াজ": "Onion", "পিঁয়াজ": "Onion", "পিয়াজ": "Onion", "পেয়াজ": "Onion", "piaj": "Onion", "peyaj": "Onion",
    "onion": "Onion",
    "ভুট্টা": "Maize", "ভুট্টার": "Maize", "bhutta": "Maize", "vutta": "Maize", "maize": "Maize", "corn": "Maize",
    "গম": "Wheat", "gom": "Wheat", "wheat": "Wheat",
    "সরিষা": "Mustard", "সরিষা": "Mustard", "শর্ষে": "Mustard", "সর্ষে": "Mustard", "sorisha": "Mustard",
    "shorisha": "Mustard", "mustard": "Mustard",
    "পাট": "Jute", "paat": "Jute", "pat": "Jute", "jute": "Jute",
    "মসুর": "Lentil", "মুসুর": "Lentil", "mosur": "Lentil", "masur": "Lentil", "lentil": "Lentil",
}

# A short Bangla surface form that also starts unrelated longer words: those words never count as the concept.
CONCEPT_EXCLUSIONS: dict[str, tuple[str, ...]] = {
    "ঢল": ("ঢলে পড়", "ঢলে পরে"), "বিষ": ("বিষয়",), "দাদ": ("দাদন", "দাদা", "দাদি"), "মাকড়": ("মাকড়সা",),
    "সার": ("সারা", "সারি", "সারে", "সারবে"), "পাট": ("পাটি", "পাটা"), "গম": ("গমন",), "শীত": ("শীতল",),
    "লোন": ("লোনা",),
}

DIALECT_MARKERS: dict[str, tuple[str, ...]] = {
    "Rangpuri": ("বাহে", "কোনঠে", "মুই", "হামরা", "হামার", "কাইল", "নাগবে", "পচি যাইবে", "যাইবে"),
    "Bogura (Varendri)": ("ক্যাংকা", "লিবে", "ব্যাচমু", "হামাক", "কোটে", "কতিবা"),
    "Sylheti": ("কিতা", "অখন", "বেচতাম", "আইতাছে", "খিতা", "ফানি", "হকল", "বাড়িত"),
    "Banglish": ("alu", "aloo", "koto", "dam", "becbo", "bechbo", "kothay", "pocha"),
}

DIALECT_NORMALIZATION: dict[str, str] = {
    "কোনঠে": "কোথায়", "কোটে": "কোথায়", "মুই": "আমি", "হামরা": "আমরা", "হামার": "আমাদের",
    "কাইল": "কাল", "নাগবে": "লাগবে", "পচি যাইবে": "পচে যাবে", "যাইবে": "যাবে", "ক্যাংকা": "কেমন",
    "লিবে": "নেবে", "ব্যাচমু": "বেচব", "বেচমু": "বেচব", "বেচুম": "বেচব", "কিতা": "কী", "খিতা": "কী",
    "অখন": "এখন", "বেচতাম": "বেচব", "আইতাছে": "আসছে", "ফানি": "পানি", "হকল": "সকল", "রাখমু": "রাখব",
    "রাখুম": "রাখব", "কাটমু": "কাটব", "বাহে": "",
}

CROP_TERMS: dict[str, Crop] = {
    "কার্ডিনাল": Crop.CARDINAL_POTATO, "cardinal": Crop.CARDINAL_POTATO,
    "ডায়মন্ড": Crop.DIAMANT_POTATO, "ডায়মন্ট": Crop.DIAMANT_POTATO, "diamant": Crop.DIAMANT_POTATO, "diamond": Crop.DIAMANT_POTATO,
    "আলু": Crop.CARDINAL_POTATO, "alu": Crop.CARDINAL_POTATO, "aloo": Crop.CARDINAL_POTATO, "potato": Crop.CARDINAL_POTATO,
    "কাঁচা মরিচ": Crop.GREEN_CHILI, "কাঁচামরিচ": Crop.GREEN_CHILI, "মরিচ": Crop.GREEN_CHILI, "morich": Crop.GREEN_CHILI, "chili": Crop.GREEN_CHILI,
    "chilli": Crop.GREEN_CHILI, "বেগুন": Crop.BRINJAL, "begun": Crop.BRINJAL, "brinjal": Crop.BRINJAL,
    "eggplant": Crop.BRINJAL, "বোরো": Crop.BORO_RICE, "ধান": Crop.BORO_RICE, "boro": Crop.BORO_RICE,
    "paddy": Crop.BORO_RICE, "rice": Crop.BORO_RICE, "dhan": Crop.BORO_RICE,
}

DISTRICT_TERMS: dict[str, str] = {
    "মুন্সিগঞ্জ": "Munshiganj", "munshiganj": "Munshiganj", "বিক্রমপুর": "Munshiganj",
    "বগুড়া": "Bogura", "বগুরা": "Bogura", "bogura": "Bogura", "bogra": "Bogura",
    "রংপুর": "Rangpur", "rangpur": "Rangpur", "ঠাকুরগাঁও": "Thakurgaon", "thakurgaon": "Thakurgaon",
    "কুড়িগ্রাম": "Kurigram", "kurigram": "Kurigram", "যশোর": "Jessore", "jessore": "Jessore", "jashore": "Jessore",
    "সুনামগঞ্জ": "Sunamganj", "sunamganj": "Sunamganj", "কিশোরগঞ্জ": "Kishoreganj", "kishoreganj": "Kishoreganj",
    "নেত্রকোনা": "Netrokona", "netrokona": "Netrokona", "সিলেট": "Sylhet", "sylhet": "Sylhet",
    "কারওয়ান বাজার": "Dhaka Karwan Bazar", "কাওরান বাজার": "Dhaka Karwan Bazar", "ঢাকা": "Dhaka Karwan Bazar",
    "dhaka": "Dhaka Karwan Bazar", "karwan bazar": "Dhaka Karwan Bazar", "মিরপুর": "Dhaka Mirpur",
    "কক্সবাজার": "Cox's Bazar", "cox's bazar": "Cox's Bazar",
}

_TOKEN_RE = re.compile(r"[ঀ-৿]+|[a-z0-9]+(?:\.[0-9]+)?", re.IGNORECASE)


def _nfc(text: str) -> str:
    """One encoding for nukta letters (য় ড় ঢ় arrive both precomposed and decomposed) so lookups match either way."""
    return unicodedata.normalize("NFC", text)


@lru_cache(maxsize=None)
def _pattern(term: str, plural: bool) -> re.Pattern[str]:
    if term.isascii():
        # English crop names also arrive as plurals ("potatoes"), Banglish ones with a case ending ("alur", "dhaner").
        suffix = "(?:e?s|er|r|e)?" if plural else ""
        return re.compile(rf"\b{re.escape(term)}{suffix}\b")
    # A Bangla term must start a word (so বিষ is not found inside বিষয়); suffixes after it are case endings.
    return re.compile(rf"(?<![ঀ-৿]){re.escape(term)}")


def _contains(text: str, term: str, plural: bool = False) -> bool:
    if term not in text:
        return False
    excluded = _EXCLUSIONS.get(term, ())
    return any(not text.startswith(excluded, m.start()) for m in _pattern(term, plural).finditer(text))


def _prepared(table: dict[str, str]) -> list[tuple[str, str]]:
    return sorted(((_nfc(k).lower(), v) for k, v in table.items()), key=lambda kv: -len(kv[0]))


_EXCLUSIONS = {_nfc(k): tuple(_nfc(w) for w in v) for k, v in CONCEPT_EXCLUSIONS.items()}
_CONCEPTS = _prepared({**CONCEPT_LEXICON, **{k: v.lower() for k, v in OTHER_CROP_TERMS.items()}})
_CROPS = sorted(((_nfc(k).lower(), v) for k, v in CROP_TERMS.items()), key=lambda kv: -len(kv[0]))
_OTHER_CROPS = _prepared(OTHER_CROP_TERMS)
_DISTRICTS = _prepared(DISTRICT_TERMS)


def normalize_dialect(text: str) -> str:
    out = text
    for dialect_form, standard in sorted(DIALECT_NORMALIZATION.items(), key=lambda kv: -len(kv[0])):
        out = out.replace(dialect_form, standard)
    return re.sub(r"\s{2,}", " ", out).strip()


def detect_dialect(text: str) -> tuple[str, dict[str, int]]:
    lowered = text.lower()
    scores = {name: sum(_contains(lowered, m) for m in markers) for name, markers in DIALECT_MARKERS.items()}
    best = max(scores, key=lambda k: scores[k])
    if scores[best] == 0:
        has_bangla = any("ঀ" <= ch <= "৿" for ch in text)
        return ("Standard Bangla" if has_bangla else "English"), scores
    return best, scores


def concepts_in(text: str) -> list[str]:
    lowered = _nfc(text).lower()
    found: list[str] = []
    for surface, concept in _CONCEPTS:
        if _contains(lowered, surface):
            found.extend(concept.split())
    return list(dict.fromkeys(found))


def detect_crop(text: str) -> Crop | None:
    lowered = _nfc(text).lower()
    for term, crop in _CROPS:
        if _contains(lowered, term, plural=True):
            return crop
    return None


def detect_crop_name(text: str) -> str | None:
    """The crop the text names: a plain name for one the Crop enum lacks ("Onion", "Aman Rice"), else a Crop value."""
    lowered = _nfc(text).lower()
    name = next((name for term, name in _OTHER_CROPS if _contains(lowered, term, plural=True)), None)
    crop = detect_crop(text)
    return name or (crop.value if crop else None)


def detect_district(text: str) -> str | None:
    lowered = _nfc(text).lower()
    for term, district in _DISTRICTS:
        if _contains(lowered, term):
            return district
    return None


def tokenize(text: str, expand_concepts: bool = True) -> list[str]:
    """Lowercased word tokens (Bangla digits as ASCII) plus English concept expansions."""
    normalized = _nfc(text).translate(BANGLA_TO_ASCII_DIGITS).lower()
    tokens = _TOKEN_RE.findall(normalized)
    if expand_concepts:
        tokens.extend(concepts_in(text))
        crop = detect_crop(text)
        if crop is not None:
            tokens.extend(crop.value.lower().split())
    return tokens


def token_counts(text: str) -> Counter[str]:
    return Counter(tokenize(text))
