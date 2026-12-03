"""Self-check for the knowledge library: every document carries Bangla and a named source, farmers' own questions about
the field guides find the right guide in the top 3, and CRAG says "nothing relevant" (verdict INCORRECT) for questions
the library does not cover.
Run from backend/:  .venv/Scripts/python -m tests.check_knowledge   (offline: weather lookups are blacked out)"""

import asyncio
import re
import time
from collections import Counter

from mcp_servers.agri_weather_sar_mcp import NETWORK_BLACKOUT
from rag.crag_pipeline import CRAG_PIPELINE, RELEVANCE_FLOOR
from rag.hybrid_retriever import get_retriever
from rag.knowledge_seed import FIELD_GUIDES, GUIDE, KNOWLEDGE_DOCS, LIBRARY_DOCS
from rag.lexicon import OTHER_CROP_TERMS
from schemas.mcp_models import Crop

BANGLA = re.compile(r"[ঀ-৿]")

# (gold document, the farmer's question). Standard Bangla first, then dialect (Rangpuri, Bogura, Sylheti), Banglish and
# English. Every field guide has at least two Bangla questions. "A|B": either document answers the question.
QUESTIONS: tuple[tuple[str, str], ...] = (
    ("BRRI-RICE-BLAST-01", "ধানের পাতায় চোখের মতো লম্বাটে দাগ পড়ছে, মাঝখানটা ছাই রঙের। এটা কী রোগ, কী করব?"),
    ("BRRI-RICE-BLAST-01", "শীষ বের হওয়ার পর গোড়া কালো হয়ে শীষ ভেঙে পড়ছে, ধান চিটা হয়ে যাচ্ছে। কী ওষুধ দিব?"),
    ("BRRI-RICE-BLAST-01", "dhaner pata te chokher moto dag, blast rog hoyeche naki?"),
    ("BRRI-RICE-BLB-01", "ধানের পাতার আগা থেকে হলুদ হয়ে শুকিয়ে যাচ্ছে, ঝড়ের পর বেশি হইছে। এটা কি পাতা পোড়া রোগ?"),
    ("BRRI-RICE-BLB-01", "ধানের পাতা পোড়া রোগ হলে কী করতে হয়?"),
    ("BRRI-RICE-BLB-01", "হামার ধানের পাতা আগা থাকি শুকি যাওছে বাহে, কী করমু?"),
    ("BRRI-RICE-SHB-01", "ধানের খোলে পানির কাছে ছাই রঙের দাগ, সাপের খোলসের মতো হয়ে উপরে উঠছে। কী করব?"),
    ("BRRI-RICE-SHB-01", "খোল পোড়া রোগ ঠেকাতে কী করতে হবে?"),
    ("BRRI-RICE-BPH-01", "ধানের গোড়ায় বাদামি রঙের ছোট পোকা, জমিতে গোল গোল হয়ে ধান মরে যাচ্ছে। কী করব?"),
    ("BRRI-RICE-BPH-01", "হামার আমন ধানত কারেন্ট পোকা লাগিছে, ক্যাংকা করে দমন করমু?"),
    ("BRRI-RICE-BPH-01", "dhane current poka lagse, gola gola hoye dhan mora jacche, ki korbo?"),
    ("BRRI-RICE-SB-01", "ধানগাছের মাঝের ডিগ শুকিয়ে মরে যাচ্ছে, টান দিলে উঠে আসে। মাজরা পোকা নাকি?"),
    ("BRRI-RICE-SB-01", "শীষ বের হয়ে সাদা হয়ে গেছে, ভেতরে চাল নাই। মাজরা পোকা দমনে কী করব?"),
    ("BRRI-RICE-AWD-01", "বোরো ধানে কম পানিতে সেচ দেওয়ার কোনো নিয়ম আছে? পাইপ দিয়ে মাপার কথা শুনেছি।"),
    ("BRRI-RICE-AWD-01", "এডব্লিউডি পদ্ধতিতে কখন আবার সেচ দিতে হয়?"),
    ("BRRI-RICE-AWD-01", "how does alternate wetting and drying work in boro rice?"),
    ("BRRI-RICE-FERT-01", "রোপা ধানে ইউরিয়া কয় কিস্তিতে দিব আর টিএসপি পটাশ কখন দিব?"),
    ("BRRI-RICE-FERT-01", "ধানের চারা খাটো হয়ে পাতায় মরিচা রঙের দাগ পড়ছে, খৈরা রোগ নাকি? কী সার দিব?"),
    ("BRRI-RICE-FERT-01", "guti urea kivabe dite hoy dhane?"),
    ("BRRI-AMAN-FLOOD-01", "বন্যায় আমনের বীজতলা ডুবে গেছে, এখন চারা কোথায় পাব?"),
    ("BRRI-AMAN-FLOOD-01", "আমরার জমিনো বানর ফানি ঢুকছে, বীজতলা ডুবি গেছে, অখন চারা কই করতাম?"),
    ("BRRI-AMAN-FLOOD-01", "বন্যা হয় এমন জমিতে কোন আমন ধান লাগাব যেটা পানিতে ডুবে থাকলেও মরে না?"),
    ("BRRI-RICE-SEED-01", "ধানের বীজ কীভাবে শুকিয়ে রাখলে পরের বছর ভালো গজাবে?"),
    ("BRRI-RICE-SEED-01", "বীজ ধান রাখার আগে কতটা শুকাতে হয়, আর গজানোর পরীক্ষা কীভাবে করব?"),
    ("BARI-POT-FERT-01", "আলুতে ইউরিয়া সার কখন দিব, আর মাটি কখন তুলে দিব?"),
    ("BARI-POT-FERT-01", "আলুর জমিতে কয়বার সেচ দিতে হয়, আলু তোলার আগে কবে সেচ বন্ধ করব?"),
    ("BARI-POT-FERT-01", "মুই আলুত সার কোনদিন দেইম বাহে, মাটি তোলার সময় কী দেওয়া নাগে?"),
    ("BARI-POT-PEST-01", "রাতে আলুর ছোট গাছ গোড়া থেকে কেটে ফেলছে কোনো পোকা। কী করব?"),
    ("BARI-POT-PEST-01", "আলু গাছে জাব পোকা লেগেছে, বীজ আলুর জন্য কী করতে হবে?"),
    ("BARI-POT-WILT-01", "আলু গাছ সবুজ থাকতেই হঠাৎ নেতিয়ে পড়ছে, আলু কাটলে ভেতরে বাদামি দাগ। কী রোগ?"),
    ("BARI-POT-WILT-01", "আলুর গায়ে খসখসে দাদের মতো দাগ হয়, এটা কেন হয়?"),
    ("BARI-POT-WILT-01", "alu gach dhole porche, ki rog?"),
    ("BARI-POT-HARVEST-01", "আলু কখন তুলব বুঝব কীভাবে, আর ঘরে কীভাবে রাখলে পচবে না?"),
    ("BARI-POT-HARVEST-01", "সবুজ হয়ে যাওয়া আলু খাওয়া যায়? ঘরে আলু রাখার ভালো নিয়ম কী?"),
    ("CIP-SEED-POT-01", "নিজের বীজ আলু কীভাবে ভালো রাখব? শুনেছি আলোতে রাখলে ভালো কুশি হয়।"),
    ("CIP-SEED-POT-01", "বীজ আলুর খেতে মোজাইক বা পাতা মোড়ানো গাছ দেখলে কী করতে হয়?"),
    ("BARI-BRINJAL-FSB-01", "বেগুনের ডগা নেতিয়ে পড়ছে আর বেগুনে ছিদ্র, পোকা ভেতরে। কী করব?"),
    ("BARI-BRINJAL-FSB-01", "বেগুনের ফল ছিদ্রকারী পোকা দমনে ফেরোমন ফাঁদ কাজ করে?"),
    ("BARI-BRINJAL-FSB-01", "begun e poka dhukse, fol e chidro, ki korbo?"),
    ("BARI-BRINJAL-WILT-01", "বেগুন গাছ পাতা সবুজ থাকতেই মরে যাচ্ছে, প্রতি বছর একই জমিতে হয়। কী করব?"),
    ("BARI-BRINJAL-WILT-01", "বেগুন গাছের পাতা খুব ছোট ছোট হয়ে গেছে, ফল ধরছে না। কী রোগ?"),
    ("BARI-CHILI-CURL-01", "মরিচের পাতা কুঁকড়ে যাচ্ছে, গাছ বাড়ছে না। কোন ওষুধ দিব?"),
    ("BARI-CHILI-CURL-01", "হামার মরিচ গাছের পাতা কোঁকড়া হয়্যা গেছে, ক্যাংকা করমু?"),
    ("BARI-CHILI-CURL-01", "moricher pata kukra hoye jacche"),
    ("BARI-CHILI-SEED-01", "মরিচের বীজতলায় চারা গোড়া পচে ঢলে পড়ছে। কী করব?"),
    ("BARI-CHILI-SEED-01", "মরিচের চারা করার আগে বীজতলার মাটি কীভাবে শোধন করব?"),
    ("BARI-TOM-TYLCV-01", "টমেটোর কচি পাতা হলুদ হয়ে উপরের দিকে কুঁকড়ে যাচ্ছে, গাছ বাড়ছে না।"),
    ("BARI-TOM-TYLCV-01", "টমেটোতে সাদা মাছি অনেক, পাতা কোঁকড়ানো ভাইরাস ঠেকাব কীভাবে?"),
    ("BARI-TOM-WILT-01", "টমেটো গাছ সবুজ থাকতেই হঠাৎ ঢলে পড়ছে। কী করব?"),
    ("BARI-TOM-WILT-01", "কুয়াশার সময় টমেটোর পাতা আর ফল কালো হয়ে পচে যাচ্ছে, কোন ওষুধ দিব?"),
    ("BARI-TOM-HARVEST-01", "দূরের বাজারে পাঠাতে টমেটো কখন তুলব? পাকানোর জন্য কিছু দেওয়া যাবে?"),
    ("BARI-TOM-HARVEST-01", "কাঁচা টমেটো কি ফ্রিজে রাখা যায়? বস্তায় ভরলে থেঁতলে যায়।"),
    ("BARI-ONION-PB-01", "পেঁয়াজের পাতায় বেগুনি রঙের দাগ পড়ছে, কী রোগ?"),
    ("BARI-ONION-PB-01", "পেঁয়াজের পাতায় রুপালি দাগ আর আগা শুকিয়ে যাচ্ছে, থ্রিপস নাকি?"),
    ("BARI-ONION-PB-01", "peyaj er patay dag porse, ki oshudh dibo?"),
    ("BARI-ONION-STORE-01", "পেঁয়াজ কখন তুলব আর কীভাবে রাখলে পচবে না?"),
    ("BARI-ONION-STORE-01", "ঘরে পেঁয়াজ রাখলে গজিয়ে যায় আর পচে, ভালোভাবে রাখার নিয়ম কী?"),
    ("BWMRI-MAIZE-FAW-01", "ভুট্টা গাছের মাথার পাতা ছিদ্র করে খাচ্ছে, করাতের গুঁড়ার মতো ময়লা। কোন পোকা?"),
    ("BWMRI-MAIZE-FAW-01", "ভুট্টায় ফল আর্মিওয়ার্ম দমনে কী করব?"),
    ("BWMRI-MAIZE-FAW-01", "fall armyworm in maize, how to control?"),
    ("BWMRI-MAIZE-CROP-01", "ভুট্টায় কখন সেচ দেওয়া সবচেয়ে জরুরি, আর কখন তুলব?"),
    ("BWMRI-MAIZE-CROP-01", "ভুট্টা ঘরে রাখলে ছত্রাক ধরে যায়, কতটা শুকাতে হবে?"),
    ("BWMRI-WHEAT-BLAST-01", "গমের শীষ আগেভাগে সাদা হয়ে যাচ্ছে, দানা চিটা। এটা কি ব্লাস্ট?"),
    ("BWMRI-WHEAT-BLAST-01", "গমের ব্লাস্ট রোগ ঠেকাতে কোন জাত লাগাব?"),
    ("BWMRI-WHEAT-CROP-01", "গম কবে বুনলে ভালো ফলন হয়, প্রথম সেচ কখন দিব?"),
    ("BWMRI-WHEAT-CROP-01", "দেরিতে গম বুনলে কী সমস্যা হয়?"),
    ("BARI-MUSTARD-PEST-01", "কুয়াশায় সরিষার ফুলে জাব পোকা ধরছে, কখন স্প্রে করব?"),
    ("BARI-MUSTARD-PEST-01", "সরিষার পাতায় আর ফলে গোল গোল কালো দাগ পড়ছে, কী করব?"),
    ("BARI-MUSTARD-CROP-01", "আমন কাটার পর আর বোরোর আগে সরিষা করা যায়? কোন জাত?"),
    ("BARI-MUSTARD-CROP-01", "সরিষা কখন কাটলে দানা ঝরে পড়ে না?"),
    ("BJRI-JUTE-RET-01", "পাট জাগ দেওয়ার সময় কলাগাছ দিয়ে ডোবালে কী সমস্যা? আঁশ কালো হয় কেন?"),
    ("BJRI-JUTE-RET-01", "পানি কম, পাট পচানোর অন্য কোনো উপায় আছে?"),
    ("BJRI-JUTE-RET-01", "pat jag dibo kivabe, ash kalo hoye jay"),
    ("BJRI-JUTE-PEST-01", "পাটের পাতার নিচে দল বেঁধে শুঁয়োপোকা, পাতা খেয়ে ফেলছে। কী করব?"),
    ("BJRI-JUTE-PEST-01", "পাট গাছের কাণ্ডে কালো দাগ পড়ে ভেঙে যাচ্ছে, কী রোগ?"),
    ("BARI-LENTIL-DIS-01", "মসুরের পাতায় বাদামি দাগ পড়ে পাতা ঝরে যাচ্ছে, খেত পুড়ে যাওয়ার মতো লাগছে।"),
    ("BARI-LENTIL-DIS-01", "মসুরের চারা হলুদ হয়ে গোড়া পচে মরে যাচ্ছে। কী করব?"),
    ("BINA-LENTIL-02", "মসুর বীজে জীবাণু সার কীভাবে মেশাব?"),
    ("BINA-LENTIL-02", "ঘরে রাখা মসুর ডালে পোকা ধরে ফুটো করে দেয়, কীভাবে রাখব?"),
    ("DAE-PEST-SAFE-01", "কীটনাশক স্প্রে করার সময় কী কী সাবধানতা নিতে হয়?"),
    ("DAE-PEST-SAFE-01", "স্প্রে করার পর মাথা ঘুরছে আর বমি হচ্ছে, কী করব?"),
    ("DAE-PHI-01", "সবজিতে স্প্রে করার কত দিন পর তুলে বাজারে বেচা যাবে?"),
    ("DAE-PHI-01", "মরিচে ওষুধ দেওয়ার পর কতদিন অপেক্ষা করতে হয়?"),
    ("DAE-PHI-01|BARI-BRINJAL-01", "বেগুনে স্প্রে করার কত দিন পর বেগুন তুলে বাজারে বেচা যাবে?"),  # both answer it
    ("DAE-IPM-01", "রাসায়নিক ছাড়া পোকা দমনের উপায় কী? আইপিএম কী?"),
    ("DAE-IPM-01", "উপকারী পোকা বাঁচিয়ে কীভাবে পোকা দমন করব?"),
    ("FFWC-FLOOD-PREP-01", "বন্যার খবর পেলে বীজ আর গরু-ছাগল কীভাবে রক্ষা করব?"),
    ("FFWC-FLOOD-PREP-01", "বন্যার পূর্বাভাস কোথায় পাব?"),
    ("BMD-CYCLONE-01", "ঘূর্ণিঝড়ের সংকেত দিলে খেতের ধান নিয়ে কী করব?"),
    ("BMD-CYCLONE-01", "জলোচ্ছ্বাসে জমিতে লোনা পানি ঢুকেছে, এখন কী করব?"),
    ("BMD-HEAT-01", "তাপপ্রবাহে ধানে ফুল আসছে, চিটা হবে নাকি? কী করব?"),
    ("BMD-HEAT-01", "খুব গরমে সবজিতে কখন পানি দেব?"),
    ("BMD-COLD-01", "শৈত্যপ্রবাহে বোরোর বীজতলার চারা হলুদ হয়ে মরে যাচ্ছে, কী করব?"),
    ("BMD-COLD-01", "জাড়ত বীজতলার চারা মরি যাওছে বাহে, কী করমু?"),
    ("DAM-MARKET-01", "আজকের বাজারদর কোথায় জানতে পারব?"),
    ("DAM-MARKET-01", "দল বেঁধে বিক্রি করলে কি দাম বেশি পাওয়া যায়?"),
    ("BB-AGRICREDIT-01", "বর্গাচাষি কি ব্যাংক থেকে কৃষি ঋণ পায়?"),
    ("BB-AGRICREDIT-01", "১০ টাকায় কৃষকের ব্যাংক হিসাব খোলা যায়?"),
    ("BB-AGRICREDIT-01", "মহাজনের দাদন নিলে কী ক্ষতি?"),
    ("AIS-HELPLINE-01", "কৃষি কল সেন্টারের নম্বর কত?"),
    ("AIS-HELPLINE-01", "ফসলের সমস্যায় কোথায় ফোন করব?"),
    ("AIS-HELPLINE-01", "krishi call center er number koto?"),
    ("DAE-RAT-01", "ধানখেতে ইঁদুর খুব ক্ষতি করছে, কীভাবে দমন করব?"),
    ("DAE-RAT-01", "গোলার ধান ইঁদুর খেয়ে ফেলছে, কী করব?"),
    ("DAE-SOIL-01", "মাটি পরীক্ষা কোথায় করাব?"),
    ("DAE-SOIL-01", "জমিতে জৈব সার কীভাবে বাড়াব? ধৈঞ্চা চাষ করলে লাভ কী?"),
    ("BARI-VEG-FERT-01", "বেগুন আর মরিচ লাগানোর জন্য বেড কীভাবে বানাব, সার কীভাবে দিব?"),
    ("BARI-VEG-FERT-01", "টমেটো গাছে খুঁটি আর মালচিং কেন দিতে হয়?"),
)

