"""Self-check for the knowledge library: every document carries Bangla and a named source, farmers' own questions about
the library find the right document in the top 3 and get it as context, CRAG says "nothing relevant" (verdict
INCORRECT, nothing_relevant) for questions the library does not cover, the lexicon does not see crops in everyday words,
and the live RAG metrics (GET /evals/metrics) still meet their targets. A held-out set is reported on its own.
Run from backend/:  .venv/Scripts/python -m tests.check_knowledge   (offline: weather lookups are blacked out)"""

import asyncio
import re
import time
from collections import Counter

import numpy as np

from evals.regression_suite import RAG_EVAL_SET, EvaluationEngine
from mcp_servers.agri_weather_sar_mcp import NETWORK_BLACKOUT
from rag.crag_pipeline import CRAG_PIPELINE, RELEVANCE_FLOOR
from rag import hybrid_retriever
from rag.hybrid_retriever import get_retriever
from rag.knowledge_seed import FIELD_GUIDES, GUIDE, KNOWLEDGE_DOCS, LIBRARY_DOCS
from rag.lexicon import OTHER_CROP_TERMS, concepts_in, detect_crop_name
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
    ("CIP-SEED-POT-01", "নিজের বীজ আলু কীভাবে ভালো রাখব? শুনেছি আলোতে রাখলে ভালো অঙ্কুর হয়।"),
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
    # From the review of 3 Dec: English questions that name no crop, pesticide exposure in a farmer's words, Sylheti
    # and Banglish flood and field words, and dialect spellings.
    ("DAM-TRANS-01", "truck freight cost from Bogura to Dhaka and bridge toll"),
    ("DAM-TRANS-01", "what does a 5 ton truck cost per km to Dhaka?"),
    ("BAU-PHL-02", "how much post-harvest loss do traders suffer in the banana value chain"),
    ("BAU-PHL-02", "how much pineapple and mango is lost after harvest"),
    ("AGRI-FIN-01", "collateral-free agri loan interest rate for a smallholder without land title"),
    ("BB-WHR-01", "how do I get a loan against a warehouse receipt?"),
    ("CPD-SYND-01", "how much do aratdars take as commission?"),
    ("CPD-SYND-01|WFP-AGG-01|DAM-MARKET-01|BAU-PHL-02", "banana prices are low, where should I sell?"),
    ("DAE-PHI-01", "সবজিতে স্প্রে করে কালকেই বাজারে বেচা যাবে?"),
    ("DAE-PEST-SAFE-01", "কীটনাশক দেওয়ার পর মাথা ঘুরতেছে"),
    ("DAE-PEST-SAFE-01", "বিষ দেওয়ার পর শরীর খারাপ লাগছে"),
    ("DAE-PEST-SAFE-01", "spray korar por matha ghurche, ki korbo?"),
    ("FFWC-HAOR-01", "হাওরর বান্দ ভাঙি যাইব নি?"),
    ("BMD-HEAT-01", "লু হাওয়ায় সব শুকিয়ে যাচ্ছে"),
    ("BMD-CYCLONE-01", "jomite lobon pani dhukse, ki korbo?"),
    ("FFWC-FLOOD-PREP-01|BARI-VEG-FERT-01|BMD-CYCLONE-01|BWMRI-MAIZE-CROP-01", "khete pani jome ache, ki korbo?"),
    ("FFWC-FLOOD-PREP-01|BRRI-AMAN-FLOOD-01", "borshay jomi dube geche"),
    ("DAE-RAT-01", "ইন্দুর ধান কাইটা ফালাইতাছে"),
    ("BJRI-JUTE-RET-01", "পাট পচাইতে কাদা দিলে কী হয়?"),
)
# The core question: stored-potato guidance in the top 3, and never the seed-potato guide first (it is "never for table
# potatoes").
SELL_OR_STORE = ("আলু হিমাগারে রাখব নাকি এখন বেচব?", "এলা আলু বেচমু না হিমাগারত থুমু?")
SELL_OR_STORE_DOCS = {"BARI-POT-STORE-01", "BARI-POT-VAR-01", "DAM-POT-PRICE-01", "BCSA-QUOTA-01"}

