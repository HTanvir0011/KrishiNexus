import { ArrowRight, CircleCheck, ShoppingBasket, Snowflake, Truck, Volume2, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ApiError } from "../api/client";
import { Spinner } from "../components/ui";
import { cn, num, taka } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { hasBanglaVoice, speak } from "../lib/speech";
import { setState, useAppState } from "../state/store";
import { ABDUL_SNAPSHOT, abdulFrom, bestOf, priceDate, RAHIM_SNAPSHOT, rahimFrom, runPreset, SNAPSHOT_DATE, todayDate, type AbdulFacts, type RahimFacts } from "./data";
import { Bar, CARD, Head, LimeButton, OUTLINE, Picker, SECTION, TEXT_LINK } from "./parts";
import { nodeOf, PIPELINE } from "./pipeline";
import { ABDUL, RAHIM } from "./presets";
import { hubName } from "./words";

type Person = "rahim" | "abdul";
type Choice = "pool" | "faria" | "store";
interface Run {
  sessionId: string;
  status: "running" | "live" | "cached" | "failed";
  message?: string;
  rahim?: RahimFacts;
  abdul?: AbdulFacts;
}

const ICON: Record<Choice, LucideIcon> = { pool: Truck, faria: ShoppingBasket, store: Snowflake };
/** The graph node behind each of the four lines, in the order they run. */
const NODES = ["vision_grading", "syndicate_bypass", "coldchain_arbitrage", "climate_credit"];