# Questions that name no crop and use no farming word: CRAG must find nothing relevant. (A question that borrows a
# farming word, such as "bitcoin er dam koto?" with দাম = price, still retrieves market passages; the answer engine is
# told to answer only from what they say.)
OFF_TOPIC = (
    "আজকের ক্রিকেট খেলার স্কোর কত?", "আমেরিকার ভিসা পেতে কত দিন লাগে?", "my phone screen is broken, how to repair it?",
    "মোবাইল ফোনের স্ক্রিন ভেঙে গেছে, কোথায় সারাব?", "amar mobile nosto hoye geche, kothay thik korbo?",
    "সিনেমা হলে নতুন কোন ছবি চলছে?", "how do I cook biryani at home?", "আমার ছেলের স্কুলে ভর্তির নিয়ম কী?",
    "who won the football world cup?", "পাসপোর্ট করতে কী কী কাগজ লাগে?",
)


def check_documents() -> None:
    ids = [d.doc_id for d in LIBRARY_DOCS]
    assert len(ids) == len(set(ids)), [i for i, n in Counter(ids).items() if n > 1]
    assert len(LIBRARY_DOCS) >= 60 and LIBRARY_DOCS[:len(KNOWLEDGE_DOCS)] == KNOWLEDGE_DOCS, len(LIBRARY_DOCS)
    crop_names = {c.value for c in Crop} | set(OTHER_CROP_TERMS.values())
    for d in LIBRARY_DOCS:
        assert BANGLA.search(d.title_bn) and BANGLA.search(d.summary_bn), f"{d.doc_id}: Bangla title and summary"
        assert d.source.strip() and d.title.strip() and d.text.strip(), f"{d.doc_id}: named source"
        assert set(d.crops) <= crop_names, (d.doc_id, d.crops)
    for d in FIELD_GUIDES:
        assert d.doc_type == GUIDE and "summary" in d.doc_type and d.year == 0, (d.doc_id, d.doc_type, d.year)
    asked = Counter(gold for gold, q in QUESTIONS if BANGLA.search(q))
    assert all(asked[d.doc_id] >= 2 for d in FIELD_GUIDES), [d.doc_id for d in FIELD_GUIDES if asked[d.doc_id] < 2]
    print(f"documents: {len(LIBRARY_DOCS)} ({len(FIELD_GUIDES)} field guides), every one with Bangla and a source")


