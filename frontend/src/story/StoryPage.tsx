import { ArrowRight, CircleCheck, Download, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "../api/client";
import { AppDownload } from "../components/AppDownload";
import { ModelStatusStrip } from "../components/ModelStatusStrip";
import site from "../data/site.json";
import { cn, tk } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { useAppState } from "../state/store";
import { AskBox } from "./AskBox";
import { LADDER_SNAPSHOT, type RahimFacts } from "./data";
import { HaorCard } from "./HaorCard";
import { LandingVideo } from "./LandingVideo";
import { LiveDecisionCard } from "./LiveDecisionCard";
import { PipelineSection } from "./PipelineSection";
import { QuotaCard } from "./QuotaCard";
import { RolesSection } from "./RolesSection";
import { RouteGraphic } from "./RouteGraphic";
import { SyndicateCard } from "./SyndicateCard";
import { TeamSection } from "./TeamSection";
import { useLive } from "./useLive";

const COPY = {
  en: {
    title: "Sell your crop at a fair price, not the middleman's.",
    lede: "KrishiNexus helps Bangladeshi smallholder farmers sell and store potatoes, rice and vegetables. Ask in Bangla, see what each choice pays, and book a shared truck or cold store.",
    os: "Open the live workspace",
    docs: "Read the whitepaper",
    gapTitle: "Where the money goes",
    gap: (farm: string, retail: string) => `A kilo of potato leaves the farm at ${farm} and reaches the shopper at ${retail}. Five traders in between share the difference.`,
    problem: "The problem in 30 seconds",
    problemLabel: "Video: the problem KrishiNexus solves, in 30 seconds",
    coldTitle: "Cold stores and floods",
    demoTitle: "Watch the demo",
    demoLede: "Three minutes on the live site: a farmer asks in his dialect, the agents decide, a buyer bids, a driver delivers and the payment is released.",
    demoLabel: "Video: KrishiNexus OS demo",
    captions: "English captions are on; the player's menu turns them off.",
    appTitle: "Take KrishiNexus to the field",
    appLede: "The Android app uses the same account: ask in Bangla by voice, grade a crop with the phone's camera, sell, deliver and get paid.",
    guide: "How to install it, step by step",
    hoodTitle: "Under the hood",
    computing: "computing",
    evals: (faithfulness: string, regression: string) => `Measured on this server just now: faithfulness ${faithfulness}, seeded regression cases passed ${regression}.`,
    hoodDocs: "Tools and evals, in the whitepaper",
    footer: { team: "Team", guide: "User guide", docs: "Whitepaper", app: "Get the Android app" },
    congress: "International AI Builders Congress 2026 · AgriSphere AI → FarmMarket · Showcase on 26 December 2026 at Daffodil International University.",
  },
  bn: {
    title: "ফসলের ন্যায্য দাম পান, মধ্যস্বত্বভোগীর দামে নয়।",
    lede: "কৃষিনেক্সাস ছোট কৃষককে আলু, ধান ও সবজি বেচতে আর রাখতে সাহায্য করে। বাংলায় প্রশ্ন করুন, কোন পথে কত টাকা আসবে দেখুন, আর যৌথ ট্রাক বা হিমাগারে জায়গা নিন।",
    os: "লাইভ কাজের জায়গা খুলুন",
    docs: "শ্বেতপত্র পড়ুন",
    gapTitle: "টাকা যায় কোথায়",
    gap: (farm: string, retail: string) => `খামার থেকে এক কেজি আলু বের হয় ${farm} দামে, ক্রেতার হাতে পৌঁছায় ${retail} দামে। মাঝের পাঁচ ব্যবসায়ী ফারাকটা ভাগ করে নেন।`,
    problem: "৩০ সেকেন্ডে সমস্যাটি",
    problemLabel: "ভিডিও: কৃষিনেক্সাস যে সমস্যার সমাধান করে, ৩০ সেকেন্ডে",
    coldTitle: "হিমাগার আর বন্যা",
    demoTitle: "ডেমো দেখুন",
    demoLede: "চালু সাইটে তিন মিনিট: কৃষক নিজের ভাষায় প্রশ্ন করেন, এজেন্টরা সিদ্ধান্ত দেয়, ক্রেতা দর দেন, চালক পৌঁছে দেন, আর টাকা ছাড় হয়।",
    demoLabel: "ভিডিও: কৃষিনেক্সাস ওএস ডেমো",
    captions: "ইংরেজি ক্যাপশন চালু আছে; প্লেয়ারের মেনু থেকে বন্ধ করা যায়।",
    appTitle: "কৃষিনেক্সাস মাঠে নিয়ে যান",
    appLede: "অ্যান্ড্রয়েড অ্যাপে একই অ্যাকাউন্ট চলে: মুখে বাংলায় প্রশ্ন, ফোনের ক্যামেরায় ফসল গ্রেডিং, বিক্রি, ডেলিভারি আর টাকা পাওয়া।",
    guide: "কীভাবে ইনস্টল করবেন, ধাপে ধাপে",
    hoodTitle: "ভেতরের কাজ",
    computing: "হিসাব হচ্ছে",
    evals: (faithfulness: string, regression: string) => `এই সার্ভারে এইমাত্র মাপা: ফেইথফুলনেস ${faithfulness}, সিডেড রিগ্রেশনে পাস ${regression}।`,
    hoodDocs: "শ্বেতপত্রে টুল ও ইভাল",
    footer: { team: "দল", guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", app: "অ্যান্ড্রয়েড অ্যাপ নিন" },
    congress: "ইন্টারন্যাশনাল এআই বিল্ডার্স কংগ্রেস ২০২৬ · এগ্রিস্ফিয়ার এআই → ফার্মমার্কেট · প্রদর্শনী ২৬ ডিসেম্বর ২০২৬, ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি।",
  },
};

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

const SECTION = "mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12";
const H2 = "m-0 text-3xl font-semibold tracking-tight text-ink sm:text-4xl";
const LEDE = "m-0 mt-3 max-w-[48rem] text-base text-muted sm:text-lg";

export default function StoryPage() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  // Rahim's latest routed decision, shared by the live card (which runs the agents) and the route graphic (which drives it).
  const [rahim, setRahim] = useState<{ facts: RahimFacts; run: number } | null>(null);
  // The model servers sleep when idle: ask them to start now, so the first question does not wait for a cold start.
  useEffect(() => api.warm(), []);
  return (
    <main id="main">
      {/* The band: white sheets on brand green. Only the text block is .on-brand, so the sheets keep their green focus ring. */}
      <section aria-labelledby="hero-title" className="bg-brand">
        <div className="mx-auto grid max-w-[1280px] items-start gap-5 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-6">
          <div className="on-brand min-w-0 text-white lg:col-span-7">
            {/* Bangla conjuncts need more room between lines than Latin capitals. */}
            <h1 id="hero-title" className="m-0 max-w-[20ch] display font-semibold text-balance">{c.title}</h1>
            <p className="m-0 mt-4 max-w-[56ch] text-base leading-relaxed text-emerald-50 sm:text-lg">{c.lede}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/os" className="group inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-base font-semibold text-on-accent no-underline transition-colors hover:bg-amber-300">
                {c.os} <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link to="/docs" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/70 px-5 text-base font-semibold text-white no-underline transition-colors hover:bg-white/10">
                {c.docs}
              </Link>
            </div>
          </div>
          <AskBox className="lg:col-span-5" />
          <LiveDecisionCard className="lg:col-span-7" onRahim={(facts) => setRahim((prev) => ({ facts, run: (prev?.run ?? 0) + 1 }))} />
          <RouteGraphic className="lg:col-span-5" decision={rahim?.facts ?? null} runId={rahim?.run ?? 0} />
        </div>
      </section>

      <section aria-labelledby="gap-title" className={SECTION}>
        <h2 id="gap-title" className={H2}>{c.gapTitle}</h2>
        <p className={LEDE}>{c.gap(tk(LADDER_SNAPSHOT.grower), tk(LADDER_SNAPSHOT.retail))}</p>
        <div className="mt-8 grid items-start gap-5 lg:grid-cols-12">
          <SyndicateCard className="lg:col-span-7" />
          <LandingVideo name="problem-30s" label={c.problemLabel} className="lg:col-span-5"
            title={<h3 className="m-0 mb-2 text-lg font-semibold text-ink">{c.problem}</h3>}>
            {c.captions}
          </LandingVideo>
        </div>
      </section>

      <section aria-labelledby="cold-title" className={SECTION}>
        <h2 id="cold-title" className={H2}>{c.coldTitle}</h2>
        <div className="mt-8 grid items-start gap-5 lg:grid-cols-12">
          <QuotaCard className="lg:col-span-5" />
          <HaorCard className="lg:col-span-7" />
        </div>
      </section>

      <RolesSection />

      <LandingVideo name="krishinexus-demo" label={c.demoLabel} className="mx-auto max-w-[720px] px-4 py-10 sm:px-6 sm:py-12"
        title={<>
          <h2 className={H2}>{c.demoTitle}</h2>
          <p className="m-0 mt-3 mb-6 max-w-[44rem] text-base text-muted sm:text-lg">{c.demoLede}</p>
        </>}>
        {c.captions}
      </LandingVideo>

      <section aria-labelledby="app-heading" className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="surface grid items-center gap-x-6 gap-y-4 p-5 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)]">
          <span className="grid size-14 place-items-center rounded-xl bg-emerald-50 text-emerald-700 max-md:hidden" aria-hidden>
            <Smartphone className="size-7" />
          </span>
          <div className="min-w-0">
            <h2 id="app-heading" className="m-0 text-2xl font-semibold tracking-tight text-ink">{c.appTitle}</h2>
            <p className="m-0 mt-1.5 max-w-[48rem] text-base text-muted">{c.appLede}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
              <AppDownload />
              <Link to="/guide#app" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand no-underline hover:text-emerald-800">
                {c.guide} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="hood-title" className={SECTION}>
        <h2 id="hood-title" className={H2}>{c.hoodTitle}</h2>
        <div className="mt-6"><PipelineSection /></div>
        <ModelStatusStrip className="mt-6" />
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
          <EvalsLine />
          <Link to="/docs" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand no-underline hover:text-emerald-800">
            {c.hoodDocs} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <TeamSection />

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-xs text-slate-500 sm:px-6">
          <p className="m-0 max-w-[60rem]">{c.congress}</p>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5">
            {/* /team/ is a static page written at build time, so it is a normal link, not a client route. */}
            <a href={lang === "bn" ? "/team/bn/" : "/team/"} className="inline-flex min-h-11 items-center font-medium text-slate-700 no-underline hover:text-ink">{c.footer.team}</a>
            <Link to="/guide" className="inline-flex min-h-11 items-center font-medium text-slate-700 no-underline hover:text-ink">{c.footer.guide}</Link>
            <Link to="/docs" className="inline-flex min-h-11 items-center font-medium text-slate-700 no-underline hover:text-ink">{c.footer.docs}</Link>
            <a href={site.apk} className="inline-flex min-h-11 items-center gap-1 font-medium text-slate-700 no-underline hover:text-ink">
              <Download className="size-3.5" aria-hidden /> {c.footer.app}
            </a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
