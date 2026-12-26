import { ArrowLeft, ArrowRight, Copy as CopyIcon, LoaderCircle, Snowflake, Warehouse, Zap } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { api, type ChamberTelemetry, type Crop, type QuotaFacility, type ShelfLifeResult, type StorageReservation } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { navigate, replace } from "../lib/router";
import { refreshQuota, setState, useAppState, type Lang } from "../state/store";
import { Bar, SelectField } from "../story/parts";
import { cropName, placeName, plainCrop, storeName } from "../story/words";
import { numberOf, useAct, useSeat } from "./desk";
import { Actions, Amount, Box, Chips, Detail, Facts, Group, LoadFailed, Loading, Main, Note, NotYet, Pill, ProblemNote, Quiet, Row, Second, Split, Text, TextField } from "./kit";
import { endPractices, PracticeCheck } from "./practice";
import { SALE } from "./sale";
import { aKilo, dateOf, money, percent, tonnes } from "./say";
import { Page, Shell } from "./Shell";

// Three.js loads only when someone opens the 3D view.
const ColdStorage3DTwin = lazy(() => import("../components/ColdStorage3DTwin").then((m) => ({ default: m.ColdStorage3DTwin })));

const COPY = {
  en: {
    title: "Your store today", safeAll: (n: number) => `All ${n} chambers are safe`, safeMore: (t: string) => `The warmest is ${t}. Safe is 8.9 to 10 °C. These readings are simulated.`, badSome: (n: number, of: number) => `${n} of ${of} chambers need${n === 1 ? "s" : ""} a look`,
    chambers: "Chambers", chamber: (n: string) => `Chamber ${n}`, load: (crop: string, t: string) => `${crop}, ${t}`, safe: "safe", warm: "too warm", cold: "too cold", dry: "too dry", damp: "too damp", check: "needs a look", all: "All chambers",
    drill: "Practise a power cut", drillMore: "No real power is cut, but everyone’s demo changes", temp: "Temperature", rh: "Humidity", co2: "Carbon dioxide", rot: "Risk of rot", power: "Power", source: { GRID: "From the grid", DIESEL_GENERATOR: "From the generator", OUTAGE: "No power" },
    simulated: "Simulated for the demo. No sensor is connected.", keep: (crop: string, days: string) => `${crop} here keep about ${days} days`, keepWords: { potato: "Potatoes", other: "Crops" }, keepMore: (t: string, rh: string, pct: string) => `An estimate for grade A at ${t} and ${rh} humidity. About ${pct} may spoil.`, another: "Check another crop", view3d: "See this chamber in 3D",
    open: (t: string) => `${t} still open for farmers`, booked: (b: string, of: string, price: string) => `${b} of ${of} is booked. ${price} for the season.`, book: "Book space for farmers", others: "See stores with space", othersMore: (d: string) => `Within 60 km of ${d}`, noOpen: "Full",
    who: "Who needs space?", group: "Farmer group ID", groupBad: "Use 3 to 40 letters, numbers and dashes.", tons: "Tonnes", tonsHint: "1 to 50 t in one booking.", tonsBad: "Enter a number from 1 to 50.", farmers: "Farmers in the group", farmersHint: "At most 10 t for each farmer.", farmersBad: "Enter a number from 1 to 500.", tooFew: (n: string) => `That is more than 10 t each. This much needs at least ${n} farmers.`, price: "See the price",
    q: (t: string, n: string) => `Book ${t} for ${n} farmers?`, total: "Total for the season", groupRow: "Farmer group", storage: "Storage", handling: "Handling", each: "Each farmer pays", last: "Last day", demo: "A demo amount. No money is taken when you book.", final: "Once booked, you cannot cancel here.", only: (t: string) => `Only ${t} is open`, onlyMore: "That much is booked. The rest is not.", go: (t: string) => `Book ${t}`,
    done: (t: string) => `${t} is booked`, part: (got: string, of: string) => `${got} of your ${of} is booked`, partMore: (t: string) => `There was no space for the other ${t}.`, save: "Save this number now. The app cannot show it again.", saveMore: "Write it in your register too. The group can show it to a bank when asking for a loan.", receipt: "Storage receipt", bags: "50 kg bags", still: "Still open for farmers", copy: "Copy the number", copied: "Copied", noCopy: "This browser cannot copy. Write the number down.", saved: "I have saved it. Go back",
    none: "No space was booked", noneMore: (s: string) => `All of the farmers’ space at ${s} is taken. You have paid nothing.`,
    practice: "Practice, not a real power cut", out: (n: number, of: number) => (n === of ? `Practice: power is out in all ${of} chambers` : `Practice: power is out in ${n} of ${of} chambers`), outMore: "In this practice the generator has failed too, and the stock is getting warmer.", genOn: "Practice: the generator is running", genMore: "In this practice the grid has failed, and the generator keeps the chambers cold.",
    doThese: "In a real power cut, do these", steps: ["Call a technician to start the generator by hand", "Keep every door shut", "Phone the farmers who store here"], ask: (s: string, t: string) => `Ask ${s} for space. It has ${t} open and power.`, oneOf: (n: number) => `One of the ${n} chambers`, sick: (rh: string, rot: string) => `${rh} humidity, ${rot} risk of rot`, end: "End the practice", endMore: "This ends every practice running in the demo, for everyone.", backStore: "Back to your store", seeSteps: "See what to do",
    keepQ: "How long will it keep?", crop: "Crop", grade: "Grade", tempIn: "Temperature, °C", rhIn: "Humidity, %", tempBad: "Enter a number from −5 to 50.", rhBad: "Enter a number from 5 to 100.", work: "Work it out", days: (d: string) => `About ${d} days`, spoil: (pct: string) => `About ${pct} may spoil by then. This is an estimate.`, chill: "This is too cold for the crop. It may be damaged.",
    stores: "Stores with space", storesMore: "Space still open for farmers. Choose a store to see it.", mine: "Yours",
  },
  bn: {
    title: "আজ আপনার হিমাগার", safeAll: (n: number) => `${num(n, "bn")}টি চেম্বারই নিরাপদ`, safeMore: (t: string) => `সবচেয়ে গরমটি ${t}। নিরাপদ মাত্রা ৮.৯ থেকে ১০ °সে। মাপগুলো ডেমোর জন্য বানানো।`, badSome: (n: number, of: number) => `${num(of, "bn")}টির মধ্যে ${num(n, "bn")}টি চেম্বার দেখা দরকার`,
    chambers: "চেম্বার", chamber: (n: string) => `চেম্বার ${n}`, load: (crop: string, t: string) => `${crop}, ${t}`, safe: "নিরাপদ", warm: "বেশি গরম", cold: "বেশি ঠান্ডা", dry: "বেশি শুকনো", damp: "বেশি ভেজা", check: "দেখা দরকার", all: "সব চেম্বার",
    drill: "বিদ্যুৎ চলে যাওয়ার মহড়া দিন", drillMore: "আসলে বিদ্যুৎ যাবে না, তবে সবার ডেমো বদলে যাবে", temp: "তাপমাত্রা", rh: "আর্দ্রতা", co2: "কার্বন ডাই-অক্সাইড", rot: "পচনের ঝুঁকি", power: "বিদ্যুৎ", source: { GRID: "গ্রিড থেকে", DIESEL_GENERATOR: "জেনারেটর থেকে", OUTAGE: "বিদ্যুৎ নেই" },
    simulated: "মাপগুলো ডেমোর জন্য বানানো। কোনো সেন্সর লাগানো নেই।", keep: (crop: string, days: string) => `এখানে ${crop} প্রায় ${days} দিন ভালো থাকবে`, keepWords: { potato: "আলু", other: "ফসল" }, keepMore: (t: string, rh: string, pct: string) => `‘এ’ গ্রেড, ${t} আর ${rh} আর্দ্রতার আনুমানিক হিসাব। প্রায় ${pct} নষ্ট হতে পারে।`, another: "অন্য ফসলের হিসাব দেখুন", view3d: "চেম্বারটি ত্রিমাত্রিক ছবিতে দেখুন",
    open: (t: string) => `কৃষকের জন্য এখনো ${t} খালি`, booked: (b: string, of: string, price: string) => `${of.replace(/ টন$/, "")}-এর মধ্যে ${b} বুক হয়েছে। মৌসুমের ভাড়া ${price}।`, book: "কৃষকের জন্য জায়গা বুক করুন", others: "কোথায় জায়গা আছে দেখুন", othersMore: (d: string) => `${d} থেকে ৬০ কিমির মধ্যে`, noOpen: "ভরা",
    who: "কার জায়গা দরকার?", group: "কৃষক দলের আইডি", groupBad: "৩ থেকে ৪০টি ইংরেজি অক্ষর, সংখ্যা বা ড্যাশ দিন।", tons: "কত টন", tonsHint: "একবারে ১ থেকে ৫০ টন।", tonsBad: "১ থেকে ৫০-এর মধ্যে একটি সংখ্যা দিন।", farmers: "দলে কতজন কৃষক", farmersHint: "কৃষকপ্রতি সর্বোচ্চ ১০ টন।", farmersBad: "১ থেকে ৫০০-এর মধ্যে একটি সংখ্যা দিন।", tooFew: (n: string) => `জনপ্রতি ১০ টনের বেশি হয়ে যাচ্ছে। এত জায়গার জন্য অন্তত ${n} জন কৃষক লাগবে।`, price: "ভাড়া দেখুন",
    q: (t: string, n: string) => `${n} জন কৃষকের জন্য ${t} বুক করবেন?`, total: "পুরো মৌসুমের মোট ভাড়া", groupRow: "কৃষক দল", storage: "রাখার ভাড়া", handling: "ওঠানো-নামানো", each: "প্রতি কৃষক দেবেন", last: "শেষ তারিখ", demo: "ডেমোর হিসাব। বুক করলে কোনো টাকা কাটা হয় না।", final: "একবার বুক করলে আর বাতিল করা যায় না।", only: (t: string) => `মাত্র ${t} খালি আছে`, onlyMore: "ততটুকুই বুক হবে, বাকিটা হবে না।", go: (t: string) => `${t} বুক করুন`,
    done: (t: string) => `${t} বুক হয়েছে`, part: (got: string, of: string) => `${of}ের মধ্যে ${got} বুক হয়েছে`, partMore: (t: string) => `বাকি ${t}ের জায়গা হয়নি।`, save: "নম্বরটি এখনই রেখে দিন। অ্যাপে এটি আর দেখা যাবে না।", saveMore: "খাতায়ও লিখে রাখুন। ঋণ চাইতে দলটি ব্যাংকে এটি দেখাতে পারবে।", receipt: "হিমাগারের রসিদ", bags: "৫০ কেজির বস্তা", still: "কৃষকের জন্য এখনো খালি", copy: "নম্বরটি কপি করুন", copied: "কপি হয়েছে", noCopy: "এই ব্রাউজারে কপি করা যায় না। নম্বরটি লিখে নিন।", saved: "লিখে রেখেছি, ফিরে যাই",
    none: "জায়গা বুক হয়নি", noneMore: (s: string) => `${s.replace(/স্টোরেজ$/, "স্টোরেজে").replace(/হিমাগার$/, "হিমাগারে")} কৃষকদের সব জায়গা ভরে গেছে। আপনার কোনো টাকা খরচ হয়নি।`,
    practice: "মহড়া চলছে, আসলে বিদ্যুৎ যায়নি", out: (n: number, of: number) => (n === of ? `মহড়া: ${num(of, "bn")}টি চেম্বারেই বিদ্যুৎ নেই` : `মহড়া: ${num(of, "bn")}টির মধ্যে ${num(n, "bn")}টি চেম্বারে বিদ্যুৎ নেই`), outMore: "এই মহড়ায় জেনারেটরও চলছে না, মালও গরম হচ্ছে।", genOn: "মহড়া: জেনারেটর চলছে", genMore: "এই মহড়ায় গ্রিডের বিদ্যুৎ নেই, জেনারেটর চেম্বার ঠান্ডা রাখছে।",
    doThese: "সত্যিই বিদ্যুৎ গেলে যা করবেন", steps: ["জেনারেটর হাতে চালু করতে মিস্ত্রিকে ডাকুন", "সব দরজা বন্ধ রাখুন", "যাঁদের মাল আছে, সেই কৃষকদের ফোন করুন"], ask: (s: string, t: string) => `${s.replace(/স্টোরেজ$/, "স্টোরেজে").replace(/হিমাগার$/, "হিমাগারে")} জায়গা চান। সেখানে ${t} খালি, বিদ্যুৎও আছে।`, oneOf: (n: number) => `${num(n, "bn")}টি চেম্বারের একটি`, sick: (rh: string, rot: string) => `আর্দ্রতা ${rh}, পচনের ঝুঁকি ${rot}`, end: "মহড়া শেষ করুন", endMore: "এতে ডেমোতে চলা সবার সব মহড়া শেষ হবে।", backStore: "আপনার হিমাগারে ফিরুন", seeSteps: "কী করবেন, দেখুন",
    keepQ: "কত দিন ভালো থাকবে?", crop: "ফসল", grade: "গ্রেড", tempIn: "তাপমাত্রা, °সে", rhIn: "আর্দ্রতা, %", tempBad: "−৫ থেকে ৫০-এর মধ্যে একটি সংখ্যা দিন।", rhBad: "৫ থেকে ১০০-এর মধ্যে একটি সংখ্যা দিন।", work: "হিসাব করুন", days: (d: string) => `প্রায় ${d} দিন`, spoil: (pct: string) => `ততদিনে প্রায় ${pct} নষ্ট হতে পারে। এটি আনুমানিক হিসাব।`, chill: "এই ফসলের জন্য এটি বেশি ঠান্ডা। ক্ষতি হতে পারে।",
    stores: "যেসব হিমাগারে জায়গা আছে", storesMore: "কৃষকের জন্য এখনো খালি জায়গা। দেখতে একটি হিমাগার বেছে নিন।", mine: "আপনার",
  },
};
type Copy = (typeof COPY)["en"];
const HOME = "/os/store";
/** The four districts with a cold store in the demo (coldchain_iot_mcp._FACILITY_SEED). */
const DISTRICTS = ["Bogura", "Munshiganj", "Rangpur", "Thakurgaon"];
const TERM_DAYS = 210;   // STORAGE_TERM_DAYS in the same file; the receipt carries the real last day
const CROPS: Crop[] = ["Cardinal Potato", "Diamant Potato", "Green Chili", "Brinjal", "Boro Rice"];
const degrees = (t: number, lang: Lang) => `${num(t, lang, 1)} ${lang === "bn" ? "°সে" : "°C"}`;
const numberIn = (chamberId: string, lang: Lang) => num(Number(chamberId.slice(3)), lang);
const whole = (t: number, lang: Lang) => tonnes(Math.round(t), lang);

