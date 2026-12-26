import { ArrowRight, CircleCheck, Clock, FileCheck2, Landmark, LoaderCircle, MapPin, RotateCw, ShoppingBasket, Sprout, Truck, Users, Warehouse, Zap, type LucideIcon } from "lucide-react";
import { lazy, Suspense } from "react";

import type { TraceEvent, VoiceInteractResponse } from "../api/client";
import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { ROLE_NAME } from "../lib/roles";
import { navigate, type OsView } from "../lib/router";
import { englishSummary } from "../lib/summary";
import { useAppState, type Lang } from "../state/store";
import { nodeOf, PIPELINE } from "../story/pipeline";
import { placeName } from "../story/words";
import { adviceLine, adviceOf, isRahims, RAHIM } from "./advice";
import { useAsk } from "./ask";
import { Actions, Box, Detail, Facts, Group, Listen, Main, Quiet, Quote, Row, Second, Split, Tag, Text } from "./kit";
import { PracticeCheck, PracticeNotes, usePractices } from "./practice";
import { kilos, money, tonnes } from "./say";
import { Page, Shell } from "./Shell";

// The technical view loads only when someone opens it.
const TechnicalLog = lazy(() => import("./log"));

const COPY = {
  en: {
    title: "One market, seen from every side", start: "Start with one farmer", startMore: "Rahim asks whether to sell his potatoes or store them. Watch how the answer is worked out.", go: "Ask Rahim’s question",
    see: "See what each person sees", seeMore: "You can look at every page. Only the person whose job it is can sell, make offers, take jobs or decide.",
    roles: { farmer: "Asks, sells and gets paid", buyer: "Makes offers and follows the truck", driver: "Carries it and confirms delivery", coop: "Fills shared trucks", store: "Watches chambers and books space", bank: "Holds money and settles problems" },
    wrong: "See what happens when things go wrong", power: "The power fails at a cold store", powerMore: "Changes everyone’s demo for up to 6 hours", flood: "A flood comes down the haor", floodMore: "Changes everyone’s demo for up to 12 hours",
    asks: "Rahim asks", question: "Should I sell now, or put them in cold storage?", how: "How the answer is worked out", state: { done: "Done", working: "Working", waiting: "Waiting" }, log: "See the technical log", soon: "Rahim’s advice opens here when the last step is done.", notAsked: "Ask Rahim’s question to start.",
    now: "In the demo now", trucks: "On shared trucks now", trucksNow: (kg: string, n: number) => `${kg} from ${n} lots`, space: (place: string) => `Cold storage open near ${place}`, spaceNow: (t: string) => `${t}, estimate`,
    ready: "Rahim’s answer is ready", advice: "Our advice", estimate: "Estimate", forHis: (kg: string) => `For Rahim’s ${kg}.`, more: (tk: string) => ` That is ${tk} more than the trader offers.`, listen: "Listen to the answer", worked: "See how it was worked out", all9: "All 9 steps are done", again: "Ask again", back: "Back", logTitle: "The technical log",
    busy: "Many people are asking right now", wait: (s: number) => `Send again in ${s} s`, retry: "Try again", failed: "We could not answer this time", failedMore: "The server is not answering. Try again in a moment.",
  },
  bn: {
    title: "একই বাজার, সবার চোখে", start: "একজন কৃষককে দিয়ে শুরু করুন", startMore: "রহিম জানতে চান, আলু বেচবেন না হিমাগারে রাখবেন। উত্তরটা কীভাবে তৈরি হয়, দেখুন।", go: "রহিমের প্রশ্নটি করুন",
    see: "কে কী দেখেন, ঘুরে দেখুন", seeMore: "সব পাতা দেখতে পারবেন। তবে বেচা, দর দেওয়া, কাজ নেওয়া বা সিদ্ধান্ত দেওয়া যাঁর কাজ, শুধু তিনিই তা করতে পারেন।",
    roles: { farmer: "প্রশ্ন করেন, বেচেন, টাকা পান", buyer: "দর দেন, ট্রাকের খবর রাখেন", driver: "মাল পৌঁছে দিয়ে জানান", coop: "যৌথ ট্রাক ভরেন", store: "চেম্বার দেখেন, জায়গা বুক করেন", bank: "টাকা জমা রাখেন, অভিযোগ মেটান" },
    wrong: "বিপদ এলে কী হয়, দেখুন", power: "হিমাগারে বিদ্যুৎ চলে গেলে", powerMore: "সর্বোচ্চ ৬ ঘণ্টা সবার ডেমো বদলে থাকবে", flood: "হাওরে বন্যা এলে", floodMore: "সর্বোচ্চ ১২ ঘণ্টা সবার ডেমো বদলে থাকবে",
    asks: "রহিমের প্রশ্ন", question: "এলা বেচমু না হিমাগারত থুমু?", how: "উত্তর যেভাবে তৈরি হচ্ছে", state: { done: "হয়েছে", working: "চলছে", waiting: "বাকি" }, log: "কারিগরি বিবরণ দেখুন", soon: "শেষ ধাপ হলে রহিমের পরামর্শ এখানে খুলবে।", notAsked: "শুরু করতে রহিমের প্রশ্নটি করুন।",
    now: "ডেমোতে এখন", trucks: "যৌথ ট্রাকে এখন", trucksNow: (kg: string, n: number) => `${num(n, "bn")}টি লটে ${kg}`, space: (place: string) => `${place}র কাছে হিমাগারে খালি`, spaceNow: (t: string) => `${t}, আনুমানিক`,
    ready: "রহিমের উত্তর তৈরি", advice: "আমাদের পরামর্শ", estimate: "আনুমানিক হিসাব", forHis: (kg: string) => `রহিমের ${kg}র জন্য।`, more: (tk: string) => ` ফড়িয়ার দামের চেয়ে ${tk} বেশি।`, listen: "উত্তরটি শুনুন", worked: "উত্তরটা কীভাবে তৈরি হলো, দেখুন", all9: "৯টি ধাপই শেষ", again: "আবার প্রশ্ন করুন", back: "পেছনে যান", logTitle: "কারিগরি বিবরণ",
    busy: "এখন অনেকে প্রশ্ন করছেন", wait: (s: number) => `${num(s, "bn")} সেকেন্ড পর পাঠান`, retry: "আবার চেষ্টা করুন", failed: "এবার উত্তর দেওয়া গেল না", failedMore: "সার্ভার সাড়া দিচ্ছে না। একটু পরে আবার চেষ্টা করুন।",
  },
};
type Copy = (typeof COPY)["en"];
type StepState = "done" | "working" | "waiting";
/** The nine steps of story/pipeline.ts in plain words: still to do, being done, done. */
const STEPS: Record<string, Record<Lang, Record<StepState, string>>> = {
  pii_guardrail: { en: { waiting: "Hide names and numbers", working: "Hiding names and numbers", done: "Hid names and numbers" }, bn: { waiting: "নাম ও নম্বর লুকানো", working: "নাম ও নম্বর লুকানো হচ্ছে", done: "নাম ও নম্বর লুকানো হয়েছে" } },
  token_compression: { en: { waiting: "Shorten the question for the AI", working: "Shortening the question for the AI", done: "Shortened the question for the AI" }, bn: { waiting: "এআইয়ের জন্য প্রশ্ন ছোট করা", working: "এআইয়ের জন্য প্রশ্ন ছোট করা হচ্ছে", done: "এআইয়ের জন্য প্রশ্ন ছোট করা হয়েছে" } },
  crag_retrieval: { en: { waiting: "Look in the farming library", working: "Looking in the farming library", done: "Looked in the farming library" }, bn: { waiting: "কৃষির তথ্যভান্ডারে খোঁজা", working: "কৃষির তথ্যভান্ডারে খোঁজা হচ্ছে", done: "কৃষির তথ্যভান্ডারে খোঁজা হয়েছে" } },
  vision_grading: { en: { waiting: "Grade the crop", working: "Grading the crop", done: "Used a sample grade, no photo given" }, bn: { waiting: "ফসলের মান দেখা", working: "ফসলের মান দেখা হচ্ছে", done: "ছবি নেই, তাই নমুনা মান ধরা হয়েছে" } },
  syndicate_bypass: { en: { waiting: "Compare buyers and trucks", working: "Comparing buyers and trucks", done: "Compared buyers and trucks" }, bn: { waiting: "ক্রেতা ও ট্রাকের তুলনা", working: "ক্রেতা ও ট্রাকের তুলনা চলছে", done: "ক্রেতা ও ট্রাকের তুলনা হয়েছে" } },
  coldchain_arbitrage: { en: { waiting: "Work out cold storage", working: "Working out cold storage", done: "Worked out cold storage" }, bn: { waiting: "হিমাগারের হিসাব", working: "হিমাগারের হিসাব চলছে", done: "হিমাগারের হিসাব হয়েছে" } },
  climate_credit: { en: { waiting: "Check weather and credit", working: "Checking weather and credit", done: "Checked weather and credit" }, bn: { waiting: "আবহাওয়া ও ঋণ দেখা", working: "আবহাওয়া ও ঋণ দেখা হচ্ছে", done: "আবহাওয়া ও ঋণ দেখা হয়েছে" } },
  supervisor_review: { en: { waiting: "Check the answer", working: "Checking the answer", done: "Checked the answer" }, bn: { waiting: "উত্তর যাচাই", working: "উত্তর যাচাই চলছে", done: "উত্তর যাচাই হয়েছে" } },
  voice_synthesizer: { en: { waiting: "Read it out in Bangla", working: "Putting it into spoken Bangla", done: "Put it into spoken Bangla" }, bn: { waiting: "বাংলায় পড়ে শোনানো", working: "বাংলায় বলার মতো করে লেখা হচ্ছে", done: "বাংলায় বলার মতো করে লেখা হয়েছে" } },
};
const ROLES: { view: OsView; role: keyof (typeof ROLE_NAME)["en"]; icon: LucideIcon }[] = [
  { view: "farmer", role: "farmer", icon: Sprout }, { view: "buyer", role: "buyer", icon: ShoppingBasket }, { view: "driver", role: "driver", icon: Truck },
  { view: "coop", role: "coop", icon: Users }, { view: "store", role: "storage", icon: Warehouse }, { view: "bank", role: "bank", icon: Landmark },
];
const HOME = "/os";
const HERE = "/os/judge";