# Questions the library has nothing on: CRAG must say "nothing relevant". A borrowed weak word (দাম, ওষুধ, number,
# bank) or a person's or an animal's illness does not make a question about farming.
OFF_TOPIC = (
    "আজকের ক্রিকেট খেলার স্কোর কত?", "আমেরিকার ভিসা পেতে কত দিন লাগে?", "my phone screen is broken, how to repair it?",
    "মোবাইল ফোনের স্ক্রিন ভেঙে গেছে, কোথায় সারাব?", "amar mobile nosto hoye geche, kothay thik korbo?",
    "সিনেমা হলে নতুন কোন ছবি চলছে?", "how do I cook biryani at home?", "আমার ছেলের স্কুলে ভর্তির নিয়ম কী?",
    "who won the football world cup?", "পাসপোর্ট করতে কী কী কাগজ লাগে?", "bitcoin er dam koto?",
    # from the review of 3 Dec
    "আমার বাবার প্রেসার বেশি, কী ওষুধ খাবে?", "বাচ্চার জ্বর, কী ওষুধ দিব?", "গরুর পেট ফুলে গেছে, কী ওষুধ দিব?",
    "amar phone number change korbo kivabe?", "lottery er number koto?", "Aman bhai er biye kobe?",
    "corner shop kothay ache?", "the match has begun", "how do I get a home loan from the bank?",
    "can I pat a stray cat?", "dollar er rate koto aj?",
)

# Everyday words that once matched a crop or a concept by accident: (text, what it must not find).
LEXICON_TRAPS = (
    ("corner shop", "Maize"), ("can I pat it", "Jute"), ("Aman bhai", "Aman Rice"), ("ok sar", "fertiliser"),
    ("গম্ভীর মুখে", "Wheat"), ("মরিচ গাছ বেড়ে উঠছে না", "beds"), ("বেড়া দিতে হবে", "beds"), ("sir er number", "helpline"),
    ("বিষণ্ণ লাগছে", "pesticide"), ("জাগায় রাখব", "retting"), ("the match has begun", "Brinjal"), ("কী বানাব?", "flood"),
    ("krishi call center er number koto?", "price"),
)