const COPY = {
  en: {
    title: "Sell, store or share a truck?",
    lede: "Pick a farmer and see what our four AI agents advise.",
    choose: "Choose a farmer",
    people: { rahim: "Rahim, potato", abdul: "Abdul, haor rice" },
    lot: { rahim: "400 kg Cardinal potato, Mithapukur, Rangpur", abdul: "4 acres of Boro rice, Tahirpur, Sunamganj haor" },
    gloss: { rahim: "“Should I sell now, or keep them in cold storage?”", abdul: "“Should I cut it now?”" },
    button: "Show the answer", again: "Run it again", running: "The agents are working",
    agents: "What the four AI agents check",
    steps: {
      rahim: ["Grades a simulated sample of the lot", "Shows the middleman’s markup", "Prices cold storage against a shared truck", "Checks flood risk and credit"],
      abdul: ["Uses standard moisture and grain readings", "Shows the middleman’s markup", "Prices a shared truck (cold stores take potatoes only)", "Checks flood risk and credit"],
    },
    trace: "See every step in the workspace",
    worth: (kg: string) => `What each choice is worth for his ${kg} kg`,
    abdulTitle: "What Abdul should do with his rice",
    idle: "No result yet",
    idleText: { rahim: "Press “Show the answer” to see what each choice pays.", abdul: "Press “Show the answer” to see what the agents advise." },
    notRun: "Not run yet", idleNote: "The price per kilo will show here",
    sending: "Sending the question to the agents…",
    step: (n: string, total: string, title: string) => `Step ${n} of ${total}: ${title}`,
    live: (date: string) => `Modelled result, ${date}`,
    liveAbdul: (date: string) => `Modelled result, ${date}. The question is a harvest-time example; the flood figures are for today.`,
    saved: (date: string) => `Saved result from ${date}, because the server is not answering`,
    failed: "The agents could not answer",
    recommended: "Recommended",
    choice: { pool: () => "Shared 5-ton truck", faria: () => "Sell to the trader (Faria)", store: (d: string) => `Cold storage, ${d} days` },
    poolNote: (net: string, freight: string) => `${net} a kilo after ${freight} freight`,
    fariaNote: (offer: string, floor: string, below: boolean) => (below ? `${offer} a kilo, below the ${floor} it costs to grow` : `${offer} a kilo`),
    storeNote: (price: string, cost: string) => `${price} a kilo by then, less ${cost} for storage, transport and spoilage`,
    gain: (more: string) => `${more} a kilo more than the trader’s offer`,
    dest: (hub: string) => `Straight to ${hub} on one shared truck`,
    listen: "Listen in Bangla", fetching: "Getting the Bangla voice…",
    noVoice: "No Bangla voice could be played here, so read the answer below.",
    advice: { normal: "Cut the rice on the normal schedule", early: "Cut the ripe rice early" },
    why: {
      clear: "There is no sign of a storm or a large flood in the next 72 hours.",
      storm: "The flood risk is low, but a storm or heavy rain is forecast in the next 72 hours.",
      flood: "The flood risk is raised for the next 72 hours. Follow the official flood warnings too.",
    },
    breach: "Chance the embankment breaks, 72 hours", rain: "Rain in Tahirpur, next 72 hours", mm: (v: string) => `${v} mm`,
    score: "Agri-credit score", of: (v: string, max: string) => `${v} of ${max}`,
    loan: (rate: string) => `Demo loan at ${rate}%`, noLoan: "Not offered",
  },
  bn: {
    title: "বেচবেন, রাখবেন, না ট্রাকে পাঠাবেন?",
    lede: "একজন কৃষক বেছে নিন, চার এআই সহকারী হিসাব করে পরামর্শ দেবে।",
    choose: "কৃষক বেছে নিন",
    people: { rahim: "রহিম, আলু", abdul: "আব্দুল, ধান" },
    lot: { rahim: "৪০০ কেজি কার্ডিনাল আলু, মিঠাপুকুর, রংপুর", abdul: "৪ একর বোরো ধান, তাহিরপুর, সুনামগঞ্জ হাওর" },
    gloss: { rahim: "“এখন বেচব, না হিমাগারে রাখব?”", abdul: "“এখন কি কাটব?”" },
    button: "উত্তর দেখুন", again: "আবার হিসাব করুন", running: "হিসাব চলছে",
    agents: "চার এআই সহকারী কী কী করে",
    steps: {
      rahim: ["নমুনা তথ্য দেখে ফসলের মান যাচাই করে", "মধ্যস্বত্বভোগীর লাভ দেখায়", "হিমাগার আর যৌথ ট্রাকের খরচ তুলনা করে", "বন্যার ঝুঁকি আর ঋণ পাওয়ার যোগ্যতা দেখে"],
      abdul: ["ধানের আর্দ্রতা ও দানার প্রচলিত মাপ ধরে হিসাব করে", "মধ্যস্বত্বভোগীর লাভ দেখায়", "যৌথ ট্রাকের হিসাব করে (হিমাগারে শুধু আলু রাখা যায়)", "বন্যার ঝুঁকি আর ঋণ পাওয়ার যোগ্যতা দেখে"],
    },
    trace: "ওয়ার্কস্পেসে প্রতিটি ধাপ দেখুন",
    worth: (kg: string) => `${kg} কেজির জন্য কোন পথে কত টাকা`,
    abdulTitle: "আব্দুল তাঁর ধান নিয়ে কী করবেন",
    idle: "এখনো কোনো হিসাব হয়নি",
    idleText: { rahim: "কোন পথে কত টাকা, জানতে “উত্তর দেখুন” চাপুন।", abdul: "সহকারীরা কী পরামর্শ দেয়, জানতে “উত্তর দেখুন” চাপুন।" },
    notRun: "এখনো হয়নি", idleNote: "কেজিপ্রতি দাম এখানে দেখা যাবে",
    sending: "প্রশ্নটি সহকারীদের কাছে যাচ্ছে…",
    step: (n: string, total: string, title: string) => `ধাপ ${n}/${total}: ${title}`,
    live: (date: string) => `আনুমানিক হিসাব, ${date}`,
    liveAbdul: (date: string) => `আনুমানিক হিসাব, ${date}। প্রশ্নটি ধান কাটার মৌসুমের একটি নমুনা, বন্যার হিসাব আজকের।`,
    saved: (date: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${date}-এর সংরক্ষিত হিসাব`,
    failed: "সহকারীরা উত্তর দিতে পারেনি",
    recommended: "সুপারিশ",
    choice: { pool: () => "৫ টনের যৌথ ট্রাক", faria: () => "ফড়িয়ার কাছে বিক্রি", store: (d: string) => `হিমাগার, ${d} দিন` },
    poolNote: (net: string, freight: string) => `কেজিতে ${freight} ভাড়া বাদে ${net}`,
    fariaNote: (offer: string, floor: string, below: boolean) => (below ? `কেজিতে ${offer}, যা ${floor} উৎপাদন খরচের চেয়ে কম` : `কেজিতে ${offer}`),
    storeNote: (price: string, cost: string) => `তখন কেজিতে দাম ${price}; হিমাগার, পরিবহন ও পচনে বাদ যাবে ${cost}`,
    gain: (more: string) => `ফড়িয়ার দামের চেয়ে কেজিতে ${more} বেশি`,
    dest: (hub: string) => `একটি যৌথ ট্রাকে সরাসরি ${hub}`,
    listen: "বাংলায় শুনুন", fetching: "বাংলা কণ্ঠ আনা হচ্ছে…",
    noVoice: "এখানে বাংলা কণ্ঠ চালানো গেল না, উত্তরটি নিচে পড়ে নিন।",
    advice: { normal: "ধান স্বাভাবিক সময়েই কাটুন", early: "পাকা ধান আগেভাগে কেটে ফেলুন" },
    why: {
      clear: "আগামী ৭২ ঘণ্টায় ঝড় বা বড় বন্যার লক্ষণ নেই।",
      storm: "বন্যার ঝুঁকি কম, তবে আগামী ৭২ ঘণ্টায় ঝড় বা ভারী বৃষ্টির পূর্বাভাস আছে।",
      flood: "আগামী ৭২ ঘণ্টায় বন্যার ঝুঁকি বেড়েছে। সরকারি সতর্কবার্তাও মেনে চলুন।",
    },
    breach: "বাঁধ ভাঙার সম্ভাবনা, ৭২ ঘণ্টা", rain: "তাহিরপুরে বৃষ্টি, আগামী ৭২ ঘণ্টা", mm: (v: string) => `${v} মিমি`,
    score: "কৃষিঋণ স্কোর", of: (v: string, max: string) => `${max}-এর মধ্যে ${v}`,
    loan: (rate: string) => `ডেমো ঋণ, ${rate}% সুদে`, noLoan: "দেওয়া হয়নি",
  },
};

/** The scale the credit agent scores on (backend/agents/climate_credit_agent.py: 300 to 850). */
const SCORE_MAX = 850;

/** Pick a farmer, run the four agents on this server, and see what they advise. */
export function RunSection() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const traces = useAppState((s) => s.traces);
  const [person, setPerson] = useState<Person>("rahim");
  const [runs, setRuns] = useState<Partial<Record<Person, Run>>>({});
  const result = useRef<HTMLDivElement>(null);
  const run = runs[person];
  const running = run?.status === "running";
  const done = run?.status === "live" || run?.status === "cached";
  const preset = person === "rahim" ? RAHIM : ABDUL;

  const seen = useMemo(
    () => new Set(run ? traces.filter((e) => e.session_id === run.sessionId).map(nodeOf) : []),
    [traces, run],
  );
  const reached = PIPELINE.reduce<number>((at, node, i) => (seen.has(node.id) ? i : at), -1);

  const start = async () => {
    const who = person;
    const sessionId = `KNX-WEB-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    const finish = (rest: Omit<Run, "sessionId">) => setRuns((r) => ({ ...r, [who]: { sessionId, ...rest } }));
    finish({ status: "running" });
    setState({ activeSessionId: sessionId });
    try {
      if (who === "rahim") {
        const { facts, response } = await runPreset(RAHIM.id, rahimFrom, sessionId);
        setState({ lastVoice: response });
        finish({ status: "live", rahim: facts });
      } else {
        const { facts, response } = await runPreset(ABDUL.id, abdulFrom, sessionId);
        setState({ lastVoice: response });
        finish({ status: "live", abdul: facts });
      }
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) finish({ status: "failed", message: error.message });
      else finish({ status: "cached", rahim: RAHIM_SNAPSHOT, abdul: ABDUL_SNAPSHOT });
    }
    // On a phone the answer card is below the button: bring it into view.
    window.setTimeout(() => {
      const card = result.current;
      if (card && card.getBoundingClientRect().top > window.innerHeight * 0.7) {
        card.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    }, 50);
  };

  const kg = num(run?.rahim?.quantityKg ?? RAHIM_SNAPSHOT.quantityKg, lang);
  const note = run?.status === "cached" ? c.saved(priceDate(SNAPSHOT_DATE, lang)) : (person === "rahim" ? c.live : c.liveAbdul)(todayDate(lang));

  return (
    <section aria-labelledby="run-title" className={SECTION}>
      <Head id="run-title" title={c.title} lede={c.lede} sketch="harvest" />
      <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-[minmax(0,486fr)_minmax(0,690fr)]">
        <div className={cn(CARD, "reveal")}>
          <p className="t-small m-0 mb-2 font-semibold">{c.choose}</p>
          <Picker label={c.choose} value={person} onChange={setPerson} options={[{ value: "rahim", label: c.people.rahim }, { value: "abdul", label: c.people.abdul }]} />
          <p className="t-small m-0 mt-6 text-k-muted">{c.lot[person]}</p>
          <p lang="bn" className="voice t-voice m-0 mt-1">{preset.question}</p>
          <p className="t-body m-0 mt-1 text-k-muted">{c.gloss[person]}</p>
          <LimeButton icon={ArrowRight} busy={running} onClick={() => void start()} className="mt-6 w-full">{running ? c.running : done ? c.again : c.button}</LimeButton>
          <hr className="my-6 border-0 border-t border-k-line" />
          <h3 className="t-small m-0 font-semibold">{c.agents}</h3>
          <ol className="t-body m-0 mt-3 grid list-none gap-3 p-0">
            {c.steps[person].map((line, i) => {
              const at = PIPELINE.findIndex((n) => n.id === NODES[i]);
              const complete = done || (running && (reached > at || (seen.has(NODES[i]) && reached >= at)));
              const working = running && !complete && reached >= 0 && !NODES.slice(0, i).some((n) => !seen.has(n));
              return (
                <li key={i} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3">
                  <span className="grid h-6.5 place-items-center font-semibold text-k-muted">
                    {complete ? <CircleCheck className="size-5 text-k-ink" aria-hidden /> : working ? <Spinner /> : <span className="justify-self-start">{num(i + 1, lang)}</span>}
                  </span>
                  {line}
                </li>
              );
            })}
          </ol>
          <Link to="/os" className={cn(TEXT_LINK, "mt-4 -mb-2")}>{c.trace} <ArrowRight className="size-5" aria-hidden /></Link>
        </div>

        <div ref={result} aria-busy={running} className={cn(CARD, "reveal scroll-mt-24")}>
          <h3 className="t-h3 m-0">{person === "rahim" ? c.worth(kg) : c.abdulTitle}</h3>
          <div aria-live="polite">
            {done && <p className="t-small m-0 mt-1 text-k-muted">{note}</p>}
            {!done && (
              <div className={cn("mt-6 grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3 rounded-[0.875rem] p-4", run?.status === "failed" ? "bg-k-danger-bg text-k-danger" : "bg-k-soft")}>
                {running ? <span className="mt-1"><Spinner /></span> : <Truck className="mt-0.5 size-5" aria-hidden />}
                <div>
                  <p className="t-body m-0 font-semibold">{running ? c.running : run?.status === "failed" ? c.failed : c.idle}</p>
                  <p className="t-small m-0 mt-1">
                    {running ? (reached < 0 ? c.sending : c.step(num(reached + 1, lang), num(PIPELINE.length, lang), lang === "bn" ? PIPELINE[reached].title_bn : PIPELINE[reached].title))
                      : run?.status === "failed" ? run.message : c.idleText[person]}
                  </p>
                </div>
              </div>
            )}
          </div>
          {person === "rahim" ? <Choices facts={done ? run?.rahim ?? null : null} /> : done && run?.abdul && <Advice facts={run.abdul} />}
        </div>
      </div>
    </section>
  );
}

/** The three choices, best first in its own green box once a run is in; before that, three empty rows. */
function Choices({ facts: r }: { facts: RahimFacts | null }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const days = num((r ?? RAHIM_SNAPSHOT).horizonDays, lang);
  // Bars mount empty and grow once, so the comparison reads as it arrives.
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    if (!r) { setGrown(false); return; }
    const timer = window.setTimeout(() => setGrown(true), 30);
    return () => window.clearTimeout(timer);
  }, [r]);
  const best = r ? bestOf(r) : null;
  const perKg = (value: number) => taka(value, lang, Number.isInteger(value) ? 0 : 2);
  const value: Record<Choice, number> = { pool: r?.lotValueB2b ?? 0, faria: r?.spotValue ?? 0, store: r?.storageValue ?? 0 };
  const note: Record<Choice, string> = r
    ? {
        pool: c.poolNote(perKg(r.b2bNet), perKg(r.freight)),
        faria: c.fariaNote(perKg(r.offer), perKg(r.floor), r.offer < r.floor),
        store: r.futurePrice !== null ? c.storeNote(perKg(r.futurePrice), perKg(r.futurePrice - r.storageValue / r.quantityKg)) : "",
      }
    : { pool: c.idleNote, faria: c.idleNote, store: c.idleNote };
  const max = Math.max(value.pool, value.faria, value.store, 1);
  const order = (["pool", "faria", "store"] as Choice[]).sort((a, b) => Number(b === best) - Number(a === best));
  const gain = r && best && best !== "faria" ? value[best] / r.quantityKg - r.offer : 0;

  return (
    <ul className="m-0 mt-6 grid list-none gap-6 p-0">
      {order.map((key) => {
        const Icon = ICON[key];
        const top = key === best;
        return (
          <li key={key} className={cn(r && (top ? "rounded-[0.875rem] bg-k-success-bg p-4 sm:p-5" : "sm:px-5"))}>
            {top && <Recommended />}
            <div className={cn("flex items-center justify-between gap-x-4", top && "max-sm:flex-col max-sm:items-start")}>
              <span className="t-body flex min-w-0 items-center gap-3 font-semibold"><Icon className="size-5 shrink-0" aria-hidden /> {c.choice[key](days)}</span>
              {r
                ? <span className={cn("whitespace-nowrap tabular-nums", top ? "t-best" : "t-num-md")}>{taka(value[key], lang)}</span>
                : <span className="t-small whitespace-nowrap text-k-muted">{c.notRun}</span>}
            </div>
            <Bar pct={grown ? (value[key] / max) * 100 : 0} color={top ? "bg-k-good" : "bg-k-neutral"} className="mt-2" />
            <p className="t-small m-0 mt-2 text-k-muted">{note[key]}</p>
            {top && r && gain > 0 && <p className="t-body m-0 mt-3 font-semibold">{c.gain(taka(gain, lang, 2))}</p>}
            {top && key === "pool" && r && <p className="t-small m-0 mt-2 text-k-muted">{c.dest(hubName(r.bestHub, lang))}</p>}
            {top && r && <Listen text={r.spokenBn} />}
          </li>
        );
      })}
    </ul>
  );
}