const heat = (t: ChamberTelemetry, c: Copy) => (t.temperature_c > 10 ? c.warm : t.temperature_c < 8.9 ? c.cold : c.safe);
const damp = (t: ChamberTelemetry, c: Copy) => (t.relative_humidity_pct > 95 ? c.damp : t.relative_humidity_pct < 92 ? c.dry : c.safe);
const isSafe = (t: ChamberTelemetry) => t.power_source !== "OUTAGE" && t.alerts.length === 0;
const stateOf = (t: ChamberTelemetry, c: Copy) => (isSafe(t) ? c.safe : heat(t, c) !== c.safe ? heat(t, c) : damp(t, c) !== c.safe ? damp(t, c) : c.check);

/** The cold store's page: are the chambers safe, is there space for farmers, and what to do when the power goes. */
export default function Store({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const lang = useAppState((s) => s.lang);
  const seat = useSeat("storage");
  const focus = useAppState((s) => s.focusChamber);
  const home = DISTRICTS.includes(seat.district) ? seat.district : focus.district;
  const [stores, setStores] = useState<QuotaFacility[] | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [rows, setRows] = useState<ChamberTelemetry[] | null>(null);
  const [failed, setFailed] = useState(false);

  const loadStores = useCallback(async () => {
    const { data } = await api.coldStorageQuota(home);
    setStores(data.facilities);
  }, [home]);
  useEffect(() => { loadStores().then(() => setFailed(false), () => setFailed(true)); }, [loadStores]);

  // The store whose name is on the account; someone who signed up starts at the first store of their district.
  const own = useMemo(() => stores?.find((f) => storeName(f.name, "en") === seat.name) ?? stores?.find((f) => f.district === home) ?? stores?.[0] ?? null, [stores, seat.name, home]);
  const store = stores?.find((f) => f.facility_id === storeId) ?? own;
  const facilityId = store?.facility_id, count = store?.chambers ?? 0;

  const readRows = useCallback(async () => {
    if (!facilityId) return;
    const ids = Array.from({ length: count }, (_, i) => `CH-${String(i + 1).padStart(2, "0")}`);
    const next = await Promise.all(ids.map((id) => api.chamberTelemetry(facilityId, id).then((r) => r.data)));
    setRows((old) => (old && old[0]?.facility_id !== facilityId && next[0]?.facility_id !== facilityId ? old : next));
  }, [facilityId, count]);
  useEffect(() => {
    if (!facilityId) return;
    // Every chamber is read again every ten seconds: a power cut shows on all of them, not only on the one that is open.
    const read = () => void readRows().then(() => setFailed(false), () => setFailed(true));
    read();
    const timer = window.setInterval(read, 10_000);
    return () => window.clearInterval(timer);
  }, [facilityId, readRows]);

  const [step, sub] = rest;
  const chambers = rows?.filter((t) => t.facility_id === facilityId) ?? [];
  const inPractice = chambers.some((t) => t.simulated_anomaly_active);
  const picked = chambers.find((t) => t.chamber_id === step) ?? (step === "3d" || step === "keep" ? chambers.find((t) => t.chamber_id === sub) : undefined) ?? chambers[0];
  const chamberId = picked?.chamber_id;
  // The 3D view and the technical pages follow the chamber that is open here.
  const district = store?.district;
  useEffect(() => {
    if (facilityId && chamberId && district) setState({ focusChamber: { facilityId, chamberId, district } });
  }, [facilityId, chamberId, district]);
  const refresh = async () => { await Promise.all([readRows(), loadStores()]); void refreshQuota(); };

  const bad = chambers.filter((t) => !isSafe(t));
  const warmest = Math.max(...chambers.map((t) => t.temperature_c));
  const out = chambers.filter((t) => t.power_source === "OUTAGE").length;
  const drill = <Group><Row to={`${HOME}/practice`} icon={Zap} name={c.drill} lines={[c.drillMore]} selected={step === "practice"} /></Group>;
  const title = store && own && store !== own ? storeName(store.name, lang) : c.title;
  return (
    <Shell>
      <Page title={title} open={Boolean(step)} looking={!seat.can && seat.name}>
        {failed && <LoadFailed />}
        {!store || chambers.length === 0 ? !failed && <Loading /> : (
          <Split open={Boolean(step)} list={
            <>
              {inPractice ? <Note tone="warning" title={out ? c.out(out, chambers.length) : c.genOn}><Quiet to={`${HOME}/practice`}>{c.seeSteps}</Quiet></Note>
                : bad.length ? <Note tone="warning" title={c.badSome(bad.length, chambers.length)}>{c.safeMore(degrees(warmest, lang))}</Note>
                : <Note tone="success" title={c.safeAll(chambers.length)}>{c.safeMore(degrees(warmest, lang))}</Note>}
              <Group title={c.chambers}>
                {chambers.map((t) => <ChamberRow key={t.chamber_id} t={t} c={c} lang={lang} selected={t === picked && (!step || step === t.chamber_id)} />)}
              </Group>
              <div className="grid gap-4 rounded-[1.25rem] bg-k-card p-5 lg:hidden"><Space store={store} c={c} lang={lang} />{seat.can && <Main icon={ArrowRight} onClick={() => navigate(`${HOME}/book`)}>{c.book}</Main>}</div>
              {seat.can && !inPractice && drill}
              <Quiet icon={Warehouse} to={`${HOME}/stores`}>{c.others}</Quiet>
            </>
          }>
            {step === "book" && seat.can ? <Book key={store.facility_id} store={store} check={sub === "check"} done={sub === "done"} c={c} lang={lang} onBooked={refresh} />
              : step === "stores" ? <Stores stores={stores ?? []} own={own} near={home} c={c} lang={lang} onPick={(id) => { setStoreId(id); navigate(HOME); }} />
              : step === "keep" ? <Keeps from={picked} c={c} lang={lang} />
              : step === "practice" && !inPractice && seat.can ? <PracticeCheck kind="power" mine facilityId={store.facility_id} backTo={HOME} onDone={refresh} />
              : inPractice && (!step || step === "practice") ? <PowerOut chambers={chambers} out={out} stores={stores ?? []} store={store} c={c} lang={lang} can={seat.can} onEnd={refresh} />
              : step === "3d" && picked ? (
                <Detail back={c.chamber(numberIn(picked.chamber_id, lang))} backTo={`${HOME}/${picked.chamber_id}`} step title={c.chamber(numberIn(picked.chamber_id, lang))} sub={c.simulated}>
                  <Suspense fallback={<div className="min-h-[26rem] rounded-[1.25rem] bg-k-soft" aria-busy />}><ColdStorage3DTwin /></Suspense>
                  <Box><Facts rows={[[c.temp, degrees(picked.temperature_c, lang)], [c.rh, percent(picked.relative_humidity_pct, lang)], [c.co2, `${num(picked.co2_ppm, lang)} ppm`]]} /></Box>
                </Detail>
              ) : picked && <Chamber key={picked.chamber_id} t={picked} store={store} c={c} lang={lang} can={seat.can} />}
          </Split>
        )}
      </Page>
    </Shell>
  );
}

function ChamberRow({ t, c, lang, selected = false }: { t: ChamberTelemetry; c: Copy; lang: Lang; selected?: boolean }) {
  return <Row to={`${HOME}/${t.chamber_id}`} selected={selected} icon={Snowflake} name={c.chamber(numberIn(t.chamber_id, lang))} lines={[c.load(plainCrop(t.stored_crop, lang), whole(t.stored_tons, lang))]}
    value={degrees(t.temperature_c, lang)} unit={isSafe(t) ? c.safe : undefined} status={!isSafe(t) && <Pill tone="warning">{stateOf(t, c)}</Pill>} />;
}

function Space({ store, c, lang }: { store: QuotaFacility; c: Copy; lang: Lang }) {
  return (
    <div className="grid gap-2">
      <h3 className="t-h3 m-0">{c.open(whole(store.open_smallholder_quota_mt, lang))}</h3>
      <Bar pct={(store.farmer_quota_booked_mt / Math.max(1, store.farmer_quota_mt)) * 100} color="bg-k-store-open" />
      <Text small>{c.booked(num(Math.round(store.farmer_quota_booked_mt), lang) + (lang === "bn" ? " টন" : ""), whole(store.farmer_quota_mt, lang), aKilo(store.tariff_tk_per_kg, lang))}</Text>
    </div>
  );
}

function Chamber({ t, store, c, lang, can }: { t: ChamberTelemetry; store: QuotaFacility; c: Copy; lang: Lang; can: boolean }) {
  const [keep, setKeep] = useState<ShelfLifeResult | null>(null);
  const temp = Math.round(t.temperature_c * 10) / 10, rh = Math.round(t.relative_humidity_pct);
  useEffect(() => {
    let gone = false;
    // The estimate is an extra: with no answer the card is left out.
    api.shelfLife({ crop: t.stored_crop as Crop, grade: "A", transit_temp_c: temp, rh_pct: rh }).then((r) => !gone && setKeep(r), () => undefined);
    return () => { gone = true; };
  }, [t.stored_crop, temp, rh]);
  return (
    <Detail back={c.all} backTo={HOME} title={c.chamber(numberIn(t.chamber_id, lang))} sub={c.load(plainCrop(t.stored_crop, lang), whole(t.stored_tons, lang))} doodle="store">
      <Box>
        <Facts rows={[[c.temp, `${degrees(t.temperature_c, lang)}, ${heat(t, c)}`], [c.rh, `${percent(rh, lang)}, ${damp(t, c)}`], [c.rot, percent(t.rot_risk_pct, lang, 1)], [c.power, c.source[t.power_source]]]} />
        <Text small>{c.simulated}</Text>
      </Box>
      {keep && (
        <Box title={c.keep(t.stored_crop.endsWith("Potato") ? c.keepWords.potato : c.keepWords.other, num(Math.round(keep.remaining_shelf_life_days), lang))}>
          <Text small>{c.keepMore(degrees(temp, lang), percent(rh, lang), percent(keep.lambda_rot * 100, lang, 1))}</Text>
          <Quiet to={`${HOME}/keep/${t.chamber_id}`}>{c.another}</Quiet>
        </Box>
      )}
      <Quiet to={`${HOME}/3d/${t.chamber_id}`}>{c.view3d}</Quiet>
      <div className="grid gap-5 max-lg:hidden"><Space store={store} c={c} lang={lang} />{can && <Main icon={ArrowRight} className="justify-self-start" onClick={() => navigate(`${HOME}/book`)}>{c.book}</Main>}</div>
    </Detail>
  );
}

function Book({ store, check, done, c, lang, onBooked }: { store: QuotaFacility; check: boolean; done: boolean; c: Copy; lang: Lang; onBooked: () => Promise<void> }) {
  const s = useCopy(SALE);
  const [group, setGroup] = useState("");
  const [tons, setTons] = useState("");
  const [farmers, setFarmers] = useState("");
  const [tried, setTried] = useState(false);
  const [receipt, setReceipt] = useState<StorageReservation | null>(null);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const act = useAct();
  const id = group.trim().toUpperCase(), t = numberOf(tons), n = numberOf(farmers);
  const badGroup = !/^[A-Z0-9_-]{3,40}$/.test(id), badTons = !(t >= 1 && t <= 50), badFarmers = !(Number.isInteger(n) && n >= 1 && n <= 500);
  const few = !badTons && !badFarmers && t / n > 10;
  const ready = !badGroup && !badTons && !badFarmers && !few;

  if (done && receipt) {
    const got = tonnes(receipt.reserved_tons, lang);
    if (receipt.status === "REJECTED" || !receipt.receipt_id) return (
      <Detail back={s.back} backTo={HOME} step title={c.none}>
        <Text>{c.noneMore(storeName(store.name, lang))}</Text>
        <Actions><Main icon={ArrowRight} onClick={() => navigate(`${HOME}/stores`)}>{c.others}</Main></Actions>
      </Detail>
    );
    const number = receipt.receipt_id;
    const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(number) : Promise.reject(new Error("no clipboard"))).then(() => setCopied("yes"), () => setCopied("no"));
    return (
      <Detail done title={receipt.status === "PARTIAL" ? c.part(got, tonnes(receipt.requested_tons, lang)) : c.done(got)} sub={receipt.status === "PARTIAL" ? c.partMore(tonnes(receipt.waitlisted_tons, lang)) : undefined}>
        <Note tone="warning" title={c.save}>{c.saveMore}</Note>
        <Box title={c.receipt}>
          <p className="t-body m-0 font-semibold wrap-anywhere tabular-nums">{number}</p>
          <Facts rows={[[c.groupRow, receipt.cluster_id], [c.bags, num(receipt.bags_50kg, lang)], [c.total, money(Math.round(receipt.total_charge_tk), lang)], Boolean(receipt.valid_until) && [c.last, dateOf(receipt.valid_until ?? "", lang)], [c.still, whole(receipt.remaining_open_quota_mt, lang)]]} />
        </Box>
        <Actions note={<span role="status">{copied === "yes" ? c.copied : copied === "no" ? c.noCopy : ""}</span>}>
          <Main icon={CopyIcon} onClick={() => void copy()}>{c.copy}</Main>
          <Second icon={ArrowLeft} to={HOME}>{c.saved}</Second>
        </Actions>
      </Detail>
    );
  }
  if (check && ready) {
    const kg = t * 1000, storage = kg * store.tariff_tk_per_kg, handling = store.handling_fee_tk_per_kg === undefined ? null : kg * store.handling_fee_tk_per_kg;
    const total = storage + (handling ?? 0);
    const short = t > store.open_smallholder_quota_mt;
    return (
      <Detail back={s.back} backTo={`${HOME}/book`} step title={c.q(tonnes(t, lang), num(n, lang))}>
        <Box>
          <Amount label={c.total} value={money(Math.round(total), lang)} />
          <Facts rows={[[c.groupRow, id], [c.storage, money(Math.round(storage), lang)], handling !== null && [c.handling, money(Math.round(handling), lang)], [c.each, money(Math.round(total / n), lang)], [c.last, dateOf(new Date(Date.now() + TERM_DAYS * 86_400_000).toISOString(), lang)]]} />
          <Text small>{c.demo}</Text>
        </Box>
        {short && <Note tone="warning" title={c.only(whole(store.open_smallholder_quota_mt, lang))}>{c.onlyMore}</Note>}
        <Text>{c.final}</Text>
        <ProblemNote problem={act.problem} />
        <Actions>
          <Main icon={ArrowRight} busy={act.busy === "book"} onClick={() => void act.run("book", () => api.reserveStorage({ cluster_id: id, facility_id: store.facility_id, tons: t, farmer_count: n }), async (r) => { setReceipt(r); replace(`${HOME}/book/done`); await onBooked(); })}>{c.go(tonnes(t, lang))}</Main>
          <NotYet to={HOME}>{s.notYet}</NotYet>
        </Actions>
      </Detail>
    );
  }
  return (
    <Detail back={s.back} backTo={HOME} step title={c.who} sub={storeName(store.name, lang)}>
      <form className="contents" onSubmit={(e) => { e.preventDefault(); setTried(true); if (ready) navigate(`${HOME}/book/check`); }}>
        <Box>
          <TextField label={c.group} value={group} onChange={setGroup} maxLength={40} lang="en" placeholder="COOP-BOG-SHIBGANJ" error={tried && badGroup ? c.groupBad : undefined} />
          <TextField label={c.tons} hint={c.tonsHint} value={tons} onChange={setTons} inputMode="decimal" maxLength={5} error={tried && badTons ? c.tonsBad : undefined} />
          <TextField label={c.farmers} hint={c.farmersHint} value={farmers} onChange={setFarmers} inputMode="numeric" maxLength={3} error={tried && badFarmers ? c.farmersBad : tried && few ? c.tooFew(num(Math.ceil(t / 10), lang)) : undefined} />
        </Box>
        <Box><Space store={store} c={c} lang={lang} /></Box>
        <Actions><Main icon={ArrowRight} type="submit">{c.price}</Main></Actions>
      </form>
    </Detail>
  );
}

