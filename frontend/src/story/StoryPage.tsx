import { ArrowRight, ArrowUp, ArrowUpRight, BookOpen, CalendarDays, CircleCheck, FileText, LayoutDashboard, Smartphone, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { api } from "../api/client";
import { AppDownload } from "../components/AppDownload";
import { ModelStatusStrip } from "../components/ModelStatusStrip";
import site from "../data/site.json";
import { cn, tk } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { AskBox } from "./AskBox";
import { LADDER_SNAPSHOT, type RahimFacts } from "./data";
import { Doodle } from "./Doodles";
import { HaorCard } from "./HaorCard";
import { Hero } from "./Hero";
import { LandingVideo } from "./LandingVideo";
import { LiveDecisionCard } from "./LiveDecisionCard";
import { useReveal, useSmoothScroll } from "./motion";
import { PipelineSection } from "./PipelineSection";
import { QuotaCard } from "./QuotaCard";
import { RolesSection } from "./RolesSection";
import { RouteGraphic } from "./RouteGraphic";
import { SyndicateCard } from "./SyndicateCard";
import { TeamSection } from "./TeamSection";
import { useLive } from "./useLive";

type AgentId = "grader" | "market" | "store" | "flood";
type StartId = "os" | "app" | "guide" | "docs";

const COPY = {
  en: {
    title: "Fair prices for Bangladesh's farmers",
    lede: "KrishiNexus helps Bangladeshi smallholder farmers sell and store potatoes, rice and vegetables. Ask in Bangla, see what each choice pays, and book a shared truck or cold store.",
    os: "Open the live workspace",
    introLabel: "Who KrishiNexus is for",
    rahim: "Rahim",
    rahimRole: "Potato farmer, Mithapukur, Rangpur",
    rahimNote: "Illustrative farmer from the demo data",
    whyTitle: "Why we built KrishiNexus",
    why: (farm: string, retail: string) => `A kilo of potato leaves the farm at ${farm} and reaches the shopper at ${retail}. Five traders in between share the difference. A farmer like Rahim sells at the gate because he cannot see the Dhaka price, the cold store has no slot for him, and a flood could take the crop. KrishiNexus shows him all three in Bangla, and he decides.`,
    readMore: "See who takes the difference",
    startTitle: "Start here",
    start: {
      os: { name: "Live workspace", line: "Run the four agents on this server: grade a lot, price the market, book cold storage and check the flood." },
      app: { name: "Android app", line: "The same account in the field: ask by voice in Bangla, grade with the camera, sell, deliver and get paid." },
      guide: { name: "User guide", line: "Plain steps for farmers, buyers, truck drivers, co-ops, cold stores and banks." },
      docs: { name: "Whitepaper", line: "Every tool and AI layer, callable live, with the metrics and the regression suite." },
    },
    agentsTitle: "The four agents",
    agentsMore: "Tools and evals, in the whitepaper",
    agents: {
      grader: { name: "Grades the lot from a photo", by: "Optical grader" },
      market: { name: "Shows the middleman's markup", by: "Market agent" },
      store: { name: "Prices cold storage against a pooled truck", by: "Cold-chain agent" },
      flood: { name: "Checks flood risk and credit", by: "Flood and credit agent" },
    },
    gapTitle: "Where the money goes",
    problem: "The problem in 30 seconds",
    problemLabel: "Video: the problem KrishiNexus solves, in 30 seconds",
    coldTitle: "Cold stores and floods",
    decisionTitle: "Run one farmer's decision",
    decisionLede: "Pick a farmer and run the four agents on this server. Rahim's run ends with his potatoes on the shared truck.",
    askTitle: "Ask a farming question",
    showcase: "Showcase",
    showcaseDate: "26 December 2026",
    showcaseLine: "International AI Builders Congress 2026, AgriSphere AI track, FarmMarket, at Daffodil International University.",
    statsTitle: "The road from field to shopper",
    statsLede: "One kilo of potato on the seeded DAM market snapshot the agents read. Figures cited in brief.",
    stats: { farm: "Paid at the farm gate, per kilo", retail: "Paid by the shopper in Dhaka, per kilo", markup: "Markup from field to shopper", share: "Share of the shopper's taka the farmer keeps" },
    appTitle: "Take KrishiNexus to the field",
    appLede: "The Android app uses the same account as the website, so a farmer can start on a phone and finish at the union kiosk.",
    appPoints: ["Ask in Bangla or a regional dialect, by voice", "Grade a crop with the phone's camera", "Sell to a buyer, book the truck and get paid", "Works offline at a union kiosk"],
    guide: "How to install it, step by step",
    toolsTitle: "Three tool servers the agents call",
    toolsLede: "Each agent answers from these tools, never from memory. Call any of them live in the whitepaper.",
    servers: { market: "Market and syndicate", cold: "Cold chain and storage", weather: "Weather and flood" },
    hoodTitle: "How it works",
    computing: "computing",
    evals: (faithfulness: string, regression: string) => `Measured on this server just now: faithfulness ${faithfulness}, seeded regression cases passed ${regression}.`,
    demoTitle: "Watch the demo",
    demoLede: "Three minutes on the live site: a farmer asks in his dialect, the agents decide, a buyer bids, a driver delivers and the payment is released.",
    demoLabel: "Video: KrishiNexus OS demo",
    captions: "English captions are on; the player's menu turns them off.",
    toTop: "Back to top",
  },
  bn: {
    title: "বাংলাদেশের কৃষকের জন্য ন্যায্য দাম",
    lede: "কৃষিনেক্সাস ছোট কৃষককে আলু, ধান ও সবজি বেচতে আর রাখতে সাহায্য করে। বাংলায় প্রশ্ন করুন, কোন পথে কত টাকা আসবে দেখুন, আর যৌথ ট্রাক বা হিমাগারে জায়গা নিন।",
    os: "লাইভ ওয়ার্কস্পেস খুলুন",
    introLabel: "কৃষিনেক্সাস কার জন্য",
    rahim: "রহিম",
    rahimRole: "আলুচাষি, মিঠাপুকুর, রংপুর",
    rahimNote: "ডেমো ডেটার উদাহরণ কৃষক",
    whyTitle: "কেন কৃষিনেক্সাস বানালাম",
    why: (farm: string, retail: string) => `মাঠ থেকে এক কেজি আলু বের হয় ${farm} দামে, ক্রেতার হাতে পৌঁছায় ${retail} দামে। মাঝের পাঁচ ব্যবসায়ী ফারাকটা ভাগ করে নেন। রহিমের মতো কৃষক ভিটায় বেচে দেন, কারণ তিনি ঢাকার দাম দেখতে পান না, হিমাগারে জায়গা পান না, বন্যার ঝুঁকিও নিতে পারেন না। কৃষিনেক্সাস এই তিনটি তথ্য তাঁর ভাষায় তাঁর হাতে দেয়, সিদ্ধান্ত তিনিই নেন।`,
    readMore: "ফারাকটা কে নেয় দেখুন",
    startTitle: "এখান থেকে শুরু",
    start: {
      os: { name: "লাইভ ওয়ার্কস্পেস", line: "এই সার্ভারে চার এজেন্ট চালান: লট গ্রেড, বাজারদর, হিমাগার বুকিং আর বন্যার খবর।" },
      app: { name: "অ্যান্ড্রয়েড অ্যাপ", line: "মাঠে একই অ্যাকাউন্ট: মুখে বাংলায় প্রশ্ন, ক্যামেরায় গ্রেড, বিক্রি, ডেলিভারি আর টাকা।" },
      guide: { name: "ব্যবহার নির্দেশিকা", line: "কৃষক, ক্রেতা, ট্রাকচালক, সমবায়, হিমাগার ও ব্যাংকের জন্য সহজ ধাপ।" },
      docs: { name: "শ্বেতপত্র", line: "প্রতিটি টুল ও এআই স্তর লাইভ চালানো যায়, সঙ্গে মেট্রিক আর রিগ্রেশন।" },
    },
    agentsTitle: "চার এজেন্ট",
    agentsMore: "শ্বেতপত্রে টুল ও ইভাল",
    agents: {
      grader: { name: "ছবি দেখে লট গ্রেড করে", by: "অপটিক্যাল গ্রেডার" },
      market: { name: "মধ্যস্বত্বভোগীর লাভ দেখায়", by: "বাজার এজেন্ট" },
      store: { name: "হিমাগার আর যৌথ ট্রাকের হিসাব মেলায়", by: "কোল্ড-চেইন এজেন্ট" },
      flood: { name: "বন্যার ঝুঁকি আর ঋণ যাচাই করে", by: "বন্যা ও ঋণ এজেন্ট" },
    },
    gapTitle: "টাকা যায় কোথায়",
    problem: "৩০ সেকেন্ডে সমস্যাটি",
    problemLabel: "ভিডিও: কৃষিনেক্সাস যে সমস্যার সমাধান করে, ৩০ সেকেন্ডে",
    coldTitle: "হিমাগার আর বন্যা",
    decisionTitle: "একজন কৃষকের সিদ্ধান্ত চালান",
    decisionLede: "একজন কৃষক বেছে নিয়ে এই সার্ভারেই চার এজেন্ট চালান। রহিমের উত্তর এলে তাঁর আলু ট্রাকে ওঠে।",
    askTitle: "কৃষির প্রশ্ন করুন",
    showcase: "প্রদর্শনী",
    showcaseDate: "২৬ ডিসেম্বর ২০২৬",
    showcaseLine: "ইন্টারন্যাশনাল এআই বিল্ডার্স কংগ্রেস ২০২৬, এগ্রিস্ফিয়ার এআই ট্র্যাক, ফার্মমার্কেট, ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটিতে।",
    statsTitle: "মাঠ থেকে ক্রেতার পথ",
    statsLede: "এজেন্টরা যে কৃষি বিপণন অধিদপ্তরের (DAM) বাজারদরের সিডেড তথ্য পড়ে, তাতে এক কেজি আলু। সংখ্যাগুলো ব্রিফ থেকে নেওয়া।",
    stats: { farm: "মাঠে কৃষকের কেজিপ্রতি দাম", retail: "ঢাকায় ক্রেতার কেজিপ্রতি দাম", markup: "মাঠ থেকে ক্রেতা পর্যন্ত বাড়তি দাম", share: "ক্রেতার টাকার যে অংশ কৃষক পান" },
    appTitle: "কৃষিনেক্সাস মাঠে নিয়ে যান",
    appLede: "অ্যান্ড্রয়েড অ্যাপে ওয়েবসাইটের একই অ্যাকাউন্ট চলে, তাই কৃষক ফোনে শুরু করে ইউনিয়ন কিয়স্কে শেষ করতে পারেন।",
    appPoints: ["মুখে বাংলায় বা আঞ্চলিক ভাষায় প্রশ্ন", "ফোনের ক্যামেরায় ফসল গ্রেড", "ক্রেতার কাছে বিক্রি, ট্রাক বুকিং আর টাকা পাওয়া", "ইউনিয়ন কিয়স্কে ইন্টারনেট ছাড়াও চলে"],
    guide: "কীভাবে ইনস্টল করবেন, ধাপে ধাপে",
    toolsTitle: "এজেন্টরা যে তিন টুল সার্ভার ডাকে",
    toolsLede: "প্রতিটি এজেন্ট এই টুলগুলো থেকেই উত্তর দেয়, স্মৃতি থেকে নয়। শ্বেতপত্রে যেকোনোটি লাইভ চালান।",
    servers: { market: "বাজার ও সিন্ডিকেট", cold: "কোল্ড চেইন ও হিমাগার", weather: "আবহাওয়া ও বন্যা" },
    hoodTitle: "কীভাবে কাজ করে",
    computing: "হিসাব হচ্ছে",
    evals: (faithfulness: string, regression: string) => `এই সার্ভারে এইমাত্র মাপা: ফেইথফুলনেস ${faithfulness}, সিডেড রিগ্রেশনে পাস ${regression}।`,
    demoTitle: "ডেমো দেখুন",
    demoLede: "চালু সাইটে তিন মিনিট: কৃষক নিজের ভাষায় প্রশ্ন করেন, এজেন্টরা সিদ্ধান্ত দেয়, ক্রেতা দর দেন, চালক পৌঁছে দেন, আর টাকা ছাড় হয়।",
    demoLabel: "ভিডিও: কৃষিনেক্সাস ওএস ডেমো",
    captions: "ইংরেজি ক্যাপশন চালু আছে; প্লেয়ারের মেনু থেকে বন্ধ করা যায়।",
    toTop: "উপরে যান",
  },
};

const START: { id: StartId; icon: LucideIcon; to?: string; href?: string }[] = [
  { id: "os", icon: LayoutDashboard, to: "/os" },
  { id: "app", icon: Smartphone, href: site.apk },
  { id: "guide", icon: BookOpen, to: "/guide" },
  { id: "docs", icon: FileText, to: "/docs" },
];

// Gemini-generated illustrative scenes, except haat-market (a real photo, Unsplash License); see public/photos/CREDITS.txt.
const AGENTS: { id: AgentId; photo: string }[] = [
  { id: "grader", photo: "/photos/potato-grading.webp" },
  { id: "market", photo: "/photos/haat-market.webp" },
  { id: "store", photo: "/photos/cold-storage.webp" },
  { id: "flood", photo: "/photos/haor-dusk.webp" },
];

// The tool titles as the MCP servers publish them (backend/mcp_servers); proper names, so the same in both languages.
const SERVERS: { id: "market" | "cold" | "weather"; tools: string[] }[] = [
  { id: "market", tools: ["Daily commodity price spread", "Detect syndicate markup anomaly", "Find optimal selling hub", "Historical seasonal price curve"] },
  { id: "cold", tools: ["Query BCSA cold-storage smallholder quota", "Cold-chamber MQTT telemetry", "Dynamic shelf life and lambda_rot", "Reserve pooled smallholder storage slot"] },
  { id: "weather", tools: ["Current weather (Open-Meteo)", "Hourly weather for a date range", "Haor flash-flood embankment breach risk", "River discharge forecast (GloFAS)", "Trigger 72-hour early harvest window", "Crop vapour-pressure-deficit stress"] },
];

/** The two numbers the old hero pills showed, as one measured line: the same live calls, the same fallbacks. */
function EvalsLine() {
  const c = useCopy(COPY);
  const metrics = useLive("metrics", () => api.evalMetrics(), () => null);
  const regression = useLive("regression", () => api.runRegression(20), () => null);
  const faithfulness = metrics.data?.metrics.find((m) => m.name === "faithfulness");
  const f = faithfulness ? faithfulness.value.toFixed(2) : metrics.status === "loading" ? c.computing : "-";
  const r = regression.data ? `${regression.data.passed}/${regression.data.total_cases}` : regression.status === "loading" ? c.computing : "-";
  return (
    <p className="surface m-0 flex items-start gap-2.5 px-4 py-3 text-sm text-ink">
      <CircleCheck className={cn("mt-0.5 size-4 shrink-0", metrics.status === "live" ? "text-emerald-700" : "text-slate-500")} aria-hidden />
      <span className="min-w-0">{c.evals(f, r)}</span>
    </p>
  );
}

const WRAP = "mx-auto max-w-[105rem] px-4 sm:px-6";
const SECTION = cn(WRAP, "py-10 sm:py-14");
const H2 = "reveal m-0 text-3xl tracking-tight text-balance text-ink sm:text-[2.4rem] sm:leading-tight";
const LEDE = "m-0 text-base text-muted sm:text-lg";

/** Pill buttons with a round arrow badge: lime for the one main action, outlined for the rest. */
const PILL = "group inline-flex min-h-12 items-center gap-3 rounded-full py-1.5 pr-1.5 pl-6 text-base font-semibold no-underline transition-colors";
const PILL_LINE = cn(PILL, "border border-[#96c0a4] text-ink hover:bg-white");
function PillArrow({ light }: { light?: boolean }) {
  return (
    <span aria-hidden className={cn("grid size-9 place-items-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5",
      light ? "border border-white/40" : "border border-[#96c0a4]")}>
      <ArrowUpRight className="size-4" />
    </span>
  );
}

/** The heading row every section opens with: the title on the left, an outlined pill on the right. */
function Head({ id, title, action, light }: { id: string; title: string; action?: { to: string; label: string }; light?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 id={id} className={cn(H2, light && "text-white")}>{title}</h2>
      {action && <Link to={action.to} className={cn("reveal", light ? cn(PILL, "border border-white/40 text-white hover:bg-white/10") : PILL_LINE)}>
        {action.label} <PillArrow light={light} />
      </Link>}
    </div>
  );
}

/** A section: the heading row, then what is said beside it in the left column and the cards to its right. The left
 *  column stays in view while its cards scroll. */
function Ledger({ id, title, aside, action, children }: {
  id: string; title: string; aside?: ReactNode; action?: { to: string; label: string }; children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={SECTION}>
      <Head id={id} title={title} action={action} />
      {/* Grid gaps, not margins: the headings and sheets reset their own margins. */}
      <div className="mt-8 grid items-start gap-x-10 gap-y-6 lg:grid-cols-12">
        <div className="reveal grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)] lg:col-span-4">{aside}</div>
        <div className="reveal grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 lg:col-span-8">{children}</div>
      </div>
    </section>
  );
}
// Margin scenes sit under what the margin column says, as wide as the column, on wide screens only.
const MARGIN_SCENE = "mt-4 w-full text-ink/60 max-lg:hidden";

/** The round teal button in the bottom-right corner, once the page has scrolled past the first screen. */
function BackToTop() {
  const c = useCopy(COPY);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button type="button" aria-label={c.toTop} title={c.toTop} onClick={() => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className={cn("fixed right-5 bottom-5 z-30 grid size-12 place-items-center rounded-full bg-brand-deep text-white shadow-lift transition-[opacity,transform,background-color] duration-200 hover:bg-emerald-800 print:hidden",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}

export default function StoryPage() {
  const c = useCopy(COPY);
  const page = useRef<HTMLElement>(null);
  // Rahim's latest routed decision, shared by the live card (which runs the agents) and the route graphic (which drives it).
  const [rahim, setRahim] = useState<{ facts: RahimFacts; run: number } | null>(null);
  // The model servers sleep when idle: ask them to start now, so the first question does not wait for a cold start.
  useEffect(() => api.warm(), []);
  // /#agents-title from another page: this page is a lazy chunk, so the browser's own jump ran before the id existed.
  useEffect(() => { const id = location.hash.slice(1); if (id) document.getElementById(id)?.scrollIntoView({ block: "start" }); }, []);
  useSmoothScroll();
  useReveal(page);
  const stats = [
    { value: tk(LADDER_SNAPSHOT.grower), label: c.stats.farm },
    { value: tk(LADDER_SNAPSHOT.retail), label: c.stats.retail },
    { value: `${Math.round(LADDER_SNAPSHOT.markupPct)}%`, label: c.stats.markup },
    { value: `${Math.round(LADDER_SNAPSHOT.farmerSharePct)}%`, label: c.stats.share },
  ];
  return (
    // clip, not hidden: the plants may cross the page edge, and the sticky columns keep working.
    <main id="main" ref={page} className="story overflow-x-clip">
      <Hero id="hero-title" title={c.title} lede={c.lede} action={{ to: "/os", label: c.os }}
        photos={["paddy-village", "haor-dusk", "cold-storage", "haat-market"]} />

      {/* A portrait card and a message card, the way a welcome row opens; watercolour plants grow in from both edges. */}
      <section aria-label={c.introLabel} className={cn(WRAP, "relative py-12 sm:py-16")}>
        <img src="/leaves/paddy.webp" alt="" className="leaf -bottom-10 -left-28 w-[min(24rem,22vw)] max-xl:hidden" />
        <img src="/leaves/vine.webp" alt="" className="leaf -top-24 -right-24 w-[min(30rem,28vw)] max-xl:hidden" />
        <div className="reveal-group relative z-10 grid items-stretch gap-5 lg:grid-cols-12">
          <figure className="surface m-0 flex flex-col items-center justify-center gap-3 p-6 text-center lg:col-span-4">
            <img src="/photos/farmer-rahim.webp" alt="" width={720} height={720} loading="lazy"
              className="size-40 rounded-full border-4 border-white object-cover shadow-card sm:size-44" />
            <figcaption>
              <p className="m-0 text-xl font-bold text-ink">{c.rahim}</p>
              <p className="m-0 text-sm text-muted">{c.rahimRole}</p>
              <p className="m-0 mt-1 text-xs text-slate-500">{c.rahimNote}</p>
            </figcaption>
          </figure>
          <div className="surface flex flex-col gap-4 p-6 sm:p-8 lg:col-span-8">
            <h2 className="m-0 text-2xl font-bold tracking-tight text-ink">{c.whyTitle}</h2>
            <p className="m-0 text-base leading-relaxed text-muted">{c.why(tk(LADDER_SNAPSHOT.grower), tk(LADDER_SNAPSHOT.retail))}</p>
            <a href="#gap-title" className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-brand no-underline hover:underline">
              {c.readMore} <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </div>
      </section>

      {/* Four bordered link cards: where to go first. */}
      <section aria-labelledby="start-title" className={SECTION}>
        <Head id="start-title" title={c.startTitle} />
        <ul className="reveal-group m-0 mt-8 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {START.map(({ id, icon: Icon, to, href }) => {
            const inner = <>
              <span className="flex items-center gap-2 text-lg font-bold text-ink"><Icon className="size-5 shrink-0 text-brand" aria-hidden /> {c.start[id].name}</span>
              <span className="text-sm leading-relaxed text-muted">{c.start[id].line}</span>
              <ArrowUpRight className="mt-auto size-5 self-end text-brand transition-transform group-hover:translate-x-0.5" aria-hidden />
            </>;
            const cls = "surface group flex h-full min-h-44 flex-col gap-3 p-6 no-underline transition-colors hover:bg-white";
            return <li key={id} className="min-w-0">{to ? <Link to={to} className={cls}>{inner}</Link> : <a href={href} className={cls}>{inner}</a>}</li>;
          })}
        </ul>
      </section>

      {/* Dark teal picture cards, one per agent. */}
      <section aria-labelledby="agents-title" className={SECTION}>
        <Head id="agents-title" title={c.agentsTitle} action={{ to: "/docs", label: c.agentsMore }} />
        <ul className="reveal-group m-0 mt-8 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS.map(({ id, photo }) => (
            <li key={id} className="min-w-0">
              <Link to="/docs" className="group flex h-full flex-col overflow-hidden rounded-[16px] bg-brand-deep text-white no-underline">
                <div className="overflow-hidden">
                  <img src={photo} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-opacity group-hover:opacity-90" />
                </div>
                <div className="flex flex-1 flex-col gap-4 p-5">
                  <h3 className="m-0 text-lg leading-snug font-bold text-white">{c.agents[id].name}</h3>
                  <div className="mt-auto flex items-center gap-3">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[#bdec3c] text-sm font-bold text-[#073d3d]">{AGENTS.findIndex((a) => a.id === id) + 1}</span>
                    <span className="min-w-0 text-sm leading-tight">
                      <span className="block font-semibold">{c.agents[id].by}</span>
                    </span>
                    <span aria-hidden className="ml-auto grid size-9 shrink-0 place-items-center rounded-full border border-white/40 transition-transform group-hover:translate-x-0.5"><ArrowUpRight className="size-4" /></span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* The road sits above the card that drives it, so it stays in view while the answer grows below. */}
      <Ledger id="decision-title" title={c.decisionTitle} aside={<>
        <p className={LEDE}>{c.decisionLede}</p>
        <Doodle name="market" className={MARGIN_SCENE} />
      </>}>
        <RouteGraphic decision={rahim?.facts ?? null} runId={rahim?.run ?? 0} />
        <LiveDecisionCard onRahim={(facts) => setRahim((prev) => ({ facts, run: (prev?.run ?? 0) + 1 }))} />
      </Ledger>

      <Ledger id="gap-title" title={c.gapTitle} aside={<>
        <LandingVideo name="problem-30s" label={c.problemLabel}
          title={<h3 className="m-0 mb-2 text-lg font-semibold text-ink">{c.problem}</h3>}>
          {c.captions}
        </LandingVideo>
        <Doodle name="harvest" className={MARGIN_SCENE} />
      </>}>
        <SyndicateCard />
      </Ledger>

      <Ledger id="cold-title" title={c.coldTitle} aside={<>
        <QuotaCard />
        <Doodle name="haor" className={MARGIN_SCENE} />
      </>}>
        <HaorCard />
      </Ledger>

      <RolesSection />

      {/* The question box beside a poster for the showcase, the way a notice board sits beside its pinned poster. */}
      <section id="ask" aria-label={c.askTitle} className={SECTION}>
        <div className="reveal-group grid items-start gap-5 lg:grid-cols-12">
          <AskBox className="p-5 sm:p-7 lg:col-span-8" />
          <aside className="surface overflow-hidden lg:col-span-4">
            <img src="/photos/cold-storage.webp" alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" />
            <div className="p-5">
              <p className="m-0 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-brand">
                <CalendarDays className="size-3.5" aria-hidden /> {c.showcase} · {c.showcaseDate}
              </p>
              <p className="m-0 mt-3 text-base leading-snug font-semibold text-ink">{c.showcaseLine}</p>
            </div>
          </aside>
        </div>
      </section>

      {/* Full-bleed haor at dusk under a dark wash: the title, then four figures on glass cards. */}
      <section aria-labelledby="stats-title" className="on-brand relative isolate my-6 overflow-hidden py-20 sm:py-28">
        <img src="/photos/haor-dusk.webp" alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[#041f1e]/70" />
        <div className={WRAP}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="stats-title" className="reveal m-0 max-w-[16ch] text-4xl tracking-tight text-white sm:text-6xl">{c.statsTitle}</h2>
            <p className="reveal m-0 max-w-[26rem] text-base text-emerald-50 sm:text-right">{c.statsLede}</p>
          </div>
          <ul className="reveal-group m-0 mt-12 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((s, i) => (
              <li key={i} className="rounded-[16px] bg-[#041f1e]/80 p-6">
                <p className="num m-0 text-4xl text-white sm:text-5xl">{s.value}</p>
                <p className="m-0 mt-4 text-sm text-emerald-50/85">{s.label}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <TeamSection />

      {/* The app on a dark teal panel: a collage of field photos on the left, the pitch and checklist on the right. */}
      <section aria-labelledby="app-heading" className={SECTION}>
        <div className="on-brand relative isolate grid items-center gap-10 overflow-hidden rounded-[22px] bg-brand-deep p-6 sm:p-10 lg:grid-cols-2 lg:p-14">
          <div aria-hidden className="reveal-group grid h-full min-h-80 grid-cols-3 grid-rows-3 gap-3 max-sm:hidden">
            <img src="/photos/farmer-rahim.webp" alt="" loading="lazy" className="col-span-2 row-span-2 size-full rounded-[18px] rounded-tr-[90px] object-cover" />
            <img src="/photos/potato-grading.webp" alt="" loading="lazy" className="row-span-2 size-full rounded-[18px] object-cover" />
            <img src="/photos/haat-market.webp" alt="" loading="lazy" className="col-span-3 size-full rounded-[18px] object-cover" />
          </div>
          <div className="min-w-0">
            <h2 id="app-heading" className="reveal m-0 text-3xl tracking-tight text-white sm:text-[2.4rem] sm:leading-tight">{c.appTitle}</h2>
            <p className="reveal m-0 mt-4 max-w-[40rem] text-base leading-relaxed text-emerald-50">{c.appLede}</p>
            <ul className="reveal-group m-0 mt-6 grid list-none gap-3 p-0">
              {c.appPoints.map((point, i) => (
                <li key={i} className="flex items-start gap-3 text-base text-white">
                  <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-[#bdec3c]" /> {point}
                </li>
              ))}
            </ul>
            <div className="reveal mt-8 flex flex-wrap items-center gap-3">
              <AppDownload dark />
              <Link to="/guide#app" className={cn(PILL, "border border-white/40 text-white hover:bg-white/10")}>{c.guide} <PillArrow light /></Link>
            </div>
          </div>
        </div>
      </section>

      {/* One card per tool server, its tools listed with a pen drawing in the corner. */}
      <section aria-labelledby="tools-title" className={SECTION}>
        <Head id="tools-title" title={c.toolsTitle} action={{ to: "/docs", label: c.agentsMore }} />
        <p className={cn(LEDE, "reveal mt-3 max-w-[48rem]")}>{c.toolsLede}</p>
        <ul className="reveal-group m-0 mt-8 grid list-none gap-5 p-0 lg:grid-cols-3">
          {SERVERS.map((s) => (
            <li key={s.id} className="surface p-6">
              <h3 className="m-0 text-lg font-bold text-ink">{c.servers[s.id]}</h3>
              <ul className="m-0 mt-4 list-none p-0">
                {s.tools.map((tool) => (
                  <li key={tool} lang="en" className="border-t border-line py-2 text-sm text-ink">{tool}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <Ledger id="hood-title" title={c.hoodTitle} aside={<EvalsLine />}>
        <PipelineSection />
        <ModelStatusStrip />
      </Ledger>

      {/* The demo: a short pitch on the left, the player on the right. Hidden with the video file. */}
      <LandingVideo name="krishinexus-demo" label={c.demoLabel}
        className={cn(SECTION, "grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:[&_figcaption]:col-start-2 [&_video]:rounded-[22px]")}
        title={<div className="min-w-0">
          <h2 className="m-0 text-3xl tracking-tight text-ink sm:text-[2.4rem] sm:leading-tight">{c.demoTitle}</h2>
          <p className={cn(LEDE, "mt-3")}>{c.demoLede}</p>
        </div>}>
        {c.captions}
      </LandingVideo>

      <BackToTop />
    </main>
  );
}