function Advice({ facts: a }: { facts: AbdulFacts }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const low = a.alertLevel === null || a.alertLevel === "GREEN";
  const rows = [
    [c.breach, a.breachPct !== null ? `${num(a.breachPct, lang, 1)}%` : "-"],
    [c.rain, c.mm(num(a.rain72h, lang))],
    [c.score, a.creditScore !== null ? c.of(num(a.creditScore, lang), num(SCORE_MAX, lang)) : "-"],
    [c.loan(num(a.loanRate, lang)), a.loan !== null ? taka(a.loan, lang) : c.noLoan],
  ];
  return (
    <>
      <div className={cn("mt-6 rounded-[0.875rem] p-4 sm:p-5", low ? "bg-k-success-bg" : "bg-k-warning-bg")}>
        <Recommended />
        <h4 className="t-h3 m-0">{low ? c.advice.normal : c.advice.early}</h4>
        <p className="t-body m-0 mt-2">{!low ? c.why.flood : a.clear ? c.why.clear : c.why.storm}</p>
        <Listen text={a.advice} />
      </div>
      <FactRows rows={rows} className="mt-4 sm:px-5" />
    </>
  );
}

/** Label and value rows with a line between them. */
export function FactRows({ rows, className }: { rows: string[][]; className?: string }) {
  return (
    <dl className={cn("t-body m-0", className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-k-line py-3 last:border-0">
          <dt>{label}</dt>
          <dd className="m-0 text-right font-semibold whitespace-nowrap tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Recommended() {
  const c = useCopy(COPY);
  return <p className="t-small m-0 mb-3 inline-flex items-center gap-2 rounded-full bg-k-card px-3 py-1 font-semibold"><CircleCheck className="size-4" aria-hidden /> {c.recommended}</p>;
}

/** Reads the agents' spoken answer aloud: the device's Bangla voice, else the online one, else the text itself. */
function Listen({ text }: { text: string }) {
  const c = useCopy(COPY);
  const [state, setPlay] = useState<"idle" | "fetching" | "none">("idle");
  const play = async () => {
    if (!(await hasBanglaVoice())) setPlay("fetching");
    setPlay((await speak(text, "bn-BD", { online: true })) === "none" ? "none" : "idle");
  };
  return (
    <>
      <button type="button" onClick={() => void play()} disabled={state === "fetching"} className={cn(OUTLINE, "mt-3")}>
        {c.listen} {state === "fetching" ? <Spinner /> : <Volume2 className="size-5" aria-hidden />}
      </button>
      <div role="status">
        {state === "fetching" && <p className="t-small m-0 mt-2">{c.fetching}</p>}
        {state === "none" && <><p className="t-small m-0 mt-3">{c.noVoice}</p><p lang="bn" className="voice t-body m-0 mt-2">{text}</p></>}
      </div>
    </>
  );
}
