# Knowledge library

The retriever, the CRAG pipeline and the agents ground their answers in 64 short documents in
`backend/rag/knowledge_seed.py` (`LIBRARY_DOCS`).

**These are summaries written for this project, not copies of the named bodies' publications.** Each one
restates, in a few sentences, guidance that the body in its `source` field gives to farmers. None of them has
been checked or endorsed by that body. Doses, varieties, dates and numbers can be out of date or wrong for a
given field. Before acting on any of them in the field, confirm with the upazila agriculture office (Sub-Assistant
Agriculture Officer) or the Krishi Call Centre on 16123.

## What is in it

| Set | Count | `year` | `doc_type` | Notes |
| --- | --- | --- | --- | --- |
| Original seed (`KNOWLEDGE_DOCS`) | 18 | dated | per document (e.g. "crop protection advisory") | Written earlier for the project's demo crops and districts. Some carry project or partner figures ("as cited in the KrishiNexus brief"). The fine-tuning data is built from their text, so it is kept byte for byte; only the Bangla fields were added. |
| Field guides (`FIELD_GUIDES`) | 46 | 0 (undated) | `KrishiNexus summary of field guidance` | Practice-level guidance on diseases, pests, irrigation, fertiliser, harvest, weather, markets, credit and safety. No invented titles, years or statistics; a dose is given only where it is the body's standard advice. |

Every document has an English `title` and `text`, a Bangla `title_bn` and a one-to-three-sentence spoken-Bangla
`summary_bn`, a named `source` body, and its crops and districts. `crops` holds a `Crop` enum value, or a plain
name (Tomato, Onion, Maize, Wheat, Mustard, Jute, Lentil, Aman Rice) for a crop the enum does not have.
Field guides apply nationally.

## How retrieval uses it

- **Index.** BM25 and the hashing embedder read the contextual header, the English text, and the Bangla title and
  summary, so a question in Bangla, dialect or Banglish finds a document by either language. The lexicon in
  `rag/lexicon.py` maps spoken and dialect forms (e.g. "ঢলে পড়ছে", "dhole porche", "কারেন্ট পোকা") to the
  English concepts in the text.
- **Dialect retriever.** When `models/retrieval` is installed, every document is embedded as its contextual header and
  English text, the form the 18 documents it was trained on had. (Embedding the field guides Bangla first made them
  outscore those 18 on Bangla questions: the seed-potato guide topped "store or sell my potatoes?".) On the hosted
  node the model server's copy embeds the whole library in one `/embed` call.
- **Nothing relevant.** `CragReport.nothing_relevant` is true, the verdict is `INCORRECT`, and no context, graph or
  live data is added when the library has nothing on the question (`crag_pipeline.is_nothing_relevant`):
  - a question that names a crop is always about the library;
  - otherwise it needs a farming anchor: a lexicon term (Bangla, dialect, Banglish or English) or an English farm word
    (`lexicon.FARM_WORDS`). Weak words (`lexicon.WEAK_TERMS`: ওষুধ, বিষ, দাম, dam, bank, ঋণ, symptoms such as মাথা
    ঘুরছে) help retrieval but never make a question relevant on their own;
  - a person's or an animal's illness (`lexicon.HEALTH_TERMS`: জ্বর, প্রেসার, ডাক্তার, পেট ফুলে...) with no crop is
    not about the library, unless the question names a pesticide or spraying (poisoning is covered);
  - and some passage must hold at least `RELEVANCE_FLOOR` (0.2) of the question's IDF-weighted words and concepts,
    with words the index lacks weighted 2.0 (a word in one chunk weighs about 3.8).
- **Fine-tuning.** `edge_node/ollama_local.build_sft_dataset` reads only `KNOWLEDGE_DOCS`, never the retriever, so
  the SFT datasets v4 to v7 are byte-identical to before the library grew.

## Measured (3 Dec 2026, `backend/tests/check_knowledge.py` and the eval suites)

