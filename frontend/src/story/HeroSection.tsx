import { ArrowDown, Download } from "lucide-react";

import site from "../data/site.json";
import { num, taka } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";
import { bestOf, priceDate, SNAPSHOT_DATE, todayDate, type RahimFacts } from "./data";
import { LimeButton, TEXT_LINK, Waiting } from "./parts";
import { RAHIM } from "./presets";
import type { Live } from "./useLive";

const COPY = {
  en: {
    title: "Fair prices for Bangladesh’s farmers",
    lede: "KrishiNexus helps Bangladeshi smallholder farmers sell and store potatoes, rice and vegetables. Ask in Bangla, then book a shared truck or cold store.",
    run: "See what each choice pays",
    app: "Get the Android app",
    who: "Rahim, potato farmer in Mithapukur",
    gloss: "“Should I sell now, or keep them in cold storage?”",
    best: { pool: (kg: string) => `Shared truck, ${kg} kg`, store: (kg: string) => `Cold storage, ${kg} kg`, faria: (kg: string) => `Selling now, ${kg} kg` },
    truck: "Shared truck",
    trader: "Trader’s offer",
    cold: (days: string) => `Cold storage, ${days} days`,
    note: (kg: string, date: string) => `Modelled for ${kg} kg, ${date}. Rahim is an example from the demo data.`,
    saved: (date: string) => `Saved result from ${date}, because the server is not answering. Rahim is an example from the demo data.`,
    loading: "Working out today’s figures…",
    failed: "Today’s figures could not be loaded. Reload the page to try again.",
  },
  bn: {
    title: "বাংলাদেশের কৃষকের জন্য ন্যায্য দাম",
    lede: "কৃষিনেক্সাস ছোট কৃষককে আলু, ধান ও সবজি বেচতে আর রাখতে সাহায্য করে। বাংলায় প্রশ্ন করুন, তারপর যৌথ ট্রাক বা হিমাগারে জায়গা নিন।",
    run: "কোন পথে কত টাকা, দেখুন",
    app: "অ্যান্ড্রয়েড অ্যাপ নিন",
    who: "রহিম, মিঠাপুকুরের আলুচাষি",
    gloss: "“এখন বেচব, না হিমাগারে রাখব?”",
    best: { pool: (kg: string) => `যৌথ ট্রাক, ${kg} কেজি`, store: (kg: string) => `হিমাগার, ${kg} কেজি`, faria: (kg: string) => `এখনই বিক্রি, ${kg} কেজি` },
    truck: "যৌথ ট্রাক",
    trader: "ফড়িয়ার প্রস্তাব",
    cold: (days: string) => `হিমাগার, ${days} দিন`,
    note: (kg: string, date: string) => `${kg} কেজির আনুমানিক হিসাব, ${date}। রহিম বাস্তব কেউ নন, ডেমোর একটি চরিত্র।`,
    saved: (date: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${date}-এর সংরক্ষিত হিসাব। রহিম বাস্তব কেউ নন, ডেমোর একটি চরিত্র।`,
    loading: "আজকের হিসাব করা হচ্ছে…",
    failed: "আজকের হিসাব আনা যায়নি। পাতাটি আবার লোড করুন।",
  },
};

/**
 * The first screen: page-coloured panels cut into the field photo. On a wide screen the photo is one broad frame as tall
 * as the window allows, with the words and buttons cut into its top-left corner and Rahim's question with its answer
 * into the bottom-right one. Below 1280 px the panels stack and the photo runs between them.
 */
export function HeroSection({ rahim }: { rahim: Live<RahimFacts> }) {
  const c = useCopy(COPY);
  return (
    <section aria-labelledby="hero-title" className="hero-cut relative wide:pb-10">
      <div className="relative wide:mx-auto wide:w-[max(84%,min(100%-4rem,75rem))]">
        <div className="relative wide:h-[clamp(var(--hero-min),calc(100svh-var(--nav-h)-3.5rem),60rem)]">
          <img src="/photos/paddy-village.webp" alt="" fetchPriority="high" draggable={false}
            className="k-photo absolute inset-x-0 bottom-0 h-[16.75rem] w-full rounded-br-[var(--r)] object-cover object-[74%_30%] sm:h-[24rem] wide:inset-px wide:h-[calc(100%-2px)] wide:w-[calc(100%-2px)] wide:rounded-[var(--r)] wide:object-[60%_40%]" />
          {/* Phones: the words on the plain page. Wide screens: the first cut. */}
          <div className="relative w-full bg-k-page px-[var(--g)] pt-6 pb-4 sm:px-8 wide:w-fit wide:rounded-br-[var(--r)] wide:pt-4 wide:pr-10 wide:pb-5 wide:pl-0">
            <h1 id="hero-title" className="t-display m-0 text-balance text-k-ink">{c.title}</h1>
            <p className="t-hero-lede m-0 mt-4 max-w-[37.5rem] text-pretty text-k-muted wide:mt-3 wide:max-w-[44rem]">{c.lede}</p>
            <LimeButton href="#run-title" icon={ArrowDown} className="mt-5 w-full sm:w-auto wide:hidden">{c.run}</LimeButton>
            <span aria-hidden className="cut-tl left-full top-0 max-wide:hidden" />
          </div>
          <div className="relative -mt-px w-fit rounded-br-[var(--r)] bg-k-page pb-3 pl-[var(--g)] pr-5 sm:pl-8 wide:pt-2 wide:pr-8 wide:pb-5 wide:pl-0">
            <span aria-hidden className="cut-tl left-full top-0" />
            <span aria-hidden className="cut-tl left-0 top-full" />
            <div className="flex items-center gap-5">
              <LimeButton href="#run-title" icon={ArrowDown} className="max-wide:hidden">{c.run}</LimeButton>
              <a href={site.apk} className={TEXT_LINK}>{c.app} <Download className="size-5" aria-hidden /></a>
            </div>
          </div>
          <div aria-hidden className="h-[11.5rem] sm:h-[18rem] wide:hidden" />
        </div>
        <Answer rahim={rahim} />
      </div>
      {/* Paddy grass along the bottom edge, growing out of the deep band below. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-4 h-[3.6rem] bg-linear-to-b from-k-grass from-30% to-k-deep to-70% [-webkit-mask:url(/doodles/grass.webp)_center/cover] [mask:url(/doodles/grass.webp)_center/cover] wide:-bottom-[1.6rem] wide:h-[clamp(6rem,7.8vw,7.5rem)]" />
    </section>
  );
}

function Answer({ rahim }: { rahim: Live<RahimFacts> }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const r = rahim.data;
  const best = r ? bestOf(r) : "pool";
  const rows = [
    { key: "pool", label: c.truck, value: r?.lotValueB2b },
    { key: "faria", label: c.trader, value: r?.spotValue },
    { key: "store", label: c.cold(num(r?.horizonDays ?? 30, lang)), value: r?.storageValue },
  ];
  const kg = num(r?.quantityKg ?? 400, lang);
  const top = rows.find((row) => row.key === best);
  return (
    <div aria-busy={rahim.status === "loading"}
      className="relative pb-20 wide:absolute wide:right-0 wide:bottom-0 wide:w-[27.5rem] wide:rounded-tl-[var(--r)] wide:bg-k-page wide:pt-6 wide:pb-15 wide:pl-9">
      <span aria-hidden className="cut-br right-0 bottom-full max-wide:hidden" />
      <span aria-hidden className="cut-br right-full bottom-0 max-wide:hidden" />
      <div className="wide:grid wide:grid-cols-[4.5rem_minmax(0,1fr)] wide:gap-x-4">
        {/* Phones: the portrait and name sit in a cut over the photo's lower edge. */}
        <div className="relative -mt-25 ml-17 flex h-25 items-end gap-3 rounded-tl-[var(--r)] bg-k-page pr-4 pb-1 pl-5 wide:contents">
          <span aria-hidden className="cut-br right-0 bottom-full wide:hidden" />
          <img src="/photos/farmer-rahim.webp" alt="" width={720} height={720} className="k-photo size-14 shrink-0 rounded-full object-cover wide:row-span-3 wide:size-18" />
          <p className="t-small m-0 font-semibold text-k-ink max-wide:self-end max-wide:pb-4">{c.who}</p>
        </div>
        <div className="px-[var(--g)] sm:px-8 wide:contents">
          <p lang="bn" className="voice t-voice-md m-0 max-wide:mt-2">{RAHIM.question}</p>
          <p className="t-small m-0 text-k-muted">{c.gloss}</p>
        </div>
      </div>
      <div className="px-[var(--g)] sm:px-8 wide:px-0">
        <div className="mt-4 grid max-w-[30rem] grid-cols-[0.5rem_minmax(0,1fr)] gap-x-4">
          <span aria-hidden className="rounded-full bg-k-farmer" />
          <div>
            <p className="t-body m-0 font-semibold">{c.best[best](kg)}</p>
            <p className="t-num m-0 whitespace-nowrap tabular-nums text-k-brand">{top?.value !== undefined ? taka(top.value, lang) : <Waiting className="h-9 w-44" />}</p>
          </div>
        </div>
        <dl className="t-body m-0 mt-4 max-w-[30rem]">
          {rows.filter((row) => row.key !== best).map((row) => (
            <div key={row.key} className="flex items-baseline justify-between gap-4">
              <dt>{row.label}</dt>
              <dd className="m-0 font-semibold tabular-nums">{row.value !== undefined ? taka(row.value, lang) : <Waiting className="h-4 w-16" />}</dd>
            </div>
          ))}
        </dl>
        <p className="t-small m-0 mt-4 max-w-[30rem] text-k-muted" role="status">
          {r ? (rahim.status === "cached" ? c.saved(priceDate(SNAPSHOT_DATE, lang)) : c.note(kg, todayDate(lang))) : rahim.status === "loading" ? c.loading : c.failed}
        </p>
      </div>
    </div>
  );
}
