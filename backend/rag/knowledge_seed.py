"""Knowledge library: agronomic, post-harvest, market, safety and policy passages.

Each ``KnowledgeDoc`` is a KrishiNexus summary, written for retrieval, of guidance published by a named public body
(BARI, BRRI, BWMRI, BJRI, BINA, DAE, AIS, DAM, FFWC, BMD, Bangladesh Bank, FAO, IRRI, CIP) or by BAU, BCSA, CPD, WFP and
the project's partners. They are summaries, not the bodies' own texts: confirm with the upazila agriculture office
before acting on them in the field (docs/knowledge-library.md lists every document). Each carries a Bangla title and a
one-to-three sentence Bangla summary a farmer can hear. Every chunk is indexed with an Anthropic-style *Contextual
Retrieval* header (provenance, crop and district applicability, topics) prepended to its text.

``KNOWLEDGE_DOCS`` are the original 18 passages: the fine-tuning data (edge_node/ollama_local.build_sft_dataset) and the
dialect retriever were built from exactly these, so their text, order and fields must never change. ``LIBRARY_DOCS``
adds the field guides below them and is what retrieval indexes.

``GRAPH_RULES`` are the pathology / storage rule nodes that the GraphRAG layer
attaches to crops and cold storages, each citing the passages that support it.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from schemas.mcp_models import Crop

ALL_POTATO = (Crop.CARDINAL_POTATO.value, Crop.DIAMANT_POTATO.value)
POTATO_DISTRICTS = ("Munshiganj", "Bogura", "Rangpur", "Thakurgaon")
HAOR_DISTRICTS = ("Sunamganj", "Kishoreganj", "Netrokona")


@dataclass(frozen=True, slots=True)
class KnowledgeDoc:
    doc_id: str
    title: str
    source: str
    doc_type: str
    year: int  # 0 for a field guide: an undated summary of current guidance, not a dated publication
    crops: tuple[str, ...]  # Crop values, or a plain name ("Tomato") for a crop the Crop enum does not have
    districts: tuple[str, ...]
    topics: tuple[str, ...]
    text: str
    title_bn: str = ""
    summary_bn: str = ""  # one to three sentences of spoken Bangla, for a farmer to hear

    def contextual_header(self) -> str:
        crops = ", ".join(self.crops) if self.crops else "all crops"
        districts = ", ".join(self.districts) if self.districts else "all of Bangladesh"
        # An undated field guide is the project's summary of the body's guidance, not a text the body wrote.
        by = f"by {self.source} ({self.year})" if self.year else f"from {self.source}"
        return (
            f"[Context: This passage is from '{self.title}', a {self.doc_type} {by}. "
            f"It applies to {crops} in {districts} and covers {', '.join(self.topics)}.]"
        )


@dataclass(frozen=True, slots=True)
class GraphRule:
    rule_id: str
    name: str
    kind: str  # "storage" | "pathology" | "harvest" | "safety" | "market"
    crops: tuple[str, ...]
    statement: str
    cites: tuple[str, ...] = field(default=())


KNOWLEDGE_DOCS: tuple[KnowledgeDoc, ...] = (
    KnowledgeDoc(
        "BARI-POT-STORE-01", "Potato curing and cold-storage protocol",
        "BARI Tuber Crops Research Centre", "post-harvest technical bulletin", 2023,
        ALL_POTATO, POTATO_DISTRICTS, ("curing", "cold storage temperature", "relative humidity", "rot prevention"),
        "Cure freshly harvested table potatoes for 10-14 days in shade at 15-20 C and 85-95% relative humidity so "
        "skin sets and cuts suberise before loading. Store cured tubers at 48-50 F (9-10 C) with 92-95% relative "
        "humidity; this band limits respiration, sprouting and weight loss while avoiding the low-temperature "
        "sweetening that occurs below 4 C. Pull chambers down by no more than 0.5 C per day after loading. "
        "Humidity above 95% causes condensation on tubers and soft rot; below 90% causes shrinkage. Under these "
        "conditions Cardinal and Diamant table potatoes keep 7-8 months with under 2% rot, whereas chambers that "
        "drift outside the band record 2-9% internal rot.",
        title_bn="আলু কিউরিং ও হিমাগারে সংরক্ষণের নিয়ম",
        summary_bn="তোলার পর আলু ১০ থেকে ১৪ দিন ছায়ায় রেখে খোসা শক্ত করুন, তারপর হিমাগারে ৯ থেকে ১০ ডিগ্রি সেলসিয়াস তাপমাত্রা "
                   "আর ৯২ থেকে ৯৫ ভাগ আর্দ্রতায় রাখুন। আর্দ্রতা ৯৫ ভাগের বেশি হলে আলু পচে, ৯০ ভাগের কম হলে আলু কুঁচকে যায়, "
                   "আর ৪ ডিগ্রির নিচে আলু মিষ্টি হয়ে যায়।",
    ),
    KnowledgeDoc(
        "BARI-POT-STORE-02", "Cold chamber ventilation, CO2 and stacking practice",
        "BARI Post-Harvest Technology Division", "operations guideline", 2022,
        ALL_POTATO, POTATO_DISTRICTS, ("ventilation", "CO2", "stacking", "power failure"),
        "Ventilate potato chambers for about 30 minutes every 6 hours to keep CO2 below 3,000 ppm; above "
        "5,000 ppm tubers develop black heart. Stack 50 kg jute or net bags on pallets with 15 cm gaps between "
        "rows and walls so cold air circulates. During load-shedding a diesel generator must restart the "
        "compressors within 2 hours: without refrigeration chamber temperature rises roughly 0.5 C per hour in "
        "summer and rot risk climbs sharply once tubers exceed 12 C for more than a day.",
        title_bn="হিমাগারের চেম্বারে বাতাস চলাচল, কার্বন ডাই-অক্সাইড ও বস্তা সাজানো",
        summary_bn="কার্বন ডাই-অক্সাইড কম রাখতে প্রতি ছয় ঘণ্টায় প্রায় আধা ঘণ্টা চেম্বারে বাতাস দিন, নইলে আলুর ভেতর কালো হয়ে যায়। "
                   "বস্তাগুলো প্যালেটের উপর সারি আর দেয়ালের মাঝে ফাঁক রেখে সাজান, আর লোডশেডিং হলে দুই ঘণ্টার মধ্যে জেনারেটর চালু করুন।",
    ),
    KnowledgeDoc(
        "DAE-BLIGHT-01", "Late blight (nabi dhosha) forecasting and spray protocol",
        "Department of Agricultural Extension (DAE) Plant Protection Wing", "crop protection advisory", 2024,
        ALL_POTATO, POTATO_DISTRICTS, ("late blight", "fungicide", "pre-harvest interval", "weather trigger"),
        "Late blight (Phytophthora infestans) spreads when night temperatures stay between 10 and 20 C with "
        "relative humidity above 90% for 11 hours or more, typically during foggy December-January spells. Begin "
        "protectant sprays of mancozeb 80WP at 2 g per litre of water at 7-day intervals once these conditions "
        "appear. After the first lesions, switch to a curative mix such as metalaxyl + mancozeb or cymoxanil + "
        "mancozeb at 2 g/L, alternating products. Observe the 7-day pre-harvest interval and stop irrigation "
        "during blight weather.",
        title_bn="আলুর নাবি ধসা রোগের পূর্বাভাস ও স্প্রের নিয়ম",
        summary_bn="রাতের তাপমাত্রা ১০ থেকে ২০ ডিগ্রি আর বাতাসে আর্দ্রতা খুব বেশি থাকলে, বিশেষ করে ডিসেম্বর-জানুয়ারির কুয়াশায়, আলুর নাবি "
                   "ধসা দ্রুত ছড়ায়, তখন ম্যানকোজেব প্রতি লিটার পানিতে ২ গ্রাম করে ৭ দিন পরপর স্প্রে করুন। দাগ দেখা দিলে "
                   "মেটালেক্সিল বা সাইমোক্সানিলযুক্ত মিশ্র ওষুধ পালা করে দিন, ধসার আবহাওয়ায় সেচ বন্ধ রাখুন, আর শেষ স্প্রের ৭ দিন "
                   "পর আলু তুলুন।",
    ),
    KnowledgeDoc(
        "BAU-MAP-01", "Modified atmosphere packaging for fresh vegetables",
        "Bangladesh Agricultural University (BAU) Department of Horticulture", "post-harvest research summary", 2022,
        (Crop.GREEN_CHILI.value, Crop.BRINJAL.value), ("Bogura", "Jessore", "Dhaka Karwan Bazar"),
        ("MAP packaging", "post-harvest loss", "farmer income"),
        "Modified atmosphere packaging (MAP) in perforated low-density polyethylene bags slows respiration and "
        "water loss in green chili, brinjal and leafy vegetables. In BAU trials, sorting and grading combined with "
        "MAP cut transit and market losses enough to raise seasonal farmer income by 32%, about US$947 per "
        "smallholder per season. Pre-cool produce "
        "before bagging and avoid sealed non-perforated bags, which trap condensation and cause rot.",
        title_bn="তাজা সবজির জন্য ছিদ্রযুক্ত পলিথিনে মোড়ক (ম্যাপ প্যাকেজিং)",
        summary_bn="ছিদ্রযুক্ত পলিথিন ব্যাগে প্যাক করলে কাঁচা মরিচ, বেগুন আর শাকসবজি দেরিতে নষ্ট হয়, আর বাছাই-গ্রেডিংসহ এভাবে প্যাক "
                   "করে বাকৃবির গবেষণায় কৃষকের মৌসুমি আয় ৩২ ভাগ বেড়েছে। ব্যাগে ভরার আগে সবজি ঠান্ডা করে নিন, আর ছিদ্র ছাড়া "
                   "বন্ধ ব্যাগ ব্যবহার করবেন না, এতে ভাপ জমে সবজি পচে যায়।",
    ),
    KnowledgeDoc(
        "BAU-PHL-02", "Post-harvest loss along fruit and vegetable value chains",
        "Bangladesh Agricultural University (BAU) Post-Harvest Loss Study", "value-chain loss assessment", 2021,
        (), (), ("post-harvest loss", "trader loss", "spoilage cost"),
        "Losses accumulate at every hand-off: 25-43.5% of fruit and vegetable output is lost between field and "
        "consumer. Jackfruit loses about 38%, banana 37%, pineapple 27% and mango 24%; in the banana chain traders "
        "alone lose 30.8% of the volume they handle to bruising, over-ripening and rough transport. Nationally, "
        "post-harvest spoilage of perishables is valued at about US$2.4 billion a year, concentrated where produce "
        "waits in the open sun at haats and arats without grading or cooling.",
        title_bn="ফল ও সবজির হাতবদলে ফসল তোলার পরের ক্ষতি",
        summary_bn="মাঠ থেকে ক্রেতার হাতে পৌঁছাতে ফল আর সবজির ২৫ থেকে সাড়ে ৪৩ ভাগ নষ্ট হয়, কাঁঠালে প্রায় ৩৮ ভাগ, কলায় ৩৭, "
                   "আনারসে ২৭ আর আমে ২৪ ভাগ। হাটে-আড়তে রোদে ফেলে রাখা, আর বাছাই ও ঠান্ডা না করাই এই ক্ষতির বড় কারণ।",
    ),
    KnowledgeDoc(
        "BARI-CHILI-01", "Green chili harvest, grading and cool-chain handling",
        "BARI Spices Research Centre", "post-harvest technical bulletin", 2023,
        (Crop.GREEN_CHILI.value,), ("Bogura", "Jessore", "Kurigram"), ("pre-cooling", "storage temperature", "anthracnose"),
        "Harvest green chili in the cool morning, grade out anthracnose-spotted and damaged fruit, and pre-cool "
        "within 4 hours. Store at 7-10 C and 90-95% relative humidity in perforated bags for a 2-3 week shelf "
        "life; at 30 C ambient chili wilts and rots within 2-3 days. Below 7 C chili suffers chilling injury "
        "(pitting and browning). Anthracnose (Colletotrichum capsici) thrives at 25-30 C in humid weather.",
        title_bn="কাঁচা মরিচ তোলা, বাছাই ও ঠান্ডায় রাখা",
        summary_bn="সকালে ঠান্ডার সময় কাঁচা মরিচ তুলে দাগি আর থেঁতলানো মরিচ বেছে ফেলুন, তোলার চার ঘণ্টার মধ্যে ঠান্ডা করুন। ৭ থেকে "
                   "১০ ডিগ্রিতে ছিদ্রযুক্ত ব্যাগে রাখলে দুই-তিন সপ্তাহ ভালো থাকে, ৭ ডিগ্রির নিচে ঠান্ডায় মরিচে দাগ পড়ে, আর "
                   "গরম ভেজা আবহাওয়ায় অ্যানথ্রাকনোজ রোগ বাড়ে।",
    ),
    KnowledgeDoc(
        "BARI-BRINJAL-01", "Brinjal post-harvest handling and Phomopsis control",
        "BARI Olericulture Division", "post-harvest technical bulletin", 2022,
        (Crop.BRINJAL.value,), ("Jessore", "Bogura", "Rangpur"), ("storage temperature", "chilling injury", "Phomopsis blight"),
        "Brinjal keeps 1-2 weeks at 10-12 C and 90-95% relative humidity; below 10 C it develops chilling injury "
        "with surface pitting and seed browning. Phomopsis blight and fruit rot (Phomopsis vexans) are favoured by "
        "warm humid weather at 26-30 C; remove infected fruit and use DAE-registered fungicides at label dose. "
        "For fruit and shoot borer, emamectin benzoate at label dose with a 3-day pre-harvest interval is preferred "
        "over broad-spectrum organophosphates.",
        title_bn="বেগুন সংরক্ষণ ও ফোমোপসিস ফল পচা রোগ দমন",
        summary_bn="বেগুন ১০ থেকে ১২ ডিগ্রিতে আর বেশি আর্দ্রতায় এক-দুই সপ্তাহ ভালো থাকে, ১০ ডিগ্রির নিচে রাখলে গায়ে দাগ পড়ে আর বীজ "
                   "কালো হয়। গরম ভেজা আবহাওয়ায় ফোমোপসিস ফল পচা হলে আক্রান্ত ফল সরিয়ে অনুমোদিত ছত্রাকনাশক দিন, আর ডগা ও ফল "
                   "ছিদ্রকারী পোকায় এমামেকটিন বেনজোয়েট লেবেলের মাত্রায় দিয়ে ৩ দিন পর ফল তুলুন।",
    ),
    KnowledgeDoc(
        "BRRI-BORO-01", "Boro harvest timing and paddy drying in the haor",
        "Bangladesh Rice Research Institute (BRRI)", "crop management guideline", 2023,
        (Crop.BORO_RICE.value,), HAOR_DISTRICTS, ("harvest timing", "80 percent maturity", "drying", "storage moisture"),
        "In haor areas harvest Boro as soon as 80% of grains are ripe (the 'ashi bhag paklei kata' rule) rather "
        "than waiting for full maturity, because pre-monsoon flash floods can arrive from late March. Combine "
        "harvesters cover about 0.4 ha per hour. Thresh within 24 hours, dry paddy to 12-14% moisture, and store "
        "in hermetic bags on raised platforms; damp paddy above 14% moisture heats and develops storage moulds.",
        title_bn="হাওরে বোরো ধান কাটার সময় ও ধান শুকানো",
        summary_bn="হাওরে আগাম ঢলের ভয়ে বোরো ধান পুরো পাকার অপেক্ষা না করে আশি ভাগ পাকলেই কেটে ফেলুন। কাটার ২৪ ঘণ্টার মধ্যে "
                   "মাড়াই করে ধান শুকিয়ে আর্দ্রতা ১২ থেকে ১৪ ভাগে নামান, তারপর বায়ুরোধী বস্তায় উঁচু মাচায় রাখুন, ভেজা ধান গরম "
                   "হয়ে ছত্রাক ধরে।",
    ),
    KnowledgeDoc(
        "FFWC-HAOR-01", "Haor flash floods, embankment breaches and early warning",
        "Flood Forecasting and Warning Centre (BWDB) and DAE Sunamganj", "disaster risk briefing", 2022,
        (Crop.BORO_RICE.value,), HAOR_DISTRICTS, ("flash flood", "embankment breach", "Sentinel-1 SAR", "early harvest"),
        "Pre-monsoon flash floods in the north-eastern haor are driven by extreme rainfall over the Meghalaya "
        "hills (Cherrapunji) and the Barak basin; more than about 180 mm in 72 hours upstream can overtop or breach "
        "submersible embankments within one to two days. In April 2017 flash floods destroyed about 65% of the Boro "
        "crop in Sunamganj, 44% in Kishoreganj and 21% in Netrokona. Sentinel-1 radar sees through monsoon cloud "
        "where optical Landsat imagery fails, and detects about twice the crop damage recorded by manual surveys: "
        "VV backscatter below about -18 dB indicates open water. Alerts 72 hours ahead allow emergency harvest of "
        "mature plots.",
        title_bn="হাওরে আকস্মিক বন্যা, বাঁধ ভাঙা ও আগাম সতর্কতা",
        summary_bn="মেঘালয়ের পাহাড়ে ৭২ ঘণ্টায় প্রায় ১৮০ মিলিমিটারের বেশি বৃষ্টি হলে এক-দুই দিনের মধ্যে হাওরের বাঁধ উপচে বা ভেঙে "
                   "যেতে পারে, ২০১৭ সালের এপ্রিলে সুনামগঞ্জে প্রায় ৬৫ ভাগ বোরো নষ্ট হয়েছিল। মেঘের ভেতর দিয়েও রাডার উপগ্রহ পানি "
                   "দেখতে পায়, আর ৭২ ঘণ্টা আগে সতর্কবার্তা পেলে পাকা ধান আগেই কেটে ফেলা যায়।",
    ),
    KnowledgeDoc(
        "CPD-SYND-01", "Intermediary syndicates and price spreads in perishable markets",
        "Centre for Policy Dialogue (CPD), July 2026 study as cited in the KrishiNexus brief", "policy research study", 2026,
        (Crop.GREEN_CHILI.value, Crop.BRINJAL.value) + ALL_POTATO, POTATO_DISTRICTS + ("Dhaka Karwan Bazar", "Jessore"),
        ("syndicate", "value chain", "markup", "Aratdar commission"),
        "Produce passes through five intermediary tiers: Faria, Bepari, Aratdar, Paiker and Retailer. Together they "
        "capture 50-55% of the consumer price, and producer-to-retail markups reach 116% for green chili and over "
        "100% for potato in lean months, which matters because food carries 59% of the consumer price index basket. Aratdars at terminal markets such as Karwan Bazar extract 62.35% of the "
        "Bepari's marketing cost through commission, khajna and arat charges while spending Tk 0 on grading, and "
        "they control auction information. "
        "Collective selling by farmer groups with pooled transport directly to arats or institutional buyers "
        "bypasses the Faria and Bepari tiers.",
        title_bn="পচনশীল পণ্যের বাজারে মধ্যস্বত্বভোগী সিন্ডিকেট ও দামের ফারাক",
        summary_bn="ফড়িয়া, বেপারী, আড়তদার, পাইকার আর খুচরা বিক্রেতা, এই পাঁচ হাত মিলে ক্রেতার দামের ৫০ থেকে ৫৫ ভাগ নিয়ে নেয়, "
                   "কাঁচা মরিচে কৃষক থেকে খুচরা পর্যন্ত দাম ১১৬ ভাগ বাড়ে। কৃষকেরা দল বেঁধে যৌথ ট্রাকে সরাসরি আড়ত বা প্রতিষ্ঠানে "
                   "বিক্রি করলে ফড়িয়া আর বেপারীকে বাদ দেওয়া যায়।",
    ),
    KnowledgeDoc(
        "WFP-AGG-01", "WFP farmer aggregation centres and fresh food procurement",
        "World Food Programme Bangladesh", "programme description", 2023,
        (Crop.GREEN_CHILI.value, Crop.BRINJAL.value) + ALL_POTATO, ("Cox's Bazar", "Kurigram"),
        ("aggregation centre", "fair price procurement", "grading", "institutional buyer"),
        "WFP links smallholders to 66 farmer aggregation centres, 62 in Cox's Bazar and 4 in Kurigram, that supply fresh "
        "food outlets for Rohingya refugee camps and social-safety-net programmes. Centres buy Grade A and B "
        "vegetables and potatoes at transparent contract prices close to local wholesale, weigh produce on "
        "certified scales and pay through mobile financial services, but each centre accepts limited volumes per "
        "delivery.",
        title_bn="ডব্লিউএফপির কৃষক সংগ্রহ কেন্দ্র ও তাজা খাবার কেনা",
        summary_bn="ডব্লিউএফপির ৬৬টি কৃষক সংগ্রহ কেন্দ্র আছে, কক্সবাজারে ৬২টি আর কুড়িগ্রামে ৪টি, এগুলো রোহিঙ্গা শিবির আর সামাজিক "
                   "সুরক্ষা কর্মসূচির জন্য সবজি ও আলু কেনে। এ আর বি গ্রেডের ফসল পাইকারি দামের কাছাকাছি চুক্তির দামে, সঠিক পাল্লায় "
                   "মেপে কেনে আর মোবাইলে টাকা দেয়, তবে প্রতিবার অল্প পরিমাণ নেয়।",
    ),
    KnowledgeDoc(
        "BCSA-QUOTA-01", "Cold-storage capacity, quota capture and tariffs",
        "Bangladesh Cold Storage Association (BCSA) / Department of Agricultural Marketing", "sector statistics brief", 2025,
        ALL_POTATO, POTATO_DISTRICTS, ("cold storage capacity", "quota", "tariff", "smallholder access"),
        "About 12-13 million tonnes of potatoes compete for 2.7-3.27 million tonnes of space in 300-393 cold "
        "storages, a shortfall that costs about US$430 million a year. Traders hold about 45% of storage quota and "
        "plant owners 32.32%, so 77.32% of capacity is captured by non-farmers and smallholders get only 22.68%. "
        "Munshiganj has about 540,760 t of capacity for 1,000,738 t of production. BCSA doubled the tariff (a 100% "
        "hike) from Tk 4-5.50 to Tk 8.00-9.50 per kg per season, and all-in storage costs reach Tk 19-20 per kg in "
        "Thakurgaon, which pushes farmers without storage into distress sales at harvest.",
        title_bn="হিমাগারের জায়গা, কোটা দখল ও ভাড়া",
        summary_bn="দেশে আলুর তুলনায় হিমাগারের জায়গা অনেক কম, ব্যবসায়ী আর মালিকেরা মিলে প্রায় ৭৭ ভাগ জায়গা নিয়ে নেন, ছোট কৃষকেরা "
                   "পান মাত্র ২৩ ভাগের মতো। বিসিএসএ ভাড়া দ্বিগুণ করে কেজিপ্রতি ৮ থেকে সাড়ে ৯ টাকা করেছে, আর ঠাকুরগাঁওয়ে সব মিলিয়ে "
                   "খরচ কেজিতে ১৯ থেকে ২০ টাকা পর্যন্ত পড়ে।",
    ),
    KnowledgeDoc(
        "DAM-POT-PRICE-01", "Potato production cost and seasonal price behaviour",
        "Department of Agricultural Marketing (DAM)", "market price analysis", 2025,
        ALL_POTATO, POTATO_DISTRICTS, ("production cost", "harvest distress price", "seasonal appreciation"),
        "Producing Cardinal or Diamant potatoes costs Tk 15-20 per kg. At peak harvest in February-March "
        "farm-gate prices fall to Tk 5-14 per kg, below cost, while potatoes released from cold storage in "
        "August-September retail at Tk 80-90 per kg in Dhaka. Farmers who can store and hold until the "
        "off-season capture most of this appreciation; those who cannot sell at a loss to Farias.",
        title_bn="আলুর উৎপাদন খরচ ও মৌসুমি দামের ওঠানামা",
        summary_bn="কার্ডিনাল বা ডায়মন্ড আলু উৎপাদনে কেজিতে ১৫ থেকে ২০ টাকা খরচ হয়, কিন্তু ফেব্রুয়ারি-মার্চে তোলার মৌসুমে মাঠে দাম "
                   "নেমে যায় কেজি ৫ থেকে ১৪ টাকায়। হিমাগারে রেখে আগস্ট-সেপ্টেম্বরে বের করলে ঢাকায় খুচরা দাম ৮০ থেকে ৯০ টাকা পর্যন্ত "
                   "ওঠে, তাই যাঁরা রাখতে পারেন তাঁরাই বেশি লাভ পান।",
    ),
    KnowledgeDoc(
        "BB-WHR-01", "Warehouse-receipt financing for stored crops",
        "Bangladesh Bank Agricultural Credit Department", "credit policy circular summary", 2024,
        ALL_POTATO + (Crop.BORO_RICE.value,), (), ("warehouse receipt", "working capital", "micro-credit"),
        "Crops deposited in licensed storage can be pledged against a warehouse receipt. Banks and MFIs lend up "
        "to about 70% of the stored crop's assessed value as working capital at the agricultural credit rate "
        "(about 9% a year), repaid when the crop is released and sold. This lets farmers avoid distress sales at "
        "harvest while meeting household and next-season input costs.",
        title_bn="গুদামে রাখা ফসলের রসিদের বিপরীতে ঋণ",
        summary_bn="লাইসেন্স করা গুদাম বা হিমাগারে ফসল রেখে পাওয়া রসিদ জমা দিয়ে ব্যাংক বা এনজিও থেকে ফসলের দামের প্রায় ৭০ ভাগ "
                   "পর্যন্ত ঋণ পাওয়া যায়, সুদ বছরে প্রায় ৯ ভাগ। ফসল বের করে বিক্রি করলে ঋণ শোধ হয়, তাই তোলার মৌসুমে কম দামে "
                   "বেচতে হয় না।",
    ),
    KnowledgeDoc(
        "AGRI-FIN-01", "Collateral-free agri-credit and digital sourcing partners",
        "United Commercial Bank (UCB) and iFarmer partner terms as cited in the KrishiNexus brief", "partner programme summary", 2026,
        (), (), ("collateral-free loan", "agri-credit interest rate", "digital sourcing", "credit scoring"),
        "UCB extends collateral-free agricultural loans to smallholders at 6% interest, so a farmer with no land "
        "title to mortgage can still finance seed, fertiliser and harvest labour. iFarmer, a Bangladeshi agri-tech "
        "platform, finances farmers and buys their produce for institutional buyers. Both underwrite on evidence: "
        "a signed grading certificate, a pooled B2B truck contract, a cold-storage warehouse receipt and the "
        "farmer's flood exposure.",
        title_bn="জামানত ছাড়া কৃষি ঋণ ও ডিজিটাল ক্রয় অংশীদার",
        summary_bn="ইউসিবি ব্যাংক ছোট কৃষকদের জামানত ছাড়া ৬ ভাগ সুদে কৃষি ঋণ দেয়, তাই জমির দলিল না থাকলেও বীজ, সার আর মজুরির "
                   "টাকা পাওয়া যায়। আইফারমার কৃষকদের অর্থায়ন করে ফসলও কিনে নেয়, আর দুই প্রতিষ্ঠানই গ্রেডিং সনদ, ট্রাক চুক্তি, "
                   "হিমাগারের রসিদ আর বন্যার ঝুঁকি দেখে ঋণ দেয়।",
    ),
    KnowledgeDoc(
        "DAE-SAFE-01", "Banned chemicals, adulterants and pre-harvest intervals",
        "DAE Plant Protection Wing / Bangladesh Food Safety Authority", "food safety regulation summary", 2024,
        (), (), ("banned chemicals", "formalin", "calcium carbide", "pre-harvest interval"),
        "Formalin is banned as a food preservative under the Formalin Control Act 2015, and calcium carbide is "
        "banned for ripening fruit. Lead chromate used to colour turmeric and lentils is a toxic adulterant. "
        "Persistent organic pollutants such as DDT, endosulfan and heptachlor are deregistered. Use only "
        "DAE-registered pesticides at label dose and respect each product's pre-harvest interval before harvest.",
        title_bn="নিষিদ্ধ রাসায়নিক, ভেজাল ও স্প্রের পর অপেক্ষার সময়",
        summary_bn="খাবার টাটকা রাখতে ফরমালিন আর ফল পাকাতে ক্যালসিয়াম কার্বাইড দেওয়া নিষিদ্ধ, আর হলুদ ও ডালে রং করতে লেড ক্রোমেট "
                   "দেওয়া বিষাক্ত ভেজাল। ডিডিটি, এন্ডোসালফানের মতো পুরনো বিষ বাতিল, শুধু ডিএইর অনুমোদিত বালাইনাশক লেবেলের মাত্রায় "
                   "দিন আর লেবেলে লেখা দিন পার হলে তবেই ফসল তুলুন।",
    ),
    KnowledgeDoc(
        "DAM-TRANS-01", "Truck freight corridors to Dhaka terminal markets",
        "Department of Agricultural Marketing / Roads and Highways Department", "logistics brief", 2025,
        (), ("Bogura", "Rangpur", "Munshiganj", "Thakurgaon", "Jessore", "Dhaka Karwan Bazar"),
        ("transport corridor", "truck freight", "bridge toll", "night transport"),
        "A 5-ton truck costs about Tk 65-70 per km including driver and fuel. Produce from Bogura, Rangpur and "
        "Thakurgaon reaches Dhaka over the Bangabandhu (Jamuna) Bridge (toll about Tk 1,800 for a medium truck); "
        "Jessore produce crosses the Padma Bridge (about Tk 2,800); Munshiganj is linked to Dhaka by the "
        "Dhaka-Mawa expressway. Perishables should move at night to avoid heat, and pooling smallholder lots to "
        "fill a truck cuts freight to Tk 2-4 per kg.",
        title_bn="ঢাকার পাইকারি বাজারে ট্রাকে মাল পাঠানোর পথ ও খরচ",
        summary_bn="পাঁচ টনের ট্রাকে চালক আর তেলসহ কিলোমিটারে ৬৫ থেকে ৭০ টাকা খরচ হয়, বগুড়া-রংপুর থেকে যমুনা সেতুতে টোল প্রায় "
                   "১,৮০০ টাকা আর যশোর থেকে পদ্মা সেতুতে প্রায় ২,৮০০ টাকা। কাঁচামাল রাতে পাঠান, আর কয়েকজন কৃষক মিলে ট্রাক ভরলে "
                   "ভাড়া কেজিতে ২ থেকে ৪ টাকায় নেমে আসে।",
    ),
    KnowledgeDoc(
        "BARI-POT-VAR-01", "Cardinal and Diamant potato varieties for storage and export",
        "BARI Tuber Crops Research Centre", "variety profile", 2022,
        ALL_POTATO, ("Rangpur", "Thakurgaon", "Bogura", "Munshiganj"), ("variety", "dormancy", "export grade"),
        "Cardinal is a red-skinned, high-yielding table variety widely grown in Munshiganj and the northern "
        "districts; Diamant is a yellow-skinned variety favoured for export and processing with slightly longer "
        "storability. Both need full skin set and curing before cold storage and are graded A (55 mm and above, "
        "no defects), B (35-55 mm) and C (undersized or damaged); only Grade A and B lots should go into long-term storage.",
        title_bn="সংরক্ষণ ও রপ্তানির জন্য কার্ডিনাল ও ডায়মন্ড আলু",
        summary_bn="কার্ডিনাল লাল খোসার বেশি ফলনের খাবার আলু, আর ডায়মন্ড হলুদ খোসার আলু, রপ্তানি আর প্রক্রিয়াজাতের জন্য বেশি চলে আর "
                   "একটু বেশি দিন রাখা যায়। ৫৫ মিলিমিটার বা বড় নিখুঁত আলু এ গ্রেড, ৩৫ থেকে ৫৫ মিলিমিটার বি গ্রেড, আর শুধু এ ও বি "
                   "গ্রেডের আলু লম্বা সময় হিমাগারে রাখুন।",
    ),
)

GUIDE = "KrishiNexus summary of field guidance"
RICE = (Crop.BORO_RICE.value, "Aman Rice")
VEGETABLES = (Crop.BRINJAL.value, Crop.GREEN_CHILI.value, "Tomato")
BRRI = "Bangladesh Rice Research Institute (BRRI)"
BARI = "Bangladesh Agricultural Research Institute (BARI)"
BARI_TCRC = "BARI Tuber Crops Research Centre"
BWMRI = "Bangladesh Wheat and Maize Research Institute (BWMRI)"
DAE = "Department of Agricultural Extension (DAE)"


def _guide(doc_id: str, title: str, source: str, crops: tuple[str, ...], topics: tuple[str, ...], text: str,
           title_bn: str, summary_bn: str) -> KnowledgeDoc:
    """An undated field guide (year 0) that applies to all of Bangladesh."""
    return KnowledgeDoc(doc_id, title, source, GUIDE, 0, crops, (), topics, text, title_bn, summary_bn)


FIELD_GUIDES: tuple[KnowledgeDoc, ...] = (
    # Rice
    _guide(
        "BRRI-RICE-BLAST-01", "Rice blast: recognising leaf and neck blast and protecting the crop", BRRI, RICE,
        ("blast disease", "neck blast", "fungicide timing", "nitrogen management"),
        "Blast shows as spindle- or eye-shaped leaf spots with grey centres and brown edges; neck blast turns the "
        "panicle neck dark so the panicle breaks or stays white and empty. It spreads in cool nights with heavy dew, "
        "high humidity and fields given too much urea. Grow the resistant varieties BRRI recommends for the season, use "
        "balanced fertiliser, stop further urea once spots appear and keep water standing in the field. In blast-prone "
        "weather spray a registered tricyclazole-type fungicide at the label dose in the late afternoon at early "
        "heading, and repeat once about a week later if the weather stays favourable for blast.",
        "ধানের ব্লাস্ট রোগ: পাতা ব্লাস্ট ও শীষ ব্লাস্ট চেনা ও দমন",
        "ধানের পাতায় চোখের মতো লম্বাটে দাগ, মাঝখানে ছাই রঙ আর কিনারা বাদামি হলে সেটা ব্লাস্ট রোগ, আর শীষের গোড়ায় হলে "
        "শীষ ভেঙে পড়ে বা সাদা চিটা হয়ে যায়। রোগ দেখা দিলে ইউরিয়া দেওয়া বন্ধ করুন, জমিতে পানি ধরে রাখুন, আর শীষ বের "
        "হওয়ার সময় ট্রাইসাইক্লাজোল জাতীয় অনুমোদিত ছত্রাকনাশক লেবেলের মাত্রায় বিকেলে স্প্রে করে সপ্তাহখানেক পর আরেকবার দিন।",
    ),
    _guide(
        "BRRI-RICE-BLB-01", "Bacterial leaf blight of rice", BRRI, RICE,
        ("bacterial leaf blight", "kresek", "potash", "drainage"),
        "Bacterial leaf blight dries rice leaves from the tips and edges in long yellow-to-straw stripes with wavy "
        "margins; in young plants it can wilt whole hills (kresek). It spreads with wind, rain and floodwater, most after "
        "storms and in fields given heavy urea. There is no reliable spray cure: grow resistant varieties, avoid "
        "clipping seedling tips at transplanting, stop urea once it appears, apply potash, and drain the field for a few "
        "days before irrigating again.",
        "ধানের পাতা পোড়া (ব্যাকটেরিয়াজনিত ব্লাইট) রোগ",
        "পাতার আগা আর কিনারা থেকে ঢেউ খেলানো হলুদ দাগ হয়ে পাতা শুকিয়ে খড়ের মতো হলে সেটা পাতা পোড়া রোগ, ঝড়বৃষ্টি আর "
        "বেশি ইউরিয়ায় এটা বাড়ে। এই রোগে স্প্রে করে তেমন কাজ হয় না, তাই ইউরিয়া বন্ধ করে পটাশ সার দিন আর জমির পানি "
        "কয়েক দিন শুকিয়ে আবার সেচ দিন।",
    ),
    _guide(
        "BRRI-RICE-SHB-01", "Sheath blight of rice", BRRI, RICE,
        ("sheath blight", "plant spacing", "fungicide"),
        "Sheath blight starts as oval greenish-grey spots on the leaf sheaths near the water line that join into a "
        "pattern like snake skin and climb to the upper leaves, leaving grains unfilled. Dense planting, heavy nitrogen "
        "and warm humid weather favour it. Keep proper spacing, use balanced fertiliser with potash, remove diseased "
        "stubble and weeds, and if spots reach the upper leaves spray a registered fungicide at the label dose aimed at "
        "the lower stems.",
        "ধানের খোল পোড়া রোগ",
        "পানির কাছাকাছি ধানের খোলে ছাই-সবুজ ডিমের মতো দাগ পড়ে সাপের খোলসের মতো নকশা হয়ে উপরে উঠলে সেটা খোল পোড়া রোগ, "
        "ঘন করে লাগালে আর বেশি ইউরিয়ায় এটা বাড়ে। চারা সঠিক দূরত্বে লাগান, পটাশসহ সুষম সার দিন, আর দাগ উপরের পাতায় "
        "উঠলে গাছের গোড়ার দিকে অনুমোদিত ছত্রাকনাশক লেবেলের মাত্রায় স্প্রে করুন।",
    ),
    _guide(
        "BRRI-RICE-BPH-01", "Brown planthopper (current poka) in rice", BRRI, RICE,
        ("brown planthopper", "hopper burn", "light trap", "insecticide resurgence"),
        "The brown planthopper (locally called current poka) clusters at the base of rice plants just above the water "
        "and sucks sap; heavy attack dries plants in round patches called hopper burn, most often in the Aman season "
        "and in late Boro. Check the base of the plants every week and use light traps to watch numbers. Avoid excess "
        "urea, drain the field for a few days and open alleys every few rows so light and air reach the base. Spray "
        "only when many hoppers are found, aiming a registered planthopper insecticide at the base of the plants; some "
        "broad-spectrum insecticides kill spiders and other natural enemies and make the hoppers come back worse.",
        "ধানের বাদামি গাছফড়িং (কারেন্ট পোকা) দমন",
        "বাদামি গাছফড়িং বা কারেন্ট পোকা ধানগাছের গোড়ায় পানির ঠিক উপরে বসে রস খায়, বেশি হলে খেতে গোল গোল হয়ে ধান "
        "পুড়ে যাওয়ার মতো মরে যায়। প্রতি সপ্তাহে গোড়া দেখুন, ইউরিয়া কম দিন, জমির পানি কয়েক দিন সরিয়ে কয়েক সারি পরপর "
        "বিলি কেটে দিন, আর পোকা অনেক হলে তবেই গোড়ায় অনুমোদিত কীটনাশক স্প্রে করুন।",
    ),
    _guide(
        "BRRI-RICE-SB-01", "Rice stem borer: dead heart and white head", BRRI, RICE,
        ("stem borer", "dead heart", "white head", "perching"),
        "Rice stem borer caterpillars bore into the stem: in young plants the central shoot dies and pulls out easily "
        "(dead heart), and at heading the panicle turns white and empty (white head). Collect the egg masses from leaf "
        "tips, set up light traps, and push bamboo or branch perches into the field so birds can pick off the moths and "
        "caterpillars. Cut stubble low at harvest and plough it in, and spray a registered insecticide only when damage "
        "passes the level the agriculture officer advises, since calendar spraying kills the natural enemies that keep "
        "borers down.",
        "ধানের মাজরা পোকা দমন",
        "মাজরা পোকা ধানের কাণ্ডের ভেতরে ঢুকে খায়, তাতে ছোট গাছের মাঝের ডিগ শুকিয়ে মরা ডিগ হয় আর শীষ বের হলে সাদা চিটা "
        "শীষ হয়। পাতার আগা থেকে ডিমের গাদা তুলে ফেলুন, আলোর ফাঁদ দিন, খেতে বাঁশের কঞ্চি বা ডাল পুঁতে পাখি বসার ব্যবস্থা "
        "করুন, আর ক্ষতি বেশি হলে তবেই অনুমোদিত কীটনাশক দিন।",
    ),
    _guide(
        "BRRI-RICE-AWD-01", "Alternate wetting and drying (AWD) irrigation for Boro rice",
        "Bangladesh Rice Research Institute (BRRI) and International Rice Research Institute (IRRI)",
        (Crop.BORO_RICE.value,), ("alternate wetting and drying", "irrigation", "water saving"),
        "Alternate wetting and drying (AWD) saves irrigation water and pump fuel in Boro rice without lowering yield. "
        "Push a perforated pipe into the soil so the water level below the surface can be seen, and once the water in "
        "the pipe has fallen to 15 cm below the soil surface irrigate again to about 5 cm of standing water. Start AWD "
        "once the seedlings have established, keep the field flooded from about a week before to a week after "
        "flowering, and apply urea just before an irrigation.",
        "ধানে পর্যায়ক্রমে ভেজানো ও শুকানো (এডব্লিউডি) সেচ পদ্ধতি",
        "বোরো খেতে ছিদ্র করা একটা পাইপ মাটিতে পুঁতে রাখুন, পাইপের ভেতরে পানি মাটির ১৫ সেন্টিমিটার নিচে নামলে তবেই আবার "
        "৫ সেন্টিমিটারের মতো পানি দিন, এতে ফলন না কমিয়ে সেচের পানি আর তেলের খরচ বাঁচে। তবে ফুল আসার এক সপ্তাহ আগে থেকে "
        "এক সপ্তাহ পর পর্যন্ত জমিতে পানি ধরে রাখুন।",
    ),
    _guide(
        "BRRI-RICE-FERT-01", "Balanced fertiliser for transplanted rice", BRRI, RICE,
        ("fertiliser", "urea split application", "guti urea", "zinc deficiency"),
        "For transplanted rice BRRI advises giving all the TSP, muriate of potash, gypsum and zinc sulphate at final "
        "land preparation and splitting urea into three instalments during tillering and a few days before panicle "
        "initiation. A leaf colour chart tells whether a top-dressing is needed, and urea super granules (guti urea) "
        "pushed into the mud between hills once after transplanting cut urea losses. Khaira disease, rusty brown patches "
        "on the leaves of stunted plants, is zinc deficiency and is corrected with zinc sulphate. Doses depend on the "
        "variety, season and soil test, so take them from the upazila agriculture office.",
        "ধানে সুষম সার: ইউরিয়া কিস্তি, গুটি ইউরিয়া ও খৈরা রোগ",
        "রোপা ধানে শেষ চাষের সময় সব টিএসপি, এমওপি বা পটাশ, জিপসাম আর দস্তা সার দিন, আর ইউরিয়া তিন কিস্তিতে কুশি আসার "
        "সময় থেকে কাইচ থোড় আসার কয়েক দিন আগে পর্যন্ত ছিটান। গুটি ইউরিয়া চারার মাঝে কাদায় একবার পুঁতে দিলে সার নষ্ট কম "
        "হয়, আর গাছ খাটো হয়ে পাতায় মরিচা রঙের দাগ পড়লে সেটা দস্তার অভাবে খৈরা রোগ, দস্তা সার দিলে সারে।",
    ),
    _guide(
        "BRRI-AMAN-FLOOD-01", "Aman rice in floods: submergence-tolerant varieties and floating seedbeds",
        "Bangladesh Rice Research Institute (BRRI) and Department of Agricultural Extension (DAE)", ("Aman Rice",),
        ("submergence tolerance", "floating seedbed", "dapog seedbed", "flood recovery"),
        "In flood-prone Aman land BRRI recommends submergence-tolerant varieties such as BRRI dhan51 and BRRI dhan52, "
        "which can survive up to about two weeks under water and recover once it drains. When a flood drowns the "
        "seedbed, raise seedlings on a floating bed of banana stems or water hyacinth covered with mud, or as a dapog "
        "nursery on polythene or banana leaves on dry ground, and keep spare seedlings on high land. After the water "
        "recedes, transplant older seedlings, split two or three tillers from surviving hills to fill gaps, and use the "
        "late-planting Aman varieties the agriculture office advises.",
        "বন্যায় আমন ধান: জলমগ্নতা সহনশীল জাত ও ভাসমান বীজতলা",
        "বন্যাপ্রবণ জমিতে ব্রি ধান৫১ বা ব্রি ধান৫২ লাগান, এই জাত দুই সপ্তাহের মতো পানির নিচে ডুবে থেকেও পানি নামলে আবার "
        "বেড়ে ওঠে। বীজতলা ডুবে গেলে কলাগাছের ভেলা বা কচুরিপানার উপর কাদা দিয়ে ভাসমান বীজতলা, বা উঁচু শুকনো জায়গায় "
        "পলিথিনের উপর দাপোগ বীজতলা করুন, আর পানি নামলে বেঁচে থাকা গোছা থেকে দু-তিনটা কুশি ভেঙে ফাঁকা জায়গায় লাগান।",
    ),
    _guide(
        "BRRI-RICE-SEED-01", "Drying, storing and testing seed rice", BRRI, RICE,
        ("seed drying", "seed storage", "germination test"),
        "Keep seed rice from a healthy, true-to-type plot, harvest it separately and dry it in the sun until the grain "
        "breaks with a sharp crack when bitten, about 12% moisture. Let the seed cool before storing, because seed packed "
        "hot sweats and loses germination. Store it in airtight metal or plastic drums or sealed thick polythene bags "
        "filled to the top, off the floor and away from damp walls. Before sowing, soak 100 seeds and count how many "
        "sprout; if germination is poor, replace the seed or sow more thickly.",
        "ধানের বীজ শুকানো, সংরক্ষণ ও গজানোর পরীক্ষা",
        "বীজ ধান রোদে এমনভাবে শুকান যাতে দাঁতে কাটলে কট করে ভাঙে, তারপর ঠান্ডা হলে মুখবন্ধ টিন, প্লাস্টিকের ড্রাম বা মোটা "
        "পলিথিনের বস্তায় কানায় কানায় ভরে মাচার উপর রাখুন, গরম অবস্থায় ভরলে বীজ ঘেমে নষ্ট হয়। বোনার আগে ১০০টা বীজ "
        "ভিজিয়ে দেখুন কয়টা গজায়, গজানো কম হলে বীজ বদলান।",
    ),
    # Potato
    _guide(
        "BARI-POT-FERT-01", "Potato fertiliser, earthing up and irrigation", BARI_TCRC, ALL_POTATO,
        ("fertiliser", "earthing up", "irrigation", "haulm cutting"),
        "BARI advises giving cow dung or compost and all the TSP, potash, gypsum and other fertilisers with half the "
        "urea at planting, and the remaining urea about 30-35 days after planting when the rows are earthed up. Keep the "
        "soil moist but never waterlogged, irrigating lightly along the furrows as the soil dries, especially from "
        "stolon formation through tuber bulking. Stop irrigating as the crop matures, and cut the haulms about a week to "
        "ten days before lifting so the skin sets for storage.",
        "আলুতে সার, মাটি তোলা ও সেচ",
        "আলু লাগানোর সময় গোবর বা জৈব সার, টিএসপি, পটাশসহ অন্য সব সার আর অর্ধেক ইউরিয়া দিন, বাকি ইউরিয়া লাগানোর ৩০ থেকে "
        "৩৫ দিন পর গোড়ায় মাটি তুলে দেওয়ার সময় দিন। নালায় হালকা সেচ দিয়ে মাটি ভেজা রাখুন কিন্তু পানি জমতে দেবেন না, আর "
        "তোলার সপ্তাহখানেক আগে গাছ কেটে ফেলুন যাতে আলুর খোসা শক্ত হয়।",
    ),
    _guide(
        "BARI-POT-PEST-01", "Cutworms and aphids in potato", BARI_TCRC, ALL_POTATO,
        ("cutworm", "aphid", "virus vector", "sticky trap"),
        "Cutworms hide in the soil by day and cut young potato stems at ground level at night; in the morning dig around "
        "freshly cut plants to collect and kill the caterpillars, and keep the field free of weeds. Aphids suck sap and "
        "spread leaf roll and mosaic viruses, which matters most in seed crops; watch them with yellow sticky traps, and "
        "in seed plots cut the haulms early when aphid numbers rise. Use a registered insecticide at the label dose only "
        "when the pests are numerous, sprayed in the late afternoon, and observe its pre-harvest interval.",
        "আলুর কাটুই পোকা ও জাব পোকা দমন",
        "কাটুই পোকা দিনে মাটিতে লুকিয়ে থাকে আর রাতে ছোট আলুগাছ গোড়া থেকে কেটে দেয়, তাই সকালে কাটা গাছের গোড়ার মাটি খুঁড়ে "
        "পোকা ধরে মেরে ফেলুন। জাব পোকা পাতার রস খায় আর পাতা মোড়ানো ও মোজাইক ভাইরাস ছড়ায়, তাই হলুদ আঠালো ফাঁদ দিয়ে "
        "নজর রাখুন আর পোকা অনেক হলে তবেই বিকেলে অনুমোদিত কীটনাশক দিন।",
    ),
    _guide(
        "BARI-POT-WILT-01", "Bacterial wilt and common scab of potato", BARI_TCRC, ALL_POTATO,
        ("bacterial wilt", "common scab", "crop rotation", "seed health"),
        "Bacterial wilt makes potato plants wilt suddenly while still green; a cut tuber shows a brown ring and a creamy "
        "ooze from the eyes or the cut ring. There is no chemical cure: plant certified healthy seed, pull out wilted "
        "plants with their tubers and soil, keep water from infected plots out of clean ones, and rotate with rice, "
        "wheat or other non-host crops for a few seasons. Common scab leaves rough corky patches on the skin and is worse "
        "in dry soil during tuber formation and in alkaline soil, so keep the soil moist while tubers form and do not add "
        "ash or lime to potato land.",
        "আলুর ঢলে পড়া রোগ ও দাদ রোগ",
        "আলুগাছ সবুজ থাকতেই হঠাৎ নেতিয়ে পড়লে আর আলু কাটলে ভেতরে বাদামি রিং ও চাপ দিলে সাদা পুঁজের মতো রস বের হলে সেটা "
        "ব্যাকটেরিয়াজনিত ঢলে পড়া রোগ, এর কোনো ওষুধ নেই। আক্রান্ত গাছ আলু আর মাটিসহ তুলে ফেলুন, পরের মৌসুমে ধান বা "
        "গমের মতো অন্য ফসল করুন, আর আলুর গায়ে খসখসে দাদের মতো দাগ এড়াতে আলু ধরার সময় মাটি ভেজা রাখুন, ছাই বা চুন "
        "দেবেন না।",
    ),
    _guide(
        "BARI-POT-HARVEST-01", "Lifting, sorting and home storage of potatoes", BARI_TCRC, ALL_POTATO,
        ("harvest timing", "sorting", "home storage", "greening"),
        "Lift table potatoes when the haulms have dried and the skin no longer peels when rubbed with a thumb, choosing "
        "dry weather and digging carefully to avoid cuts and bruises. Do not leave tubers in the sun, which scalds them "
        "and turns them green; sort out cut, rotten and green tubers before storage. For home storage spread sound "
        "tubers in thin layers on racks in a cool, dark, airy room, check every two weeks and remove rotting ones. Green "
        "potatoes contain solanine and the green parts should not be eaten.",
        "আলু তোলা, বাছাই ও ঘরে সংরক্ষণ",
        "গাছ শুকিয়ে গেলে আর বুড়ো আঙুলে ঘষলে খোসা না উঠলে শুকনো আবহাওয়ায় সাবধানে আলু তুলুন, কাটা-থেঁতলানো, পচা আর সবুজ "
        "আলু আলাদা করুন, রোদে ফেলে রাখবেন না। ঘরে রাখতে হলে ঠান্ডা, অন্ধকার, বাতাস চলাচলের জায়গায় মাচায় পাতলা করে বিছিয়ে "
        "রাখুন, দুই সপ্তাহ পরপর পচা আলু বেছে ফেলুন, আর সবুজ অংশ খাবেন না।",
    ),
    _guide(
        "CIP-SEED-POT-01", "Healthy seed potato: roguing and diffused-light storage",
        "International Potato Center (CIP) and BARI Tuber Crops Research Centre", ALL_POTATO,
        ("seed potato", "roguing", "diffused light storage", "certified seed"),
        "Good seed potato starts in the field: walk the seed plot regularly and rogue out, with their tubers, any plants "
        "showing mosaic, leaf roll or wilt, and kill the haulms early before aphids build up. Store seed tubers in cold "
        "storage or, for farmer-saved seed, in a diffused-light store where tubers sit in thin layers on racks in "
        "indirect daylight so they form short, sturdy green sprouts. Diffused-light storage is for seed only, never for "
        "table potatoes, because the tubers turn green. Renew seed with certified seed from BADC or registered dealers "
        "every few seasons.",
        "ভালো বীজ আলু: রোগাক্রান্ত গাছ তুলে ফেলা ও বিক্ষিপ্ত আলোয় সংরক্ষণ",
        "বীজ আলুর খেতে নিয়মিত ঘুরে মোজাইক, পাতা মোড়ানো বা ঢলে পড়া গাছ আলুসহ তুলে ফেলুন, আর জাব পোকা বাড়ার আগেই গাছ "
        "কেটে দিন। নিজের রাখা বীজ আলু ঘরের ভেতরে সরাসরি রোদ ছাড়া আলোয় মাচায় পাতলা করে রাখলে মোটা, খাটো সবুজ অঙ্কুর "
        "গজায়, কিন্তু এভাবে শুধু বীজ আলু রাখবেন, খাওয়ার আলু নয়।",
    ),
    # Brinjal
    _guide(
        "BARI-BRINJAL-FSB-01", "Brinjal fruit and shoot borer", BARI, (Crop.BRINJAL.value,),
        ("fruit and shoot borer", "pheromone trap", "Bt brinjal", "pre-harvest interval"),
        "The brinjal fruit and shoot borer caterpillar bores into tender shoots, which wilt and droop, and then into the "
        "fruit, leaving holes and making it unsaleable. Every week cut off wilted shoots and pick infested fruits and "
        "destroy them away from the field, and set up sex pheromone traps to catch the male moths. Avoid routine "
        "calendar spraying, which kills natural enemies and leaves residues on fruit picked every few days; the BARI Bt "
        "brinjal varieties resist this borer. If spraying is unavoidable, use a registered insecticide at the label "
        "dose right after a picking and wait the full pre-harvest interval.",
        "বেগুনের ডগা ও ফল ছিদ্রকারী পোকা দমন",
        "বেগুনের ডগা নেতিয়ে পড়লে আর ফলে ছিদ্র দেখা গেলে সেটা ডগা ও ফল ছিদ্রকারী পোকা, প্রতি সপ্তাহে নেতানো ডগা কেটে আর "
        "পোকা ধরা বেগুন তুলে খেত থেকে দূরে নষ্ট করুন। ফেরোমন ফাঁদ বসান, নিয়ম করে ঘনঘন স্প্রে করবেন না, বারি বিটি বেগুন এই "
        "পোকা প্রতিরোধ করে, আর স্প্রে করতেই হলে বেগুন তোলার পরপর দিয়ে লেবেলে লেখা দিন পার করে আবার তুলুন।",
    ),
    _guide(
        "BARI-BRINJAL-WILT-01", "Brinjal wilt, grafted seedlings and little leaf", BARI, (Crop.BRINJAL.value,),
        ("bacterial wilt", "grafting", "little leaf", "leafhopper"),
        "Bacterial and fungal wilt make brinjal plants droop and die while the leaves are still green, and the germs "
        "survive in the soil for years. BARI recommends grafting brinjal seedlings onto wild brinjal rootstock (Solanum "
        "torvum), which resists wilt and root-knot nematodes, along with rotation and removal of wilted plants. Little "
        "leaf disease makes leaves tiny, pale and crowded with no fruit; it is spread by leafhoppers, so uproot affected "
        "plants early and control the leafhoppers.",
        "বেগুনের ঢলে পড়া রোগ, কলম চারা ও ক্ষুদে পাতা রোগ",
        "পাতা সবুজ থাকতেই বেগুনগাছ নেতিয়ে মরে গেলে সেটা ঢলে পড়া রোগ, এর জীবাণু মাটিতে বহু বছর থাকে, তাই বুনো বেগুনের গাছে "
        "কলম করা চারা লাগান আর ফসল পালটে চাষ করুন। পাতা খুব ছোট, ফ্যাকাশে আর গাদাগাদি হয়ে ফল না ধরলে সেটা ক্ষুদে পাতা রোগ, "
        "পাতাফড়িং এটা ছড়ায়, তাই আক্রান্ত গাছ শুরুতেই তুলে ফেলুন।",
    ),
    # Chili
    _guide(
        "BARI-CHILI-CURL-01", "Chilli leaf curl: virus, thrips or mites", BARI, (Crop.GREEN_CHILI.value,),
        ("leaf curl", "whitefly", "thrips", "mites"),
        "Curling, crinkled and stunted chilli leaves can come from a virus spread by whiteflies or from feeding by thrips "
        "or mites, and the cure differs, so identify the cause with the sub-assistant agriculture officer before "
        "spraying: mites need a miticide, insects an insecticide, and virus-infected plants cannot be cured. Raise "
        "seedlings under fine net, put up yellow sticky traps for whiteflies, keep the field weed-free, and uproot "
        "plants with virus symptoms early so they do not infect the rest.",
        "মরিচের পাতা কোঁকড়ানো রোগ",
        "মরিচের পাতা কুঁকড়ে, মুচড়ে গাছ খাটো হলে তা সাদা মাছির ছড়ানো ভাইরাস বা থ্রিপস ও মাকড়ের কারণে হতে পারে, আর একেকটার "
        "দমন একেক রকম, তাই স্প্রের আগে উপসহকারী কৃষি কর্মকর্তাকে দেখিয়ে কারণ জেনে নিন। চারা জালের নিচে করুন, হলুদ আঠালো "
        "ফাঁদ দিন, আর ভাইরাস ধরা গাছ শুরুতেই তুলে ফেলুন।",
    ),
    _guide(
        "BARI-CHILI-SEED-01", "Chilli nursery and damping-off", BARI, (Crop.GREEN_CHILI.value,),
        ("seedbed", "damping-off", "seed treatment", "soil solarisation"),
        "Damping-off makes chilli seedlings rot at the soil line and collapse, especially in wet, crowded nurseries. "
        "Raise seedlings on a raised, well-drained bed, sterilise the bed soil before sowing by heating it in the sun "
        "under clear polythene or by burning straw on it, treat the seed with a registered seed-treatment fungicide at "
        "the label dose, sow thinly and water lightly. Move healthy seedlings to the field at about a month old with a "
        "little soil on the roots.",
        "মরিচের বীজতলা ও চারার গোড়া পচা রোগ",
        "ভেজা, ঘন বীজতলায় মরিচের চারার গোড়া পচে চারা ঢলে পড়ে, তাই পানি বের হয়ে যায় এমন উঁচু বীজতলা করুন, আর বোনার আগে "
        "স্বচ্ছ পলিথিন ঢেকে রোদে মাটি গরম করে বা খড় পুড়িয়ে মাটি শোধন করুন। অনুমোদিত ছত্রাকনাশক দিয়ে বীজ শোধন করে পাতলা "
        "করে বুনুন আর হালকা পানি দিন।",
    ),
    # Tomato
    _guide(
        "BARI-TOM-TYLCV-01", "Tomato yellow leaf curl virus", BARI, ("Tomato",),
        ("leaf curl virus", "whitefly", "net nursery", "roguing"),
        "Tomato yellow leaf curl virus is spread by whiteflies: young leaves become small, yellow and cupped upward, "
        "plants stay stunted and set few fruits. Infected plants cannot be cured, so raise seedlings under fine net, use "
        "tolerant varieties or hybrids, put up yellow sticky traps, remove weeds that host whiteflies, and uproot "
        "infected plants as soon as they appear. Timely winter planting lowers the risk because whiteflies are fewer in "
        "cool weather.",
        "টমেটোর পাতা কোঁকড়ানো হলুদ ভাইরাস",
        "টমেটোর কচি পাতা ছোট, হলুদ আর উপরের দিকে কুঁকড়ে গাছ বাড়ে না আর ফল কম ধরে, এটা সাদা মাছির ছড়ানো ভাইরাস রোগ, ওষুধে "
        "সারে না। চারা জালের নিচে করুন, হলুদ আঠালো ফাঁদ দিন, আগাছা পরিষ্কার রাখুন, আক্রান্ত গাছ দেখামাত্র তুলে ফেলুন, আর "
        "শীতে সময়মতো লাগান।",
    ),
    _guide(
        "BARI-TOM-WILT-01", "Tomato bacterial wilt, grafting and late blight", BARI, ("Tomato",),
        ("bacterial wilt", "grafting", "late blight"),
        "Bacterial wilt makes tomato plants wilt suddenly while green and is worst in warm, wet soil; BARI grafts tomato "
        "onto wild brinjal rootstock to grow tomatoes on wilt-infested land, together with crop rotation and removal of "
        "wilted plants. Late blight, the same disease as in potato, spreads fast in foggy, cold weather and blackens "
        "leaves, stems and fruits; avoid planting tomato beside potato, remove infected leaves and spray a registered "
        "fungicide at the label dose when blight weather is forecast.",
        "টমেটোর ঢলে পড়া ও নাবি ধসা (মড়ক) রোগ",
        "সবুজ থাকতেই টমেটোগাছ হঠাৎ নেতিয়ে পড়লে সেটা ঢলে পড়া রোগ, এমন জমিতে বুনো বেগুনের গাছে কলম করা টমেটো চারা লাগান আর "
        "ফসল পালটে চাষ করুন। কুয়াশা আর ঠান্ডায় পাতা, ডাল আর ফল কালো হয়ে পচলে সেটা নাবি ধসা বা মড়ক, আলুর পাশে টমেটো "
        "লাগাবেন না আর এমন আবহাওয়ায় অনুমোদিত ছত্রাকনাশক স্প্রে করুন।",
    ),
    _guide(
        "BARI-TOM-HARVEST-01", "Picking, packing and ripening tomatoes", BARI, ("Tomato",),
        ("harvest maturity", "crates", "ripening", "chilling injury"),
        "For distant markets pick tomatoes at the breaker or turning stage, when the blossom end first shows pink, and "
        "for nearby markets when red; pick in the cool morning or late afternoon. Pack them in ventilated plastic crates "
        "rather than sacks, which crush the fruit, and keep them in shade. Never ripen tomatoes with calcium carbide, "
        "which is banned, and do not put mature-green tomatoes in a refrigerator, because they are damaged by the cold "
        "and ripen badly.",
        "টমেটো তোলা, প্যাকিং ও পাকানো",
        "দূরের বাজারে পাঠাতে টমেটোর নিচের দিকে হালকা গোলাপি রং ধরলেই তুলুন, কাছের বাজারে লাল হলে, আর সকালে বা বিকেলে ঠান্ডার "
        "সময় তুলুন। বস্তার বদলে বাতাস চলাচলের প্লাস্টিকের ক্রেটে ছায়ায় রাখুন, কার্বাইড দিয়ে পাকাবেন না, আর কাঁচা সবুজ টমেটো "
        "ফ্রিজে রাখবেন না।",
    ),
    # Onion
    _guide(
        "BARI-ONION-PB-01", "Onion purple blotch and thrips", BARI, ("Onion",),
        ("purple blotch", "thrips", "fungicide", "sticky trap"),
        "Purple blotch starts as small water-soaked spots on onion leaves and seed stalks that grow into purple patches "
        "with yellow edges, and spreads in humid weather and after rain or heavy dew. Remove and destroy infected leaves "
        "and crop debris, rotate with other crops, and spray a registered fungicide at the label dose when spots "
        "appear. Thrips are tiny insects that rasp the leaves, leaving silvery streaks and dry tips; watch them with blue "
        "sticky traps and spray a registered insecticide only when they are numerous.",
        "পেঁয়াজের পার্পল ব্লচ (বেগুনি দাগ) রোগ ও থ্রিপস পোকা",
        "পেঁয়াজের পাতা আর ফুলের ডাঁটায় ছোট ভেজা দাগ বড় হয়ে হলুদ কিনারাসহ বেগুনি দাগ হলে সেটা পার্পল ব্লচ, ভেজা আবহাওয়ায় "
        "বাড়ে, আক্রান্ত পাতা পুড়িয়ে ফেলে অনুমোদিত ছত্রাকনাশক দিন। থ্রিপস খুব ছোট পোকা, পাতায় রুপালি দাগ আর আগা শুকিয়ে দেয়, "
        "নীল আঠালো ফাঁদ দিয়ে নজর রাখুন আর বেশি হলে তবেই কীটনাশক দিন।",
    ),
    _guide(
        "BARI-ONION-STORE-01", "Harvesting, curing and storing onions", BARI, ("Onion",),
        ("harvest timing", "curing", "storage", "sprouting"),
        "Harvest onions when most of the tops have fallen over at the neck and begin to dry, in dry weather and not "
        "right after rain or irrigation. Cure the bulbs with their tops on in an airy shade for about a week, then cut "
        "the tops leaving a short neck. Store only firm, well-cured bulbs in thin layers on a bamboo rack (macha) or in a "
        "ventilated room, never in heaps on a damp floor, and remove sprouting or rotting bulbs regularly. Late urea and "
        "irrigation near harvest make bulbs rot in storage.",
        "পেঁয়াজ তোলা, শুকানো ও মাচায় সংরক্ষণ",
        "বেশিরভাগ পেঁয়াজের পাতা গলা থেকে ভেঙে শুকাতে শুরু করলে শুকনো দিনে পেঁয়াজ তুলুন, পাতাসহ ছায়ায় বাতাসে সপ্তাহখানেক "
        "শুকিয়ে তারপর একটু গলা রেখে পাতা কাটুন। ভালো শুকানো শক্ত পেঁয়াজ বাঁশের মাচায় পাতলা করে রাখুন, ভেজা মেঝেতে স্তূপ "
        "করবেন না, আর গজানো বা পচা পেঁয়াজ নিয়মিত বেছে ফেলুন।",
    ),
    # Maize
    _guide(
        "BWMRI-MAIZE-FAW-01", "Fall armyworm in maize",
        "Bangladesh Wheat and Maize Research Institute (BWMRI) and FAO", ("Maize",),
        ("fall armyworm", "scouting", "whorl application", "pheromone trap"),
        "Fall armyworm caterpillars feed in the whorl of young maize, leaving ragged holes, windowed leaves and "
        "sawdust-like droppings; the larva has a pale inverted Y on its head and four dark spots in a square near its "
        "tail. Scout the field every week from emergence, crush egg masses and young larvae by hand, and use pheromone "
        "traps to watch the moths. When many plants are damaged, apply a registered insecticide at the label dose aimed "
        "into the whorl in the early morning or late evening when the caterpillars are active, and rotate products "
        "instead of repeating one.",
        "ভুট্টার ফল আর্মিওয়ার্ম পোকা দমন",
        "কচি ভুট্টাগাছের মাথার পাতার ভাঁজে ছেঁড়া ছিদ্র আর করাতের গুঁড়ার মতো মল দেখলে সেটা ফল আর্মিওয়ার্ম, এর কীড়ার মাথায় "
        "উল্টা ওয়াই দাগ আর লেজের কাছে চারটা কালো ফোঁটা থাকে। প্রতি সপ্তাহে খেত ঘুরে ডিম আর ছোট কীড়া হাতে মেরে ফেলুন, "
        "ফেরোমন ফাঁদ দিন, আর ক্ষতি বেশি হলে খুব সকালে বা সন্ধ্যায় গাছের মাথার ভাঁজে অনুমোদিত কীটনাশক দিন।",
    ),
    _guide(
        "BWMRI-MAIZE-CROP-01", "Maize irrigation, maturity and safe drying", BWMRI, ("Maize",),
        ("irrigation", "harvest maturity", "drying", "aflatoxin"),
        "Maize needs water most at tasseling and silking and during grain filling; a dry spell then cuts yield sharply, "
        "so irrigate if the soil is dry at these stages and drain any standing water after rain. Harvest when the husks "
        "have dried and a black layer has formed at the base of the kernels. Dry the cobs and then the grain in the sun "
        "to about 12-13% moisture before storage; damp maize grows moulds that produce aflatoxin, a poison for people "
        "and poultry, so store only dry grain in clean, airtight containers off the floor.",
        "ভুট্টায় সেচ, পাকার লক্ষণ আর শুকিয়ে রাখা",
        "গাছের মাথায় ফুল (ঝুঁটি) আর মোচায় চুল বের হওয়ার সময় আর দানা পুষ্ট হওয়ার সময় ভুট্টায় পানির দরকার সবচেয়ে বেশি, তখন "
        "মাটি শুকনো থাকলে সেচ দিন, আর বৃষ্টির জমা পানি বের করে দিন। খোসা শুকিয়ে দানার গোড়ায় কালো দাগ পড়লে তুলুন, তারপর "
        "রোদে ভালো করে শুকিয়ে বায়ুরোধী পাত্রে রাখুন, ভেজা ভুট্টায় ছত্রাক হয়ে বিষাক্ত আফলাটক্সিন জন্মায়।",
    ),
    # Wheat
    _guide(
        "BWMRI-WHEAT-BLAST-01", "Wheat blast", BWMRI, ("Wheat",),
        ("wheat blast", "timely sowing", "resistant variety", "seed treatment"),
        "Wheat blast bleaches the ear above the point where the fungus attacks it, so the top of the spike turns white "
        "early and the grain shrivels; it strikes in warm, humid weather at heading. Sow on time in November so heading "
        "comes before the warm humid spell, grow blast-resistant varieties such as BARI Gom 33, use clean seed treated "
        "with a registered fungicide, and never keep seed from an infected field. In blast-prone areas spray a "
        "registered fungicide at the label dose at heading as a preventive, and repeat once if the agriculture office "
        "advises.",
        "গমের ব্লাস্ট রোগ",
        "গমের শীষের একটা জায়গা থেকে উপরের অংশ আগেভাগে সাদা হয়ে দানা চিটা হলে সেটা ব্লাস্ট রোগ, শীষ বের হওয়ার সময় গরম আর "
        "ভেজা আবহাওয়ায় এটা হয়। নভেম্বরে সময়মতো বুনুন, বারি গম ৩৩ এর মতো ব্লাস্ট সহনশীল জাত লাগান, বীজ শোধন করে বুনুন, আর "
        "আক্রান্ত খেতের বীজ রাখবেন না।",
    ),
    _guide(
        "BWMRI-WHEAT-CROP-01", "Wheat sowing time, irrigation and harvest", BWMRI, ("Wheat",),
        ("sowing time", "crown root irrigation", "harvest", "drying"),
        "Sow wheat in the second half of November where possible; late-sown wheat meets the March heat at grain filling "
        "and yields less. The most important irrigation is at crown-root initiation, about 17-21 days after sowing, with "
        "further irrigations at booting and grain filling if the soil is dry. Harvest when the spikes turn golden and "
        "the grain is hard, thresh promptly and sun-dry the grain to about 12% moisture before storing it in airtight "
        "containers.",
        "গমের বোনার সময়, সেচ আর ফসল তোলা",
        "নভেম্বরের মাঝামাঝি থেকে শেষ পর্যন্ত গম বুনুন, দেরিতে বুনলে দানা পুষ্ট হওয়ার সময় মার্চের গরমে ফলন কমে। বোনার ১৭ থেকে "
        "২১ দিনের মাথায় শিকড় গজানোর সময়ের প্রথম সেচটা সবচেয়ে জরুরি, আর শীষ সোনালি হয়ে দানা শক্ত হলে কেটে রোদে ভালো করে "
        "শুকিয়ে বায়ুরোধী পাত্রে রাখুন।",
    ),
    # Mustard
    _guide(
        "BARI-MUSTARD-PEST-01", "Mustard aphid and Alternaria blight", BARI, ("Mustard",),
        ("aphid", "pollinators", "spray timing", "Alternaria blight"),
        "Mustard aphids multiply fast in cloudy, foggy weather around flowering and suck sap from the flowers, pods and "
        "tender shoots. Watch the crop closely in foggy spells and spray a registered insecticide at the label dose only "
        "when infestation is heavy, in the late afternoon after honeybees have stopped visiting the flowers, because "
        "bees pollinate mustard and add to the yield. Alternaria blight makes dark spots with rings on leaves and pods; "
        "use clean treated seed and a registered fungicide at the label dose when spots spread.",
        "সরিষার জাব পোকা ও পাতা ঝলসানো (অল্টারনারিয়া) রোগ",
        "মেঘলা আর কুয়াশার সময় ফুল আসলে সরিষার ফুল, ফল আর কচি ডগায় জাব পোকা খুব দ্রুত বাড়ে, বেশি হলে তবেই বিকেলে মৌমাছি "
        "চলে যাওয়ার পর অনুমোদিত কীটনাশক দিন, কারণ মৌমাছি পরাগায়ন করে ফলন বাড়ায়। পাতা আর ফলে বৃত্তের মতো কালো দাগ পড়লে "
        "সেটা অল্টারনারিয়া ব্লাইট, শোধন করা বীজ বুনুন আর দাগ বাড়লে অনুমোদিত ছত্রাকনাশক দিন।",
    ),
    _guide(
        "BARI-MUSTARD-CROP-01", "Short-duration mustard between Aman and Boro", BARI, ("Mustard",),
        ("short-duration variety", "cropping pattern", "harvest", "seed storage"),
        "Short-duration varieties such as BARI Sarisha-14 fit between the Aman harvest and Boro transplanting, letting "
        "farmers add a mustard crop without delaying Boro. Sow soon after the Aman harvest in well-prepared, moist soil, "
        "and irrigate before flowering if the soil is dry. Harvest when most pods turn yellowish-brown, in the morning "
        "to reduce shattering, then dry, thresh and store the seed dry in airtight containers.",
        "আমন আর বোরোর মাঝে স্বল্প মেয়াদি সরিষা চাষ",
        "বারি সরিষা-১৪ এর মতো স্বল্প মেয়াদি জাত আমন কাটার পর আর বোরো লাগানোর আগের ফাঁকে করা যায়, তাতে বোরো দেরি হয় না। "
        "বেশিরভাগ ফল হলদে-বাদামি হলে সকালে কাটুন যাতে দানা ঝরে না পড়ে, তারপর শুকিয়ে মাড়াই করে বায়ুরোধী পাত্রে রাখুন।",
    ),
    # Jute
    _guide(
        "BJRI-JUTE-RET-01", "Jute retting, ribbon retting and fibre drying", "Bangladesh Jute Research Institute (BJRI)",
        ("Jute",), ("retting", "ribbon retting", "fibre quality", "drying"),
        "For bright, strong fibre, ret jute in clean, slow-moving water deep enough to keep the bundles submerged, and "
        "weigh them down with logs or concrete blocks, never with mud or banana stems, which stain and darken the fibre. "
        "Where water is short, ribbon retting, stripping the green bark and retting only the ribbons in a small pit or "
        "tank, needs much less water and gives cleaner fibre. Check daily near the end and stop retting when the fibre "
        "slips off easily, then wash it in clean water and dry it on bamboo racks in the sun rather than on the ground.",
        "পাট জাগ দেওয়া, রিবন রেটিং ও আঁশ শুকানো",
        "ভালো রঙের শক্ত আঁশের জন্য পরিষ্কার, ধীরে বয়ে যাওয়া পানিতে পাট জাগ দিন, জাগ ডোবাতে কাদা মাটি বা কলাগাছ দেবেন না, "
        "এতে আঁশ কালো হয়। পানি কম থাকলে কাঁচা ছাল ছাড়িয়ে ছোট গর্তে রিবন রেটিং করুন, আর আঁশ সহজে ছাড়লে পরিষ্কার পানিতে "
        "ধুয়ে মাটিতে নয়, বাঁশের আড়ে রোদে শুকান।",
    ),
    _guide(
        "BJRI-JUTE-PEST-01", "Jute hairy caterpillar, semilooper and stem rot",
        "Bangladesh Jute Research Institute (BJRI)", ("Jute",),
        ("hairy caterpillar", "semilooper", "stem rot"),
        "Hairy caterpillars hatch in groups on the underside of jute leaves and later spread through the field eating "
        "the leaves; pick and destroy the leaves carrying egg masses or young caterpillars before they scatter. "
        "Semiloopers feed on the tender top leaves and slow growth; hand-collect them, or spray a registered insecticide "
        "at the label dose if damage is heavy. Stem rot causes dark brown patches on the stem that can break the plant; "
        "use treated seed, remove infected plants, and avoid sowing too densely.",
        "পাটের বিছা পোকা, ঘোড়া পোকা ও কাণ্ড পচা রোগ",
        "বিছা পোকা প্রথমে পাতার নিচে দল বেঁধে থাকে, পরে সারা খেতে ছড়িয়ে পাতা খায়, তাই ছড়ানোর আগেই ডিম বা ছোট পোকাসহ পাতা "
        "তুলে নষ্ট করুন। ঘোড়া পোকা ডগার কচি পাতা খায়, বেশি হলে অনুমোদিত কীটনাশক দিন, আর কাণ্ডে কালচে বাদামি দাগ পড়ে গাছ "
        "ভেঙে গেলে সেটা কাণ্ড পচা, শোধন করা বীজ বুনুন আর আক্রান্ত গাছ তুলে ফেলুন।",
    ),
    # Lentil
    _guide(
        "BARI-LENTIL-DIS-01", "Lentil Stemphylium blight and foot rot", "BARI Pulses Research Centre", ("Lentil",),
        ("Stemphylium blight", "foot rot", "fungicide", "seed treatment"),
        "Stemphylium blight appears around flowering in foggy, humid weather as small light-brown spots that spread "
        "until the leaves drop and the field looks scorched. Grow the tolerant lentil varieties released by BARI and "
        "BINA, sow on time in early winter, and spray a registered fungicide at the label dose at the first sign of the "
        "disease. Foot and root rot makes seedlings yellow and die with a rotted collar; treat the seed, avoid "
        "waterlogged land and rotate with cereals.",
        "মসুরের স্টেমফাইলিয়াম ব্লাইট ও গোড়া পচা রোগ",
        "ফুল আসার সময় কুয়াশা আর ভেজা আবহাওয়ায় মসুরের পাতায় হালকা বাদামি ছোট দাগ পড়ে পাতা ঝরে খেত পোড়া মনে হলে সেটা "
        "স্টেমফাইলিয়াম ব্লাইট, শুরুতেই অনুমোদিত ছত্রাকনাশক দিন আর সহনশীল জাত লাগান। চারা হলুদ হয়ে গোড়া পচে মরলে সেটা গোড়া "
        "পচা রোগ, বীজ শোধন করুন আর পানি জমে এমন জমিতে মসুর করবেন না।",
    ),
    _guide(
        "BINA-LENTIL-02", "Lentil biofertiliser, harvest and protection from pulse beetle",
        "Bangladesh Institute of Nuclear Agriculture (BINA) and BARI Pulses Research Centre", ("Lentil",),
        ("rhizobium biofertiliser", "harvest", "pulse beetle", "storage"),
        "Mixing lentil seed with rhizobium biofertiliser just before sowing, in the shade, helps the roots fix nitrogen "
        "from the air so the crop needs little urea. Harvest when most pods have turned brown, in the morning to limit "
        "shattering, and dry the plants and seed well in the sun. The pulse beetle lays eggs on stored lentils and its "
        "grubs hollow out the seeds, so store only well-dried seed in airtight containers filled to the top and check "
        "it regularly.",
        "মসুরে জীবাণু সার, ফসল তোলা ও ডাল পোকা থেকে রক্ষা",
        "বোনার ঠিক আগে ছায়ায় মসুর বীজের সাথে জীবাণু সার মিশিয়ে নিলে গাছ বাতাস থেকে নাইট্রোজেন নেয়, ইউরিয়া খুব কম লাগে। "
        "বেশিরভাগ ফল বাদামি হলে সকালে কাটুন, ভালো করে শুকান, আর ডাল পোকার হাত থেকে বাঁচাতে শুকনো মসুর বায়ুরোধী পাত্রে "
        "কানায় কানায় ভরে রাখুন।",
    ),
    # Cross-cutting
    _guide(
        "DAE-PEST-SAFE-01", "Buying, spraying and disposing of pesticides safely",
        "Department of Agricultural Extension (DAE) and FAO", (),
        ("pesticide safety", "protective clothing", "container disposal", "poisoning first aid"),
        "Buy pesticides only from licensed dealers, check the registration number and expiry date on the label, and keep "
        "them in the original labelled container, locked away from children, food and animal feed. While mixing and "
        "spraying wear gloves, a mask, long sleeves and boots, do not eat, drink or smoke, spray with the wind behind "
        "you and not on windy days, and wash yourself and your clothes afterwards. Never wash sprayers or containers in "
        "ponds or canals; rinse empty containers, puncture them and bury them away from water instead of reusing them. "
        "If someone feels dizzy, vomits, sweats heavily or drools after spraying, take them to the nearest hospital at "
        "once with the pesticide label.",
        "বালাইনাশক নিরাপদে কেনা, স্প্রে করা ও বিষক্রিয়ায় করণীয়",
        "লাইসেন্স করা দোকান থেকে নিবন্ধন নম্বর আর মেয়াদ দেখে বালাইনাশক কিনুন, আর স্প্রের সময় হাতমোজা, মাস্ক, লম্বা হাতার জামা "
        "আর বুট পরুন, বাতাসের উল্টো দিকে স্প্রে করবেন না, স্প্রের সময় কিছু খাবেন না বা বিড়ি-সিগারেট টানবেন না। খালি বোতল "
        "পুকুরে ধোবেন না, ফুটো করে পানি থেকে দূরে পুঁতে ফেলুন, আর স্প্রের পর কারও মাথা ঘোরা, বমি বা মুখে লালা এলে সাথে সাথে "
        "বোতল বা লেবেলসহ হাসপাতালে নিন।",
    ),
    _guide(
        "DAE-PHI-01", "Pre-harvest intervals for vegetables picked every few days", "DAE Plant Protection Wing",
        VEGETABLES, ("pre-harvest interval", "pesticide residue", "spray record"),
        "The pre-harvest interval is the minimum number of days between the last spray and the next harvest, printed on "
        "every registered pesticide label; produce picked sooner carries harmful residues. For brinjal, chilli, tomato, "
        "beans and other vegetables picked every few days, pick all marketable fruit first, spray right after the "
        "picking, and do not pick again until the interval has passed. Keep a simple spray record of date, product and "
        "dose for each plot, and prefer biopesticides or products with short intervals on crops near harvest.",
        "স্প্রের পর ফসল তোলার অপেক্ষার সময় (পিএইচআই)",
        "শেষ স্প্রে থেকে ফসল তোলা পর্যন্ত কত দিন অপেক্ষা করতে হবে তা প্রতিটা বালাইনাশকের লেবেলে লেখা থাকে, আগে তুললে সবজিতে "
        "বিষ থেকে যায়। বেগুন, মরিচ, টমেটো বা শিমের মতো ঘনঘন তোলা সবজিতে আগে বাজারের সব সবজি তুলে তারপর স্প্রে করুন, লেবেলের "
        "দিন পার না হওয়া পর্যন্ত আর তুলবেন না, আর কোন জমিতে কবে কী দিলেন খাতায় লিখে রাখুন।",
    ),
    _guide(
        "DAE-IPM-01", "Integrated pest management (IPM)", "Department of Agricultural Extension (DAE) and FAO", (),
        ("integrated pest management", "natural enemies", "economic threshold", "farmer field school"),
        "Integrated pest management means growing a healthy crop and using several cheap methods before reaching for "
        "chemicals: resistant varieties, clean seed, balanced fertiliser, timely sowing and crop rotation. Walk the "
        "field every week, learn to tell pests from the spiders, lady beetles, dragonflies and wasps that eat them, and "
        "use light traps, pheromone traps, sticky traps and bird perches. Spray only when pests pass the level the "
        "sub-assistant agriculture officer advises, choose a registered product that spares natural enemies, and never "
        "mix several pesticides together. DAE farmer field schools teach these methods in the field.",
        "সমন্বিত বালাই ব্যবস্থাপনা (আইপিএম)",
        "সমন্বিত বালাই ব্যবস্থাপনা মানে রাসায়নিকের আগে সুস্থ ফসল, ভালো বীজ, সুষম সার, আলোর ফাঁদ, ফেরোমন ফাঁদ আর পাখি বসার "
        "ডাল দিয়ে পোকা দমন, আর মাকড়সা, লেডিবার্ড বিটল আর গঙ্গাফড়িংয়ের মতো উপকারী পোকা বাঁচিয়ে রাখা। প্রতি সপ্তাহে খেত ঘুরে "
        "দেখুন, ক্ষতি উপসহকারী কৃষি কর্মকর্তার বলা সীমা ছাড়ালে তবেই অনুমোদিত কীটনাশক দিন, আর কয়েকটা ওষুধ মিশিয়ে স্প্রে "
        "করবেন না।",
    ),
    _guide(
        "FFWC-FLOOD-PREP-01", "Preparing crops, seed and livestock for a forecast flood",
        "Flood Forecasting and Warning Centre (FFWC), BWDB, and Department of Agricultural Extension (DAE)", (),
        ("flood forecast", "flood preparation", "seed protection", "livestock"),
        "The Flood Forecasting and Warning Centre of the Bangladesh Water Development Board issues daily river forecasts "
        "and flood warnings in the monsoon, and warnings can be heard free on 1090. When a flood is forecast, harvest any "
        "crop that is nearly ripe, move seed, fertiliser, harvested grain and fodder to high, dry places, raise a "
        "seedbed on high land or prepare floating seedbeds, and move livestock to raised ground. After the water drains, "
        "replant with seedlings from community seedbeds or split tillers, and ask the upazila agriculture office about "
        "rehabilitation seed and fertiliser support.",
        "বন্যার পূর্বাভাস পেলে ফসল, বীজ ও গবাদিপশু রক্ষা",
        "বর্ষায় বন্যা পূর্বাভাস ও সতর্কীকরণ কেন্দ্র প্রতিদিন নদীর পানির পূর্বাভাস দেয়, আর ১০৯০ নম্বরে বিনা খরচে সতর্কবার্তা "
        "শোনা যায়। বন্যার খবর পেলে প্রায় পাকা ফসল কেটে ফেলুন, বীজ, সার, ধান আর গোখাদ্য উঁচু শুকনো জায়গায় সরান, উঁচু জমিতে "
        "বীজতলা করুন, আর গরু-ছাগল উঁচু জায়গায় নিন।",
    ),
    _guide(
        "BMD-CYCLONE-01", "Cyclone warnings, crop protection and salt-affected land",
        "Bangladesh Meteorological Department (BMD) and Department of Agricultural Extension (DAE)", (),
        ("cyclone signal", "early harvest", "storm surge", "salinity"),
        "The Bangladesh Meteorological Department issues cyclone warnings with numbered signals, and Cyclone "
        "Preparedness Programme volunteers carry them to villages with flags and megaphones. When a cyclone is forecast, "
        "harvest rice and other crops that are about 80% ripe, store seed, fertiliser and harvested grain in raised, "
        "covered places, and move people and livestock to cyclone shelters. After a storm surge, drain the salt water "
        "quickly and flush the land with rain or fresh water before replanting, and in salt-affected coastal fields "
        "grow the salt-tolerant rice varieties released by BRRI.",
        "ঘূর্ণিঝড়ের সতর্কসংকেত পেলে ফসল রক্ষা ও লবণাক্ত জমি",
        "আবহাওয়া অধিদপ্তর ঘূর্ণিঝড়ের সংকেত দিলে আর সিপিপির স্বেচ্ছাসেবকরা মাইকিং করলে আশি ভাগ পাকা ধান আর অন্য ফসল কেটে "
        "ফেলুন, বীজ, সার আর ধান উঁচু ঢাকা জায়গায় রাখুন, মানুষ আর গরু-ছাগল আশ্রয়কেন্দ্রে নিন। জলোচ্ছ্বাসে লোনা পানি ঢুকলে "
        "তাড়াতাড়ি পানি বের করে বৃষ্টি বা মিঠা পানিতে জমি ধুয়ে নিন, আর লবণাক্ত জমিতে ব্রির লবণসহিষ্ণু ধান লাগান।",
    ),
    _guide(
        "BMD-HEAT-01", "Protecting rice, vegetables and livestock in a heatwave",
        "Bangladesh Meteorological Department (BMD), BRRI and Department of Agricultural Extension (DAE)", (),
        ("heatwave", "heat stress", "flowering", "irrigation timing"),
        "BMD declares a heatwave when the maximum temperature reaches 36 C or more and grades it mild, moderate, severe "
        "or very severe as it climbs; from 40 C it is severe. Rice at flowering is the most sensitive: temperatures above about 35 C during flowering leave "
        "many empty grains, so BRRI advises keeping a few centimetres of standing water in the field during a heatwave. "
        "Irrigate vegetables in the early morning or evening, mulch with straw to keep the soil cool and moist, avoid "
        "spraying in the midday heat, and give livestock shade and plenty of water.",
        "তাপপ্রবাহে ধান, সবজি আর গবাদিপশু রক্ষা",
        "দিনের সবচেয়ে বেশি তাপমাত্রা ৩৬ ডিগ্রি বা তার বেশি হলে আবহাওয়া অধিদপ্তর তাপপ্রবাহ ঘোষণা করে, আর ধানে ফুল আসার সময় ৩৫ ডিগ্রির বেশি "
        "গরমে ধান চিটা হয়, তাই তখন জমিতে কয়েক সেন্টিমিটার পানি ধরে রাখুন। সবজিতে সকালে বা সন্ধ্যায় সেচ দিন, খড় দিয়ে মাটি "
        "ঢেকে রাখুন, দুপুরের রোদে স্প্রে করবেন না, আর গরু-ছাগলকে ছায়া আর বেশি পানি দিন।",
    ),
    _guide(
        "BMD-COLD-01", "Protecting Boro seedbeds and crops in a cold wave and fog",
        "Bangladesh Meteorological Department (BMD), BRRI and Department of Agricultural Extension (DAE)", (),
        ("cold wave", "seedbed protection", "fog", "disease watch"),
        "BMD declares a cold wave when the minimum temperature falls to 10 C or below, and long spells of cold and fog "
        "damage Boro seedlings, which turn yellow and die. Cover Boro seedbeds with clear polythene from evening until "
        "the next morning, keep a thin layer of water in the seedbed at night and drain it in the morning, and delay "
        "transplanting until the cold eases. Fog also brings potato late blight, mustard aphids and lentil Stemphylium "
        "blight, so watch those crops closely, and keep livestock warm and dry with sacking at night.",
        "শৈত্যপ্রবাহ ও কুয়াশায় বোরো বীজতলা আর ফসল রক্ষা",
        "রাতের সবচেয়ে কম তাপমাত্রা ১০ ডিগ্রি বা তার নিচে নামলে শৈত্যপ্রবাহ ধরা হয়, তখন ঠান্ডায় বোরোর চারা হলুদ হয়ে মরে যেতে পারে, তাই সন্ধ্যা "
        "থেকে সকাল পর্যন্ত বীজতলা স্বচ্ছ পলিথিনে ঢেকে রাখুন, রাতে বীজতলায় পানি রেখে সকালে বের করে দিন। কুয়াশায় আলুর নাবি "
        "ধসা, সরিষার জাব পোকা আর মসুরের রোগ বাড়ে, তাই এসব খেতে কড়া নজর রাখুন।",
    ),
    _guide(
        "DAM-MARKET-01", "Checking market prices, grading and selling as a group",
        "Department of Agricultural Marketing (DAM)", (),
        ("market prices", "grading", "group marketing", "cooperatives"),
        "The Department of Agricultural Marketing collects wholesale and retail prices of crops from markets across the "
        "country every day and publishes them on its website, and district and upazila marketing officers can tell "
        "farmers the current prices. Check the price in nearby and Dhaka markets before selling, and sort, grade and "
        "clean the produce, because graded lots fetch better prices. Farmers who sell together through a group or "
        "cooperative can bargain better, fill a truck at lower cost per kg and reach wholesale buyers directly.",
        "বাজারদর জানা, গ্রেডিং ও দল বেঁধে বিক্রি",
        "কৃষি বিপণন অধিদপ্তর প্রতিদিন সারা দেশের বাজারের পাইকারি আর খুচরা দাম সংগ্রহ করে ওয়েবসাইটে দেয়, আর জেলা ও উপজেলার "
        "বাজার কর্মকর্তার কাছে আজকের দাম জানা যায়। বিক্রির আগে কাছের আর ঢাকার বাজারের দাম জেনে নিন, ফসল বাছাই আর গ্রেড করে "
        "বিক্রি করুন, আর দল বা সমবায় সমিতি করে একসাথে বেচলে দাম বেশি আর পরিবহন খরচ কম পড়ে।",
    ),
    _guide(
        "BB-AGRICREDIT-01", "Agricultural credit basics: bank accounts, crop loans and avoiding dadon",
        "Bangladesh Bank Agricultural Credit Department", (),
        ("agricultural credit", "crop loan", "sharecroppers", "Tk 10 account"),
        "Each financial year Bangladesh Bank sets an agricultural and rural credit policy that requires banks to lend "
        "part of their portfolio to farming, including to small and marginal farmers and sharecroppers, through their "
        "branches or partner microfinance institutions. Farmers can open a bank account with only Tk 10, which lets them "
        "receive loans and government support directly. Crop loans are set per acre for each crop and are meant to be "
        "repaid after harvest; ask at the nearest bank branch, Bangladesh Krishi Bank or, in the Rajshahi and Rangpur "
        "divisions, Rajshahi Krishi Unnayan Bank, and avoid dadon advances from traders and moneylenders, which tie "
        "the crop to a low price or carry very high interest.",
        "কৃষি ঋণের মূল কথা: ১০ টাকার হিসাব ও দাদন এড়ানো",
        "বাংলাদেশ ব্যাংকের কৃষি ঋণ নীতিমালা অনুযায়ী ব্যাংকগুলোকে ছোট ও প্রান্তিক কৃষক আর বর্গাচাষিদেরও কৃষি ঋণ দিতে হয়, আর "
        "মাত্র ১০ টাকায় কৃষক ব্যাংক হিসাব খুলতে পারেন। ফসল ঋণ ফসল তোলার পর শোধ করা যায়, তাই কাছের ব্যাংক শাখা, কৃষি ব্যাংক "
        "বা রাজশাহী ও রংপুর বিভাগে রাকাবে খোঁজ নিন, আর দাদন বা মহাজনের চড়া সুদের টাকা এড়িয়ে চলুন।",
    ),
    _guide(
        "AIS-HELPLINE-01", "Krishi Call Centre 16123 and other helplines", "Agriculture Information Service (AIS)", (),
        ("helpline", "Krishi Call Centre", "disaster warning", "extension contacts"),
        "Farmers can call the Krishi Call Centre on 16123 from any mobile phone to ask agriculture, livestock and "
        "fisheries experts about crop problems, fertiliser, pests and diseases. Weather, flood and cyclone warnings can "
        "be heard free by calling 1090. The sub-assistant agriculture officer posted to each union and the upazila "
        "agriculture office give free advice in the field, and in any life-threatening emergency, including pesticide "
        "poisoning, call 999.",
        "কৃষি কল সেন্টার ১৬১২৩ আর অন্য দরকারি নম্বর",
        "ফসলের রোগ, পোকা, সার বা গবাদিপশু আর মাছের যেকোনো সমস্যায় মোবাইল থেকে কৃষি কল সেন্টারের ১৬১২৩ নম্বরে ফোন করে "
        "বিশেষজ্ঞের পরামর্শ নিন। আবহাওয়া, বন্যা আর ঘূর্ণিঝড়ের সতর্কবার্তা বিনা খরচে ১০৯০ নম্বরে শোনা যায়, ইউনিয়নের উপসহকারী "
        "কৃষি কর্মকর্তা আর উপজেলা কৃষি অফিস বিনা পয়সায় পরামর্শ দেন, আর বিষক্রিয়ার মতো জরুরি বিপদে ৯৯৯ এ ফোন করুন।",
    ),
    _guide(
        "DAE-RAT-01", "Rat control as a village campaign", DAE, (),
        ("rat control", "community action", "traps", "stored grain"),
        "Rats cut rice and wheat tillers and panicles, dig through bunds and eat stored grain, and DAE runs a national "
        "rat control campaign each year to get whole villages to act together, since rats simply move from one farm to "
        "the next. Keep bunds narrow and free of weeds, block or dig out burrows, set bamboo or wire traps along "
        "runways, and store grain in rat-proof containers. Use rat poison baits only as the agriculture office advises, "
        "placed in covered bait stations out of reach of children, poultry and pets.",
        "ইঁদুর দমন: সবাই মিলে একসাথে",
        "ইঁদুর ধান আর গমের কুশি ও শীষ কেটে, আইল ফুটো করে আর গোলার ধান খেয়ে বড় ক্ষতি করে, এক খেত থেকে আরেক খেতে চলে যায় "
        "বলে পাড়ার সবাই মিলে একসাথে দমন করতে হয়। আইল সরু আর পরিষ্কার রাখুন, গর্ত খুঁড়ে বা বন্ধ করে দিন, বাঁশের ফাঁদ পাতুন, "
        "আর বিষটোপ কৃষি অফিসের পরামর্শে ঢাকা জায়গায় দিন যাতে শিশু আর হাঁস-মুরগির নাগালে না থাকে।",
    ),
    _guide(
        "DAE-SOIL-01", "Soil testing, balanced fertiliser and organic matter",
        "Department of Agricultural Extension (DAE) and Soil Resource Development Institute (SRDI)", (),
        ("soil testing", "balanced fertiliser", "compost", "green manure"),
        "Many Bangladesh soils are low in organic matter and some also lack sulphur, zinc or boron, so fertiliser should "
        "follow a soil test rather than habit. SRDI's soil testing laboratories and mobile soil testing labs analyse "
        "farmers' samples and give fertiliser recommendations, and the upazila agriculture office can explain the dose "
        "for each crop. Build up the soil with cow dung, compost or vermicompost, and grow dhaincha as green manure "
        "before Aman to add organic matter and nitrogen.",
        "মাটি পরীক্ষা করে সুষম সার আর জৈব সার",
        "আমাদের অনেক মাটিতে জৈব পদার্থ কম, কোথাও কোথাও গন্ধক, দস্তা বা বোরনেরও ঘাটতি আছে, তাই অভ্যাসে নয়, মাটি পরীক্ষা করে সার "
        "দিন। এসআরডিআইর মাটি পরীক্ষাগার বা ভ্রাম্যমাণ ল্যাবে মাটি পরীক্ষা করান, আর গোবর, কম্পোস্ট বা কেঁচো সার দিন ও আমনের "
        "আগে ধৈঞ্চা চাষ করে সবুজ সার হিসেবে মাটিতে মিশিয়ে দিন।",
    ),
    _guide(
        "BARI-VEG-FERT-01", "Raised beds, fertiliser and irrigation for brinjal, chilli and tomato", BARI, VEGETABLES,
        ("raised beds", "fertiliser", "furrow irrigation", "mulching"),
        "Grow brinjal, chilli and tomato on raised beds with drains between them, because standing water for even a day "
        "or two kills the roots. Mix well-rotted cow dung or compost and the TSP with part of the potash into the soil "
        "before planting, and top-dress urea and the remaining potash in several instalments as the plants grow and "
        "start to fruit. Irrigate along the furrows rather than flooding the beds, mulch with straw to save moisture and "
        "suppress weeds, and stake tomato plants to keep the fruit off the soil.",
        "বেগুন, মরিচ ও টমেটোতে সার, সেচ আর উঁচু বেড",
        "বেগুন, মরিচ আর টমেটো নালাসহ উঁচু বেডে লাগান, এক-দুই দিন পানি জমলেই শিকড় পচে গাছ মরে যায়। লাগানোর আগে পচা গোবর বা "
        "কম্পোস্ট, টিএসপি আর কিছু পটাশ মাটিতে মিশিয়ে দিন, ইউরিয়া আর বাকি পটাশ কয়েক কিস্তিতে উপরি দিন, নালা দিয়ে সেচ দিন, খড় "
        "দিয়ে মাটি ঢেকে রাখুন আর টমেটো গাছে খুঁটি দিন।",
    ),
)

# What retrieval indexes: the original 18 passages first (their order is the dialect retriever's), then the guides.
LIBRARY_DOCS: tuple[KnowledgeDoc, ...] = KNOWLEDGE_DOCS + FIELD_GUIDES

GRAPH_RULES: tuple[GraphRule, ...] = (
    GraphRule("RULE-POT-STORE", "Store potatoes at 48-50 F / 92-95% RH after curing", "storage", ALL_POTATO,
              "Cure 10-14 days, then hold 9-10 C and 92-95% RH; ventilate to keep CO2 under 3,000 ppm.",
              ("BARI-POT-STORE-01", "BARI-POT-STORE-02")),
    GraphRule("RULE-POT-BLIGHT", "Late blight spray trigger", "pathology", ALL_POTATO,
              "Night 10-20 C with RH > 90% for 11 h: mancozeb 2 g/L every 7 days; 7-day PHI.", ("DAE-BLIGHT-01",)),
    GraphRule("RULE-CHILI-COOL", "Pre-cool chili to 7-10 C within 4 h", "storage", (Crop.GREEN_CHILI.value,),
              "7-10 C, 90-95% RH, perforated bags; chilling injury below 7 C.", ("BARI-CHILI-01", "BAU-MAP-01")),
    GraphRule("RULE-CHILI-ANTHRACNOSE", "Anthracnose watch at 25-30 C humid weather", "pathology", (Crop.GREEN_CHILI.value,),
              "Grade out spotted fruit; registered fungicide at label dose.", ("BARI-CHILI-01",)),
    GraphRule("RULE-BRINJAL-CHILL", "Hold brinjal at 10-12 C, never below 10 C", "storage", (Crop.BRINJAL.value,),
              "10-12 C and 90-95% RH for 1-2 weeks.", ("BARI-BRINJAL-01", "BAU-MAP-01")),
    GraphRule("RULE-BORO-80PCT", "Harvest haor Boro at 80% maturity", "harvest", (Crop.BORO_RICE.value,),
              "Harvest at 80% ripeness; dry to 12-14% moisture within 24 h.", ("BRRI-BORO-01", "FFWC-HAOR-01")),
    GraphRule("RULE-SAFETY-BANNED", "No formalin, carbide or deregistered pesticides", "safety", (),
              "Formalin, calcium carbide, lead chromate and POP pesticides are prohibited.", ("DAE-SAFE-01",)),
    GraphRule("RULE-MARKET-FLOOR", "Do not sell below production cost when storage pays", "market", ALL_POTATO,
              "Below Tk 15/kg with open quota and dPi > 0: store and borrow against the warehouse receipt.",
              ("DAM-POT-PRICE-01", "BCSA-QUOTA-01", "BB-WHR-01")),
)