function Stores({ stores, own, near, c, lang, onPick }: { stores: QuotaFacility[]; own: QuotaFacility | null; near: string; c: Copy; lang: Lang; onPick: (id: string) => void }) {
  const list = [...stores].sort((a, b) => b.open_smallholder_quota_mt - a.open_smallholder_quota_mt);
  return (
    <Detail back={c.backStore} backTo={HOME} step title={c.stores} sub={c.othersMore(placeName(near, lang))}>
      <Text small>{c.storesMore}</Text>
      <ul className="m-0 grid list-none gap-0.5 p-0 max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-1.5 lg:-mx-3.5">
        {list.map((f) => (
          <Row key={f.facility_id} onClick={() => onPick(f.facility_id)} icon={Warehouse} name={storeName(f.name, lang)} lines={[f === own ? `${placeName(f.district, lang)}. ${c.mine}` : placeName(f.district, lang)]}
            value={f.open_smallholder_quota_mt >= 1 ? whole(f.open_smallholder_quota_mt, lang) : c.noOpen} unit={aKilo(f.tariff_tk_per_kg, lang)} status={f.power_status === "OUTAGE" && <Pill tone="warning">{c.source.OUTAGE}</Pill>} />
        ))}
      </ul>
    </Detail>
  );
}

function Keeps({ from, c, lang }: { from?: ChamberTelemetry; c: Copy; lang: Lang }) {
  const [crop, setCrop] = useState<Crop>("Diamant Potato");
  const [grade, setGrade] = useState<"A" | "B" | "C">("A");
  const [temp, setTemp] = useState(from ? num(from.temperature_c, lang, 1) : "");
  const [rh, setRh] = useState(from ? num(Math.round(from.relative_humidity_pct), lang) : "");
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<ShelfLifeResult | null>(null);
  const act = useAct();
  const t = numberOf(temp), h = numberOf(rh);
  const badT = !(t >= -5 && t <= 50), badH = !(h >= 5 && h <= 100);
  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setResult(null); };
  return (
    <Detail back={from ? c.chamber(numberIn(from.chamber_id, lang)) : c.all} backTo={from ? `${HOME}/${from.chamber_id}` : HOME} step title={c.keepQ}>
      <form className="contents" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!badT && !badH) void act.run("keep", () => api.shelfLife({ crop, grade, transit_temp_c: t, rh_pct: h }), setResult); }}>
        <Box>
          <SelectField label={c.crop} value={crop} onChange={(x) => change(setCrop)(x as Crop)} options={CROPS.map((x) => ({ value: x, label: cropName(x, lang) }))} />
          <Chips label={c.grade} value={grade} onChange={change(setGrade)} options={(["A", "B", "C"] as const).map((g) => ({ value: g, label: lang === "bn" ? { A: "এ", B: "বি", C: "সি" }[g] : g }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={c.tempIn} value={temp} onChange={change(setTemp)} inputMode="decimal" maxLength={5} error={tried && badT ? c.tempBad : undefined} />
            <TextField label={c.rhIn} value={rh} onChange={change(setRh)} inputMode="decimal" maxLength={4} error={tried && badH ? c.rhBad : undefined} />
          </div>
        </Box>
        <div role="status" className="grid gap-3 empty:hidden">
          {result && <Note tone="success" title={c.days(num(Math.round(result.remaining_shelf_life_days), lang))}>{c.spoil(percent(result.lambda_rot * 100, lang, 1))}</Note>}
          {result?.chilling_injury_risk && <Note tone="warning" title={c.chill} />}
        </div>
        <ProblemNote problem={act.problem} />
        <Actions><Main icon={ArrowRight} type="submit" busy={act.busy === "keep"}>{c.work}</Main></Actions>
      </form>
    </Detail>
  );
}

/** A practice power cut while it runs: what a manager would do, and the button that ends it. */
function PowerOut({ chambers, out, stores, store, c, lang, can, onEnd }: { chambers: ChamberTelemetry[]; out: number; stores: QuotaFacility[]; store: QuotaFacility; c: Copy; lang: Lang; can: boolean; onEnd: () => Promise<void> }) {
  const act = useAct();
  const [ticked, setTicked] = useState<number[]>([]);
  const other = stores.filter((f) => f.facility_id !== store.facility_id && f.power_status !== "OUTAGE" && f.open_smallholder_quota_mt >= 1).sort((a, b) => b.open_smallholder_quota_mt - a.open_smallholder_quota_mt)[0];
  const steps = other ? [...c.steps, c.ask(storeName(other.name, lang), whole(other.open_smallholder_quota_mt, lang))] : c.steps;
  const worst = [...chambers].sort((a, b) => b.temperature_c - a.temperature_c)[0];
  return (
    <Detail back={c.backStore} backTo={HOME} above={<div><Pill tone="warning" icon={LoaderCircle}>{c.practice}</Pill></div>} title={out ? c.out(out, chambers.length) : c.genOn}>
      <Text>{out ? c.outMore : c.genMore}</Text>
      <Box title={c.doThese}>
        <ul className="m-0 grid list-none gap-1 p-0">
          {steps.map((step, i) => (
            <li key={i}>
              <label className="t-body flex min-h-11 cursor-pointer items-start gap-3 py-2">
                <input type="checkbox" checked={ticked.includes(i)} onChange={() => setTicked((all) => (all.includes(i) ? all.filter((x) => x !== i) : [...all, i]))} className="mt-0.5 size-5 shrink-0 accent-k-brand" />{step}
              </label>
            </li>
          ))}
        </ul>
      </Box>
      <section className="grid gap-2.5">
        <h3 className="t-h3 m-0">{c.oneOf(chambers.length)}</h3>
        <ul className="m-0 list-none p-0 max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-1.5 lg:-mx-3.5">
          <Row to={`${HOME}/${worst.chamber_id}`} icon={Snowflake} name={c.chamber(numberIn(worst.chamber_id, lang))} lines={[c.sick(percent(Math.round(worst.relative_humidity_pct), lang), percent(worst.rot_risk_pct, lang))]} value={degrees(worst.temperature_c, lang)} unit={stateOf(worst, c)} />
        </ul>
      </section>
      <ProblemNote problem={act.problem} />
      {can && <><Actions><Main icon={ArrowRight} busy={act.busy === "end"} onClick={() => void act.run("end", endPractices, async () => { await onEnd(); replace(HOME); })}>{c.end}</Main><Text small>{c.endMore}</Text></Actions></>}
    </Detail>
  );
}