/** The judge's page: one farmer's question worked out step by step, a door to every role, and the two practices. */
export default function Judge({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const lang = useAppState((s) => s.lang);
  const last = useAppState((s) => s.lastVoice);
  const { list, reload } = usePractices();
  const ask = useAsk();
  const step = ["answer", "steps", "log", "power", "flood"].find((s) => s === rest[0]) ?? null;
  const result = isRahims(last) ? last : null;
  const running = (list ?? []).map((a) => a.anomaly_type);
  const start = () => {
    navigate(`${HERE}/answer`);
    void ask.ask({ preset: RAHIM });
  };
  return (
    <Shell>
      <Page title={c.title} open={step !== null}>
        <Split open={step !== null} list={
          <>
            {list && list.length > 0 && <PracticeNotes list={list} onEnded={reload} />}
            <section className="grid justify-items-start gap-4 rounded-[1.25rem] bg-k-deep p-5 text-k-on-deep lg:p-6">
              <div className="grid gap-1.5"><h2 className="t-h3 m-0">{c.start}</h2><p className="t-body m-0 text-pretty">{c.startMore}</p></div>
              <Main className="w-full" icon={ArrowRight} busy={ask.busy} disabled={ask.wait > 0} onClick={start}>{c.go}</Main>
            </section>
            <Group title={c.see} note={c.seeMore}>
              {ROLES.map((r) => <Row key={r.view} to={`/os/${r.view}`} icon={r.icon} name={ROLE_NAME[lang][r.role]} lines={[c.roles[r.view as keyof Copy["roles"]]]} />)}
            </Group>
            {list && running.length < 2 && (
              <Group title={c.wrong}>
                {!running.includes("cold_chamber_power_cut") && <Row to={`${HERE}/power`} selected={step === "power"} icon={Zap} name={c.power} lines={[c.powerMore]} />}
                {!running.includes("haor_flash_flood") && <Row to={`${HERE}/flood`} selected={step === "flood"} icon={MapPin} name={c.flood} lines={[c.floodMore]} />}
              </Group>
            )}
          </>
        }>
          {step === "power" || step === "flood" ? <PracticeCheck key={step} kind={step} backTo={HOME} onDone={reload} />
            : step === "log" ? <Detail back={c.back} backTo={`${HERE}/${result ? "steps" : "answer"}`} step title={c.logTitle}><Suspense fallback={<div className="min-h-96" aria-busy />}><TechnicalLog /></Suspense></Detail>
            : ask.failure ? <Failed c={c} ask={ask} onAgain={start} />
            : result && !ask.busy && step !== "steps" ? <Answer c={c} lang={lang} result={result} onAgain={start} />
            : <Working c={c} lang={lang} busy={ask.busy} ready={result !== null && !ask.busy} />}
        </Split>
      </Page>
    </Shell>
  );
}

function Failed({ c, ask, onAgain }: { c: Copy; ask: ReturnType<typeof useAsk>; onAgain: () => void }) {
  const busy = ask.failure?.kind === "busy";
  return (
    <Detail back={c.back} backTo={HOME} title={busy ? c.busy : c.failed}>
      <div role="alert"><Text>{ask.failure?.kind === "refused" ? ask.failure.why : busy ? c.wait(ask.wait) : c.failedMore}</Text></div>
      <Actions><Main icon={RotateCw} disabled={ask.wait > 0} onClick={onAgain}>{ask.wait > 0 ? c.wait(ask.wait) : c.retry}</Main></Actions>
    </Detail>
  );
}

/** Rahim's words: the English page has the translation, the Bangla page his own dialect. */
function Asked({ c }: { c: Copy }) {
  return <div className="grid gap-0.5"><p className="t-small m-0 text-k-muted">{c.asks}</p><Quote>“{c.question}”</Quote></div>;
}

/** How far the run is, from its live trace. A step is done once a later one has started. */
function reached(events: TraceEvent[]): number {
  return Math.max(0, ...events.map((e) => PIPELINE.findIndex((n) => n.id === nodeOf(e))));
}

function Working({ c, lang, busy, ready }: { c: Copy; lang: Lang; busy: boolean; ready: boolean }) {
  const traces = useAppState((s) => s.traces);
  const session = useAppState((s) => s.activeSessionId);
  const at = reached(traces.filter((e) => e.session_id === session));
  const stateOf = (i: number): StepState => (ready ? "done" : !busy ? "waiting" : i < at ? "done" : i === at ? "working" : "waiting");
  return (
    <Detail back={c.back} backTo={ready ? `${HERE}/answer` : HOME} step={ready} title={c.how} above={<Asked c={c} />} flat>
      <Box title={c.how}>
        <ol className="m-0 list-none p-0">
          {PIPELINE.map((node, i) => {
            const state = stateOf(i);
            const Icon = state === "done" ? CircleCheck : state === "working" ? LoaderCircle : Clock;
            return (
              <li key={node.id} className={cn("t-body flex min-h-11 items-center gap-3 border-t border-k-line py-2", state === "waiting" && "text-k-muted", state === "working" && "font-semibold")}>
                <Icon className={cn("size-5 shrink-0", state === "working" && "animate-spin motion-reduce:animate-none")} aria-hidden />
                <span className="min-w-0 flex-1">{STEPS[node.id][lang][state]}</span>
                <span className={cn("t-small shrink-0", state !== "working" && "text-k-muted")}>{c.state[state]}</span>
              </li>
            );
          })}
        </ol>
      </Box>
      <Quiet to={`${HERE}/log`}>{c.log}</Quiet>
      {!ready && <p role="status" className="t-body m-0 text-k-muted">{busy ? c.soon : c.notAsked}</p>}
      <InTheDemo c={c} lang={lang} />
    </Detail>
  );
}

function InTheDemo({ c, lang }: { c: Copy; lang: Lang }) {
  const pools = useAppState((s) => s.pools);
  const quota = useAppState((s) => s.quota);
  return (
    <div className="max-lg:hidden">
      <Box title={c.now}>
        <Facts rows={[pools.length > 0 && [c.trucks, c.trucksNow(kilos(pools.reduce((sum, p) => sum + p.loaded_kg, 0), lang), pools.reduce((sum, p) => sum + p.lots.length, 0))],
          quota && [c.space(placeName(quota.district, lang)), c.spaceNow(tonnes(Math.round(quota.total_open_smallholder_quota_mt), lang))]]} />
      </Box>
    </div>
  );
}

function Answer({ c, lang, result, onAgain }: { c: Copy; lang: Lang; result: VoiceInteractResponse; onAgain: () => void }) {
  const plan = result.orchestration?.state;
  if (!plan) return null;
  const advice = adviceOf(plan);
  return (
    <Detail back={c.back} backTo={HOME} title={c.ready}>
      <Quote>“{c.question}”</Quote>
      <section className="grid justify-items-start gap-3 rounded-[1.25rem] bg-k-success-bg p-5">
        <div className="flex w-full items-center justify-between gap-3"><p className="t-small m-0 font-semibold">{c.advice}</p><Tag>{c.estimate}</Tag></div>
        <p className="t-h2 m-0 text-balance">{adviceLine(advice, plan.crop, lang)}</p>
        {advice.value !== null && <p className="t-num m-0 tabular-nums">{money(Math.round(advice.value), lang)}</p>}
        <Text>{c.forHis(kilos(plan.quantity_kg, lang))}{advice.gain > 0 ? c.more(money(advice.gain, lang)) : ""}</Text>
        <Listen label={c.listen} text={lang === "bn" ? result.spoken_response_bn : englishSummary(result)} />
      </section>
      <ul className="m-0 list-none p-0 max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-1.5"><Row to={`${HERE}/steps`} icon={FileCheck2} name={c.worked} lines={[c.all9]} /></ul>
      <InTheDemo c={c} lang={lang} />
      <Actions><Second icon={RotateCw} onClick={onAgain}>{c.again}</Second></Actions>
    </Detail>
  );
}