The library questions are **in-sample**: they were written alongside the lexicon, which holds phrases from some of
them (and the 3 Dec review's questions, now added, were fixed one by one), so their recall is an upper bound. The
held-out questions were written by the agent that made the review fixes, before making them, and are never used to
tune the lexicon or the relevance gate; read those figures as the closer estimate. Neither set was written by farmers.

| | dialect retriever installed | not installed |
| --- | --- | --- |
| Library questions, in-sample (127, Bangla, dialect, Banglish, English): recall@1 / recall@3 | 0.835 / 1.000 | 0.835 / 1.000 |
| Held-out questions (35): recall@1 / recall@3 | 0.686 / 0.886 | 0.629 / 0.857 |
| Off-topic questions with "nothing relevant": in-sample / held-out | 22 of 22 / 10 of 10 | 22 of 22 / 10 of 10 |
| Blind holdout (66 frozen probes, gold in the original 18): top-1 / top-3 | 0.818 / 0.909 (0.833 / 0.970 with 18 documents) | 0.621 / 0.879 (0.500 / 0.848) |
| RAGAS faithfulness / answer relevancy (19 questions, landing page) | 1.000 / 1.000 | 1.000 / 1.000 |
| RAGAS context precision / recall | 0.974 / 1.000 | 0.991 / 1.000 |
| Index build (64 documents, 67 chunks) | about 4 s, about +0.55 GB RSS (onnxruntime, local model) | about 0.3 s, +3 MB RSS |

With 46 more documents competing, a few holdout probes about the original 18 now rank a field guide first, and the
new Sylheti flood words (বান, বান্দ) pull one negation probe ("no fear of flood this year, but...") to the flood
document.

## Documents

Scope is crops; districts ("national" when the document applies across Bangladesh).

### Original seed (18)

| id | Title (year) | Bangla title | Source body | Scope |
| --- | --- | --- | --- | --- |
| `BARI-POT-STORE-01` | Potato curing and cold-storage protocol (2023) | আলু কিউরিং ও হিমাগারে সংরক্ষণের নিয়ম | BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; Munshiganj, Bogura, Rangpur, Thakurgaon |
| `BARI-POT-STORE-02` | Cold chamber ventilation, CO2 and stacking practice (2022) | হিমাগারের চেম্বারে বাতাস চলাচল, কার্বন ডাই-অক্সাইড ও বস্তা সাজানো | BARI Post-Harvest Technology Division | Cardinal Potato, Diamant Potato; Munshiganj, Bogura, Rangpur, Thakurgaon |
| `DAE-BLIGHT-01` | Late blight (nabi dhosha) forecasting and spray protocol (2024) | আলুর নাবি ধসা রোগের পূর্বাভাস ও স্প্রের নিয়ম | Department of Agricultural Extension (DAE) Plant Protection Wing | Cardinal Potato, Diamant Potato; Munshiganj, Bogura, Rangpur, Thakurgaon |
| `BAU-MAP-01` | Modified atmosphere packaging for fresh vegetables (2022) | তাজা সবজির জন্য ছিদ্রযুক্ত পলিথিনে মোড়ক (ম্যাপ প্যাকেজিং) | Bangladesh Agricultural University (BAU) Department of Horticulture | Green Chili, Brinjal; Bogura, Jessore, Dhaka Karwan Bazar |
| `BAU-PHL-02` | Post-harvest loss along fruit and vegetable value chains (2021) | ফল ও সবজির হাতবদলে ফসল তোলার পরের ক্ষতি | Bangladesh Agricultural University (BAU) Post-Harvest Loss Study | all crops; national |
| `BARI-CHILI-01` | Green chili harvest, grading and cool-chain handling (2023) | কাঁচা মরিচ তোলা, বাছাই ও ঠান্ডায় রাখা | BARI Spices Research Centre | Green Chili; Bogura, Jessore, Kurigram |
| `BARI-BRINJAL-01` | Brinjal post-harvest handling and Phomopsis control (2022) | বেগুন সংরক্ষণ ও ফোমোপসিস ফল পচা রোগ দমন | BARI Olericulture Division | Brinjal; Jessore, Bogura, Rangpur |
| `BRRI-BORO-01` | Boro harvest timing and paddy drying in the haor (2023) | হাওরে বোরো ধান কাটার সময় ও ধান শুকানো | Bangladesh Rice Research Institute (BRRI) | Boro Rice; Sunamganj, Kishoreganj, Netrokona |
| `FFWC-HAOR-01` | Haor flash floods, embankment breaches and early warning (2022) | হাওরে আকস্মিক বন্যা, বাঁধ ভাঙা ও আগাম সতর্কতা | Flood Forecasting and Warning Centre (BWDB) and DAE Sunamganj | Boro Rice; Sunamganj, Kishoreganj, Netrokona |
| `CPD-SYND-01` | Intermediary syndicates and price spreads in perishable markets (2026) | পচনশীল পণ্যের বাজারে মধ্যস্বত্বভোগী সিন্ডিকেট ও দামের ফারাক | Centre for Policy Dialogue (CPD), July 2026 study as cited in the KrishiNexus brief | Green Chili, Brinjal, Cardinal Potato, Diamant Potato; Munshiganj, Bogura, Rangpur, Thakurgaon, Dhaka Karwan Bazar, Jessore |
| `WFP-AGG-01` | WFP farmer aggregation centres and fresh food procurement (2023) | ডব্লিউএফপির কৃষক সংগ্রহ কেন্দ্র ও তাজা খাবার কেনা | World Food Programme Bangladesh | Green Chili, Brinjal, Cardinal Potato, Diamant Potato; Cox's Bazar, Kurigram |
| `BCSA-QUOTA-01` | Cold-storage capacity, quota capture and tariffs (2025) | হিমাগারের জায়গা, কোটা দখল ও ভাড়া | Bangladesh Cold Storage Association (BCSA) / Department of Agricultural Marketing | Cardinal Potato, Diamant Potato; Munshiganj, Bogura, Rangpur, Thakurgaon |
| `DAM-POT-PRICE-01` | Potato production cost and seasonal price behaviour (2025) | আলুর উৎপাদন খরচ ও মৌসুমি দামের ওঠানামা | Department of Agricultural Marketing (DAM) | Cardinal Potato, Diamant Potato; Munshiganj, Bogura, Rangpur, Thakurgaon |
| `BB-WHR-01` | Warehouse-receipt financing for stored crops (2024) | গুদামে রাখা ফসলের রসিদের বিপরীতে ঋণ | Bangladesh Bank Agricultural Credit Department | Cardinal Potato, Diamant Potato, Boro Rice; national |
| `AGRI-FIN-01` | Collateral-free agri-credit and digital sourcing partners (2026) | জামানত ছাড়া কৃষি ঋণ ও ডিজিটাল ক্রয় অংশীদার | United Commercial Bank (UCB) and iFarmer partner terms as cited in the KrishiNexus brief | all crops; national |
| `DAE-SAFE-01` | Banned chemicals, adulterants and pre-harvest intervals (2024) | নিষিদ্ধ রাসায়নিক, ভেজাল ও স্প্রের পর অপেক্ষার সময় | DAE Plant Protection Wing / Bangladesh Food Safety Authority | all crops; national |
| `DAM-TRANS-01` | Truck freight corridors to Dhaka terminal markets (2025) | ঢাকার পাইকারি বাজারে ট্রাকে মাল পাঠানোর পথ ও খরচ | Department of Agricultural Marketing / Roads and Highways Department | all crops; Bogura, Rangpur, Munshiganj, Thakurgaon, Jessore, Dhaka Karwan Bazar |
| `BARI-POT-VAR-01` | Cardinal and Diamant potato varieties for storage and export (2022) | সংরক্ষণ ও রপ্তানির জন্য কার্ডিনাল ও ডায়মন্ড আলু | BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; Rangpur, Thakurgaon, Bogura, Munshiganj |

### Field guides (46)

| id | Title | Bangla title | Source body | Scope |
| --- | --- | --- | --- | --- |
| `BRRI-RICE-BLAST-01` | Rice blast: recognising leaf and neck blast and protecting the crop | ধানের ব্লাস্ট রোগ: পাতা ব্লাস্ট ও শীষ ব্লাস্ট চেনা ও দমন | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BRRI-RICE-BLB-01` | Bacterial leaf blight of rice | ধানের পাতা পোড়া (ব্যাকটেরিয়াজনিত ব্লাইট) রোগ | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BRRI-RICE-SHB-01` | Sheath blight of rice | ধানের খোল পোড়া রোগ | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BRRI-RICE-BPH-01` | Brown planthopper (current poka) in rice | ধানের বাদামি গাছফড়িং (কারেন্ট পোকা) দমন | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BRRI-RICE-SB-01` | Rice stem borer: dead heart and white head | ধানের মাজরা পোকা দমন | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BRRI-RICE-AWD-01` | Alternate wetting and drying (AWD) irrigation for Boro rice | ধানে পর্যায়ক্রমে ভেজানো ও শুকানো (এডব্লিউডি) সেচ পদ্ধতি | Bangladesh Rice Research Institute (BRRI) and International Rice Research Institute (IRRI) | Boro Rice; national |
| `BRRI-RICE-FERT-01` | Balanced fertiliser for transplanted rice | ধানে সুষম সার: ইউরিয়া কিস্তি, গুটি ইউরিয়া ও খৈরা রোগ | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BRRI-AMAN-FLOOD-01` | Aman rice in floods: submergence-tolerant varieties and floating seedbeds | বন্যায় আমন ধান: জলমগ্নতা সহনশীল জাত ও ভাসমান বীজতলা | Bangladesh Rice Research Institute (BRRI) and Department of Agricultural Extension (DAE) | Aman Rice; national |
| `BRRI-RICE-SEED-01` | Drying, storing and testing seed rice | ধানের বীজ শুকানো, সংরক্ষণ ও গজানোর পরীক্ষা | Bangladesh Rice Research Institute (BRRI) | Boro Rice, Aman Rice; national |
| `BARI-POT-FERT-01` | Potato fertiliser, earthing up and irrigation | আলুতে সার, মাটি তোলা ও সেচ | BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; national |
| `BARI-POT-PEST-01` | Cutworms and aphids in potato | আলুর কাটুই পোকা ও জাব পোকা দমন | BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; national |
| `BARI-POT-WILT-01` | Bacterial wilt and common scab of potato | আলুর ঢলে পড়া রোগ ও দাদ রোগ | BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; national |
| `BARI-POT-HARVEST-01` | Lifting, sorting and home storage of potatoes | আলু তোলা, বাছাই ও ঘরে সংরক্ষণ | BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; national |
| `CIP-SEED-POT-01` | Healthy seed potato: roguing and diffused-light storage | ভালো বীজ আলু: রোগাক্রান্ত গাছ তুলে ফেলা ও বিক্ষিপ্ত আলোয় সংরক্ষণ | International Potato Center (CIP) and BARI Tuber Crops Research Centre | Cardinal Potato, Diamant Potato; national |
| `BARI-BRINJAL-FSB-01` | Brinjal fruit and shoot borer | বেগুনের ডগা ও ফল ছিদ্রকারী পোকা দমন | Bangladesh Agricultural Research Institute (BARI) | Brinjal; national |
| `BARI-BRINJAL-WILT-01` | Brinjal wilt, grafted seedlings and little leaf | বেগুনের ঢলে পড়া রোগ, কলম চারা ও ক্ষুদে পাতা রোগ | Bangladesh Agricultural Research Institute (BARI) | Brinjal; national |
| `BARI-CHILI-CURL-01` | Chilli leaf curl: virus, thrips or mites | মরিচের পাতা কোঁকড়ানো রোগ | Bangladesh Agricultural Research Institute (BARI) | Green Chili; national |
| `BARI-CHILI-SEED-01` | Chilli nursery and damping-off | মরিচের বীজতলা ও চারার গোড়া পচা রোগ | Bangladesh Agricultural Research Institute (BARI) | Green Chili; national |
| `BARI-TOM-TYLCV-01` | Tomato yellow leaf curl virus | টমেটোর পাতা কোঁকড়ানো হলুদ ভাইরাস | Bangladesh Agricultural Research Institute (BARI) | Tomato; national |
| `BARI-TOM-WILT-01` | Tomato bacterial wilt, grafting and late blight | টমেটোর ঢলে পড়া ও নাবি ধসা (মড়ক) রোগ | Bangladesh Agricultural Research Institute (BARI) | Tomato; national |
| `BARI-TOM-HARVEST-01` | Picking, packing and ripening tomatoes | টমেটো তোলা, প্যাকিং ও পাকানো | Bangladesh Agricultural Research Institute (BARI) | Tomato; national |
| `BARI-ONION-PB-01` | Onion purple blotch and thrips | পেঁয়াজের পার্পল ব্লচ (বেগুনি দাগ) রোগ ও থ্রিপস পোকা | Bangladesh Agricultural Research Institute (BARI) | Onion; national |
| `BARI-ONION-STORE-01` | Harvesting, curing and storing onions | পেঁয়াজ তোলা, শুকানো ও মাচায় সংরক্ষণ | Bangladesh Agricultural Research Institute (BARI) | Onion; national |
| `BWMRI-MAIZE-FAW-01` | Fall armyworm in maize | ভুট্টার ফল আর্মিওয়ার্ম পোকা দমন | Bangladesh Wheat and Maize Research Institute (BWMRI) and FAO | Maize; national |
| `BWMRI-MAIZE-CROP-01` | Maize irrigation, maturity and safe drying | ভুট্টায় সেচ, পাকার লক্ষণ আর শুকিয়ে রাখা | Bangladesh Wheat and Maize Research Institute (BWMRI) | Maize; national |
| `BWMRI-WHEAT-BLAST-01` | Wheat blast | গমের ব্লাস্ট রোগ | Bangladesh Wheat and Maize Research Institute (BWMRI) | Wheat; national |
| `BWMRI-WHEAT-CROP-01` | Wheat sowing time, irrigation and harvest | গমের বোনার সময়, সেচ আর ফসল তোলা | Bangladesh Wheat and Maize Research Institute (BWMRI) | Wheat; national |
| `BARI-MUSTARD-PEST-01` | Mustard aphid and Alternaria blight | সরিষার জাব পোকা ও পাতা ঝলসানো (অল্টারনারিয়া) রোগ | Bangladesh Agricultural Research Institute (BARI) | Mustard; national |
| `BARI-MUSTARD-CROP-01` | Short-duration mustard between Aman and Boro | আমন আর বোরোর মাঝে স্বল্প মেয়াদি সরিষা চাষ | Bangladesh Agricultural Research Institute (BARI) | Mustard; national |
| `BJRI-JUTE-RET-01` | Jute retting, ribbon retting and fibre drying | পাট জাগ দেওয়া, রিবন রেটিং ও আঁশ শুকানো | Bangladesh Jute Research Institute (BJRI) | Jute; national |
| `BJRI-JUTE-PEST-01` | Jute hairy caterpillar, semilooper and stem rot | পাটের বিছা পোকা, ঘোড়া পোকা ও কাণ্ড পচা রোগ | Bangladesh Jute Research Institute (BJRI) | Jute; national |
| `BARI-LENTIL-DIS-01` | Lentil Stemphylium blight and foot rot | মসুরের স্টেমফাইলিয়াম ব্লাইট ও গোড়া পচা রোগ | BARI Pulses Research Centre | Lentil; national |
| `BINA-LENTIL-02` | Lentil biofertiliser, harvest and protection from pulse beetle | মসুরে জীবাণু সার, ফসল তোলা ও ডাল পোকা থেকে রক্ষা | Bangladesh Institute of Nuclear Agriculture (BINA) and BARI Pulses Research Centre | Lentil; national |
| `DAE-PEST-SAFE-01` | Buying, spraying and disposing of pesticides safely | বালাইনাশক নিরাপদে কেনা, স্প্রে করা ও বিষক্রিয়ায় করণীয় | Department of Agricultural Extension (DAE) and FAO | all crops; national |
| `DAE-PHI-01` | Pre-harvest intervals for vegetables picked every few days | স্প্রের পর ফসল তোলার অপেক্ষার সময় (পিএইচআই) | DAE Plant Protection Wing | Brinjal, Green Chili, Tomato; national |
| `DAE-IPM-01` | Integrated pest management (IPM) | সমন্বিত বালাই ব্যবস্থাপনা (আইপিএম) | Department of Agricultural Extension (DAE) and FAO | all crops; national |
| `FFWC-FLOOD-PREP-01` | Preparing crops, seed and livestock for a forecast flood | বন্যার পূর্বাভাস পেলে ফসল, বীজ ও গবাদিপশু রক্ষা | Flood Forecasting and Warning Centre (FFWC), BWDB, and Department of Agricultural Extension (DAE) | all crops; national |
| `BMD-CYCLONE-01` | Cyclone warnings, crop protection and salt-affected land | ঘূর্ণিঝড়ের সতর্কসংকেত পেলে ফসল রক্ষা ও লবণাক্ত জমি | Bangladesh Meteorological Department (BMD) and Department of Agricultural Extension (DAE) | all crops; national |
| `BMD-HEAT-01` | Protecting rice, vegetables and livestock in a heatwave | তাপপ্রবাহে ধান, সবজি আর গবাদিপশু রক্ষা | Bangladesh Meteorological Department (BMD), BRRI and Department of Agricultural Extension (DAE) | all crops; national |
| `BMD-COLD-01` | Protecting Boro seedbeds and crops in a cold wave and fog | শৈত্যপ্রবাহ ও কুয়াশায় বোরো বীজতলা আর ফসল রক্ষা | Bangladesh Meteorological Department (BMD), BRRI and Department of Agricultural Extension (DAE) | all crops; national |
| `DAM-MARKET-01` | Checking market prices, grading and selling as a group | বাজারদর জানা, গ্রেডিং ও দল বেঁধে বিক্রি | Department of Agricultural Marketing (DAM) | all crops; national |
| `BB-AGRICREDIT-01` | Agricultural credit basics: bank accounts, crop loans and avoiding dadon | কৃষি ঋণের মূল কথা: ১০ টাকার হিসাব ও দাদন এড়ানো | Bangladesh Bank Agricultural Credit Department | all crops; national |
| `AIS-HELPLINE-01` | Krishi Call Centre 16123 and other helplines | কৃষি কল সেন্টার ১৬১২৩ আর অন্য দরকারি নম্বর | Agriculture Information Service (AIS) | all crops; national |
| `DAE-RAT-01` | Rat control as a village campaign | ইঁদুর দমন: সবাই মিলে একসাথে | Department of Agricultural Extension (DAE) | all crops; national |
| `DAE-SOIL-01` | Soil testing, balanced fertiliser and organic matter | মাটি পরীক্ষা করে সুষম সার আর জৈব সার | Department of Agricultural Extension (DAE) and Soil Resource Development Institute (SRDI) | all crops; national |
| `BARI-VEG-FERT-01` | Raised beds, fertiliser and irrigation for brinjal, chilli and tomato | বেগুন, মরিচ ও টমেটোতে সার, সেচ আর উঁচু বেড | Bangladesh Agricultural Research Institute (BARI) | Brinjal, Green Chili, Tomato; national |

## Adding a document

Add a `_guide(...)` entry to `FIELD_GUIDES` (never edit `KNOWLEDGE_DOCS`: the fine-tuning data depends on it), with
both Bangla fields, then add at least two Bangla questions for it to `QUESTIONS` in
`backend/tests/check_knowledge.py` and run it. Add lexicon entries for any new spoken or dialect terms, but never
because a `HELD_OUT` question fails: that set only measures.