def check_recall() -> None:
    ranks: list[tuple[str, str, int | None]] = []
    for gold, question in QUESTIONS:
        _, chunks = CRAG_PIPELINE.retrieve(question)
        docs = list(dict.fromkeys(c.doc_id for c in chunks))
        ranks.append((gold, question, min((docs.index(g) + 1 for g in gold.split("|") if g in docs), default=None)))
    n = len(ranks)
    at1 = sum(r == 1 for *_, r in ranks) / n
    at3 = sum(r is not None and r <= 3 for *_, r in ranks) / n
    print(f"field-guide questions: {n}, recall@1 {at1:.3f}, recall@3 {at3:.3f} "
          f"(dialect retriever: {get_retriever().stats['dialect_retriever'] or 'not installed'})")
    misses = [(gold, q, r) for gold, q, r in ranks if r is None or r > 3]
    assert not misses, misses


async def check_verdicts() -> None:
    token = NETWORK_BLACKOUT.set(True)
    try:
        for question in OFF_TOPIC:
            res = await CRAG_PIPELINE.run(question)
            assert res.crag.verdict == "INCORRECT" and not res.verified_context and not res.mcp_augmentation, (
                question, res.crag.verdict, res.rewrite.concepts)
        for gold, question in QUESTIONS:
            res = await CRAG_PIPELINE.run(question)
            cited = {s.source for s in res.verified_context}
            assert res.crag.verdict != "INCORRECT" and cited & set(gold.split("|")), (
                question, res.crag.verdict, [(g.chunk_id, g.label, g.confidence) for g in res.crag.grades[:3]])
    finally:
        NETWORK_BLACKOUT.reset(token)
    print(f"verdicts: {len(OFF_TOPIC)} off-topic questions INCORRECT (nothing relevant, relevance floor "
          f"{RELEVANCE_FLOOR}); all {len(QUESTIONS)} library questions get their guide's sentences as context")


if __name__ == "__main__":
    started = time.perf_counter()
    get_retriever()
    print(f"index built in {time.perf_counter() - started:.2f}s: {get_retriever().stats['chunks']} chunks")
    check_documents()
    check_recall()
    asyncio.run(check_verdicts())
    print("knowledge: all checks passed")