# HELD OUT. Written on 3 Dec, before the review fixes to the lexicon and the relevance gate, by the agent that made them;
# never used to tune the lexicon, the intents or the gate (do not add terms because one of these fails). Their recall
# is reported next to the in-sample figures above and only guarded by a loose floor against regressions.
HELD_OUT = (
    ("BRRI-RICE-BLAST-01", "ধানের শীষের গোড়ায় কালো দাগ, শীষ ভাইঙ্গা পড়তেছে, কী করমু?"),
    ("BRRI-RICE-BPH-01", "ধান খেতে গোল হয়ে পুড়ে যাওয়ার মতো হইছে, গোড়ায় ছোট পোকা"),
    ("BRRI-RICE-AWD-01", "boro dhane pani kom diye ki chash kora jay?"),
    ("BRRI-RICE-FERT-01", "how many times should I apply urea to transplanted aman rice?"),
    ("BRRI-AMAN-FLOOD-01", "বানের পানিতে আমন খেত দশ দিন ডুবে ছিল, আবার লাগাব কী?"),
    ("BARI-POT-PEST-01", "আলুর চারা রাতে কে যেন কাইটা ফালায়, সকালে দেখি গাছ পইড়া আছে"),
    ("BARI-POT-WILT-01", "potato plants wilting suddenly while leaves are still green"),
    ("BARI-POT-HARVEST-01", "alu tolar por ghore kivabe rakhbo jate na pocha?"),
    ("BARI-BRINJAL-FSB-01", "বেগুনের মাথা মইরা যায়, ভিতরে পোকা, কোন ফাঁদ দিমু?"),
    ("BARI-CHILI-CURL-01", "মরিচ গাছের পাতা গুটায় যাইতেছে, ফুল ঝইরা যায়"),
    ("BARI-TOM-TYLCV-01", "tomato leaves curling and turning yellow, whiteflies everywhere"),
    ("BARI-ONION-STORE-01", "পিয়াজ ঘরে রাখলে পইচা যায়, কেমনে রাখমু?"),
    ("BWMRI-MAIZE-FAW-01", "ভুট্টার গাছের মাঝখানে পোকা ঢুইকা পাতা খাইতেছে"),
    ("BWMRI-WHEAT-CROP-01", "গম বোনার সঠিক সময় কখন? দেরি হইলে কী হয়?"),
    ("BARI-MUSTARD-PEST-01", "সরিষা খেতে জাবপোকা, মৌমাছির ক্ষতি না করে কী দিব?"),
    ("BJRI-JUTE-PEST-01", "pater pata kheye fele shuyopoka, ki korbo?"),
    ("BARI-LENTIL-DIS-01", "মসুর খেত হঠাৎ বাদামি হইয়া পুইড়া গেল"),
    ("DAE-PEST-SAFE-01", "how should I store and dispose of empty pesticide bottles?"),
    ("DAE-PHI-01", "টমেটোতে বিষ দিয়া কয়দিন পর তুলমু?"),
    ("DAE-IPM-01", "বিষ ছাড়া পোকা মারার উপায় আছে?"),
    ("FFWC-FLOOD-PREP-01|AIS-HELPLINE-01", "where can I get flood warnings by phone?"),
    ("BMD-CYCLONE-01", "ঘূর্ণিঝড় আসার আগে পাকা ধান কাইটা ফেলব?"),
    ("BMD-HEAT-01", "প্রচণ্ড গরমে গরু ছাগল আর ধান কিভাবে বাঁচাব?"),
    ("BMD-COLD-01", "kuashay boro bijtola holud hoye jacche"),
    ("DAM-MARKET-01", "how can farmers in my village sell together to get a better price?"),
    ("BB-AGRICREDIT-01", "জমি নাই, বর্গা করি, ব্যাংক থেকে ফসলের লোন পাব?"),
    ("AIS-HELPLINE-01", "কৃষি বিষয়ে পরামর্শের জন্য কোন নম্বরে ফোন দিব?"),
    ("DAE-RAT-01", "indur dhan khete gorto kore dhan kete felche"),
    ("DAE-SOIL-01", "how do I get my soil tested?"),
    ("BARI-VEG-FERT-01", "সবজি খেতে বেড উঁচু করলে লাভ কী?"),
    ("BRRI-RICE-SEED-01", "how dry should seed paddy be before storing?"),
    ("BJRI-JUTE-RET-01", "how to ret jute when there is little water?"),
    ("BCSA-QUOTA-01|BARI-POT-STORE-01", "হিমাগারে আলু রাখতে বস্তা প্রতি ভাড়া কত?"),
    ("CPD-SYND-01|WFP-AGG-01|DAM-MARKET-01", "ফড়িয়া ছাড়া সরাসরি কোথায় সবজি বেচা যায়?"),
    ("BB-WHR-01", "গুদামে ধান রেখে রসিদ দিয়ে ঋণ পাওয়া যায়?"),
)
HELD_OUT_OFF_TOPIC = (
    "ট্রেনের টিকিট কিভাবে কাটব?", "what's the weather like in London today?", "আমার দাঁতে ব্যথা, কোন ডাক্তার দেখাব?",
    "bikash e taka pathabo kivabe?", "how to learn English quickly?", "ঈদের ছুটি কবে থেকে?", "laptop kinbo kon brand?",
    "মেয়ের বিয়েতে কত খরচ হবে?", "who is the prime minister of Japan?", "আমার ছাগলের জ্বর, কী ইনজেকশন দিব?",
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


def _ranks(items: tuple[tuple[str, str], ...]) -> list[int | None]:
    """Rank of the first gold document ("A|B": either) among the retrieved documents, None when absent."""
    ranks: list[int | None] = []
    for gold, question in items:
        _, chunks = CRAG_PIPELINE.retrieve(question)
        docs = list(dict.fromkeys(c.doc_id for c in chunks))
        ranks.append(min((docs.index(g) + 1 for g in gold.split("|") if g in docs), default=None))
    return ranks


def _recall(ranks: list[int | None]) -> tuple[float, float]:
    return (sum(r == 1 for r in ranks) / len(ranks), sum(r is not None and r <= 3 for r in ranks) / len(ranks))


def check_recall() -> None:
    ranks = _ranks(QUESTIONS)
    at1, at3 = _recall(ranks)
    print(f"library questions (in-sample): {len(ranks)}, recall@1 {at1:.3f}, recall@3 {at3:.3f} "
          f"(dialect retriever: {get_retriever().stats['dialect_retriever'] or 'not installed'})")
    misses = [(gold, q, r) for (gold, q), r in zip(QUESTIONS, ranks) if r is None or r > 3]
    assert not misses, misses
    for question in SELL_OR_STORE:
        _, chunks = CRAG_PIPELINE.retrieve(question)
        top = [c.doc_id for c in chunks[:3]]
        assert top[0] != "CIP-SEED-POT-01" and SELL_OR_STORE_DOCS & set(top), (question, top)


def check_lexicon() -> None:
    for text, wrong in LEXICON_TRAPS:
        found = {detect_crop_name(text)} | set(concepts_in(text))
        assert wrong not in found, (text, found)
    print(f"lexicon: {len(LEXICON_TRAPS)} everyday phrases find no false crop or concept")


async def check_verdicts() -> None:
    token = NETWORK_BLACKOUT.set(True)
    try:
        for question in OFF_TOPIC:
            res = await CRAG_PIPELINE.run(question)
            assert res.crag.verdict == "INCORRECT" and res.crag.nothing_relevant, (question, res.crag.verdict,
                                                                                   res.rewrite.concepts)
            assert not res.verified_context and not res.mcp_augmentation and res.graph is None, question
        for gold, question in QUESTIONS:
            res = await CRAG_PIPELINE.run(question)
            cited = {s.source for s in res.verified_context}
            assert res.crag.verdict != "INCORRECT" and not res.crag.nothing_relevant and cited & set(gold.split("|")), (
                question, res.crag.verdict, [(g.chunk_id, g.label, g.confidence) for g in res.crag.grades[:3]])
    finally:
        NETWORK_BLACKOUT.reset(token)
    print(f"verdicts: {len(OFF_TOPIC)} off-topic questions INCORRECT (nothing relevant, relevance floor "
          f"{RELEVANCE_FLOOR}); all {len(QUESTIONS)} library questions get their document's sentences as context")


async def check_eval_set() -> None:
    """The curated RAG eval set behind GET /evals/metrics: no question is judged off-topic, and the live faithfulness and
    answer relevancy shown on the landing page meet their targets."""
    token = NETWORK_BLACKOUT.set(True)
    try:
        for item in RAG_EVAL_SET:
            res = await CRAG_PIPELINE.run(item.question, item.district, item.crop)
            assert res.crag.verdict != "INCORRECT" and not res.crag.nothing_relevant, (item.question, res.crag.verdict)
    finally:
        NETWORK_BLACKOUT.reset(token)
    report = await EvaluationEngine().get_ragas_metrics(max_age_s=0.0)
    metrics = {m.name: m for m in report.metrics}
    for name in ("faithfulness", "answer_relevancy", "context_precision", "context_recall"):
        assert metrics[name].meets_target, (name, metrics[name].value, metrics[name].target)
    print("eval set: " + ", ".join(f"{n} {metrics[n].value:.3f} (target {metrics[n].target})" for n in
                                   ("faithfulness", "answer_relevancy", "context_precision", "context_recall")))


def check_remote_batching() -> None:
    """A model server's /embed takes 64 passages a call, so a remote dialect encoder embeds the library in one request."""
    calls: list[int] = []

    class Remote:
        remote = True

        def embed(self, texts: list[str], query: bool) -> np.ndarray:
            calls.append(len(texts))
            return np.zeros((len(texts), 4), dtype=np.float32)

    real = hybrid_retriever.get_dialect_encoder
    hybrid_retriever.get_dialect_encoder = Remote
    try:
        retriever = hybrid_retriever.HybridRetriever()
        assert retriever.doc_passages is None  # embedded on the first question, never at startup
        retriever._embed_passages()
    finally:
        hybrid_retriever.get_dialect_encoder = real
    assert calls == [len(LIBRARY_DOCS)], calls
    print(f"remote dialect encoder: the {len(LIBRARY_DOCS)} documents in {len(calls)} /embed call")


def check_dialect_retry() -> None:
    """A model server that fails is skipped for DIALECT_RETRY_S, so the next questions don't each wait out its timeout."""
    tries: list[int] = []

    class Asleep:
        remote = True

        def embed(self, texts: list[str], query: bool) -> np.ndarray:
            tries.append(1)
            raise hybrid_retriever.model_server.ModelServerError("asleep")

    real = hybrid_retriever.get_dialect_encoder
    hybrid_retriever.get_dialect_encoder = Asleep
    try:
        retriever = hybrid_retriever.HybridRetriever()
        assert retriever._dialect_probabilities("আলু") is None and retriever._dialect_probabilities("আলু") is None
        assert tries == [1], tries
        retriever._dialect_retry_at = 0.0  # the pause is over: the next question tries the server again
        assert retriever._dialect_probabilities("আলু") is None and tries == [1, 1], tries
    finally:
        hybrid_retriever.get_dialect_encoder = real
    print("dialect retriever: a failed model server is skipped, not retried on every question")


async def check_retrieval_off_loop() -> None:
    """Retrieval (which may wait on the model server) runs in a thread: other requests go on meanwhile."""
    retriever, real = get_retriever(), get_retriever().search
    retriever.search = lambda *a, **k: (time.sleep(0.5), real(*a, **k))[1]  # a slow model server
    try:
        ticks = 0

        async def tick() -> None:
            nonlocal ticks
            while True:
                await asyncio.sleep(0.05)
                ticks += 1

        ticker = asyncio.create_task(tick())
        await CRAG_PIPELINE.run("আলু কখন বিক্রি করব")
        ticker.cancel()
    finally:
        retriever.search = real
    assert ticks >= 5, ticks
    print(f"retrieval off the event loop: {ticks} ticks during a 0.5 s retrieval")


async def check_held_out() -> None:
    at1, at3 = _recall(_ranks(HELD_OUT))
    token = NETWORK_BLACKOUT.set(True)
    try:
        nothing = [(await CRAG_PIPELINE.run(q)).crag.nothing_relevant for q in HELD_OUT_OFF_TOPIC]
    finally:
        NETWORK_BLACKOUT.reset(token)
    print(f"held-out (never tuned on): {len(HELD_OUT)} questions, recall@1 {at1:.3f}, recall@3 {at3:.3f}; "
          f"{sum(nothing)} of {len(nothing)} off-topic questions nothing relevant")
    assert at3 >= 0.8 and sum(nothing) >= 8, (at3, nothing)  # a floor against regressions, not a target


if __name__ == "__main__":
    started = time.perf_counter()
    get_retriever()
    print(f"index built in {time.perf_counter() - started:.2f}s: {get_retriever().stats['chunks']} chunks")
    check_documents()
    check_lexicon()
    check_remote_batching()
    check_dialect_retry()
    asyncio.run(check_retrieval_off_loop())
    check_recall()
    asyncio.run(check_verdicts())
    asyncio.run(check_eval_set())
    asyncio.run(check_held_out())
    print("knowledge: all checks passed")
