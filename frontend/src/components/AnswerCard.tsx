import { BookOpen, CircleAlert, Cpu, Info, ShieldCheck, Timer } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useState } from "react";

import type { AnswerMeta, AnswerSource } from "../api/client";
import { reasonBn, splitCitations, viewOf } from "../lib/answer";
import { bnDigits, cn } from "../lib/format";
import { Spinner } from "./ui";

/** bn or en: one language (pages with a language toggle). both: Bangla first with the English line (the farmer's phone). */
export type AnswerLang = "bn" | "en" | "both";

interface Say {
  bn: string;
  en: string;
}

const SAY = {
  llm: { bn: "ভাষা-মডেলের লেখা", en: "Worded by a language model" },
  rules: { bn: "নিয়মে লেখা উত্তর", en: "Rules reply: fixed sentences, no language model" },
  checkedDecision: { bn: "সংখ্যা ও সিদ্ধান্ত টুলের সাথে মিলেছে", en: "Numbers and decision match the tools" },
  checkedLibrary: { bn: "সংখ্যা ও সূত্র জ্ঞানভান্ডারের সাথে মিলেছে", en: "Numbers and citations match the library passages" },
  replaced: { bn: "মডেলের লেখা যাচাইয়ে টেকেনি, তাই নিয়মের উত্তর দেখানো হলো", en: "The model's wording failed the check, so the rules reply is shown" },
  caution: {
    bn: "সাধারণ পরামর্শ: আমাদের জ্ঞানভান্ডারে এ বিষয়ে যাচাই করা তথ্য নেই। উপজেলা কৃষি অফিস বা কৃষি কল সেন্টার ১৬১২৩-এ জেনে নিশ্চিত হোন।",
    en: "General guidance: our knowledge library has nothing verified on this. Confirm it with the upazila agriculture office or the Krishi Call Centre, 16123.",
  },
  sources: { bn: "সূত্র", en: "Sources" },
  modelTime: { bn: "মডেলের সময়", en: "model" },
  roundTrip: { bn: "মোট সময়", en: "round trip" },
  writing: { bn: "আপনার উত্তর লেখা হচ্ছে…", en: "Writing your answer…" },
  writingSlow: {
    bn: "ফ্রি ডেমো সার্ভারে উত্তর আসতে আধা মিনিটের মতো লাগতে পারে। পরামর্শ-মডেল ঘুমিয়ে থাকলে একই টুল ও তথ্যভান্ডার থেকে নিয়মে লেখা উত্তর আসবে।",
    en: "On the free demo server an answer can take about half a minute. If the advisor model is asleep, the rules reply comes instead, built from the same tools and library.",
  },
} satisfies Record<string, Say>;

function T({ say, lang }: { say: Say; lang: AnswerLang }) {
  if (lang === "en") return <>{say.en}</>;
  if (lang === "bn") return <span lang="bn">{say.bn}</span>;
  return <><span lang="bn">{say.bn}</span> <span className="font-normal opacity-80">· {say.en}</span></>;
}

const fmtMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

/** Whole seconds since `since` (a performance.now() time), re-rendered every second. */
function useSeconds(since: number): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(performance.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.floor((now - since) / 1_000));
}

const seconds = (s: number, lang: AnswerLang) => (lang === "en" ? `${s} s` : `${bnDigits(s)} সেকেন্ড`);

/** A ticking "12 s" for a wait shown elsewhere; hidden from screen readers so they are not read a number every second. */
export function ElapsedSeconds({ since, lang }: { since: number; lang: AnswerLang }) {
  return <span aria-hidden className="tabular-nums">{seconds(useSeconds(since), lang)}</span>;
}

/**
 * While a question is being answered: the seconds so far and, once it takes a while, why. Calm on purpose: on the hosted
 * demo the advisor model runs on CPUs and may be asleep, and a rules reply after the wait is a normal outcome.
 */
export function AnswerPending({ since, lang, className }: { since: number; lang: AnswerLang; className?: string }) {
  const s = useSeconds(since);
  return (
    <div className={className}>
      <p className="m-0 flex items-center gap-2 text-[14px] font-medium text-emerald-800">
        <Spinner className="shrink-0" /> <span role="status"><T say={SAY.writing} lang={lang} /></span>
        <span aria-hidden className="ml-auto shrink-0 tabular-nums text-slate-500">{seconds(s, lang)}</span>
      </p>
      {s >= 5 && <p className="m-0 mt-1.5 animate-fade-in text-[12.5px] leading-snug text-slate-600"><T say={SAY.writingSlow} lang={lang} /></p>}
    </div>
  );
}

/** A Bangla reply as plain text (never HTML): line breaks kept, and `[DOC-ID]` markers of cited documents set apart. */
export function AnswerText({ text, sources = [], className }: { text: string; sources?: AnswerSource[]; className?: string }) {
  return (
    <p lang="bn" className={cn("voice m-0 text-[16px] leading-relaxed wrap-anywhere whitespace-pre-line text-slate-900", className)}>
      {/* inline-block: an id moves to the next line whole, not split at its hyphens (unless wider than a line). */}
      {splitCitations(text, sources).map((part, i) => (part.cited
        ? <cite key={i} className="mx-0.5 inline-block max-w-full rounded bg-white/80 px-1 font-mono text-[11.5px] leading-[1.6] wrap-anywhere text-emerald-900 not-italic ring-1 ring-inset ring-emerald-700/20">{part.text}</cite>
        : <Fragment key={i}>{part.text}</Fragment>))}
    </p>
  );
}

/**
 * Who worded a reply, what the guard confirmed, the documents it cites and how long it took. Renders nothing for a node
 * that sends no answer metadata (an older build), apart from the round trip the page measured itself.
 */
export function AnswerProvenance({ answer, lang, roundTripMs, className }: {
  answer?: AnswerMeta | null;
  lang: AnswerLang;
  roundTripMs?: number | null;
  className?: string;
}) {
  const view = answer ? viewOf(answer) : null;
  const bnReason = view?.reason ? reasonBn(view.reason) : null;
  const timed = (view?.latencyMs ?? null) !== null || (roundTripMs ?? null) !== null;
  if (!view && !timed) return null;
  return (
    // grid gap rather than space-y: the rows' own m-0 would cancel space-y's margins.
    <div className={cn("grid grid-cols-1 gap-2 text-[12.5px] leading-snug text-slate-600", className)}>
      {view && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <Cpu className="size-3.5 shrink-0 text-violet-600" aria-hidden /> <span><T say={view.wordedBy === "llm" ? SAY.llm : SAY.rules} lang={lang} /></span>
          </span>
          {view.wordedBy === "llm" && view.model && (
            <span className="font-mono text-[12px] wrap-anywhere text-slate-700">{view.model}{view.runtime ? ` · ${view.runtime}` : ""}</span>
          )}
          {view.checked && (
            <span className="inline-flex items-start gap-1.5 rounded-lg bg-emerald-50 px-2 py-1 font-medium text-emerald-800 ring-1 ring-inset ring-emerald-700/20">
              <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
              <span><T say={view.checked === "numbers_and_decision" ? SAY.checkedDecision : SAY.checkedLibrary} lang={lang} /></span>
            </span>
          )}
        </div>
      )}
      {view?.replaced && (
        <p className="m-0 flex gap-1.5 rounded-lg bg-amber-100/70 px-2 py-1.5 text-amber-900 ring-1 ring-inset ring-amber-600/25">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span><T say={SAY.replaced} lang={lang} />{view.model ? <span className="font-mono text-[12px]"> ({view.model})</span> : null}{view.reason ? `: ${view.reason}` : "."}</span>
        </p>
      )}
      {/* The node's own sentence, e.g. that the advisor model is waking up: a normal state, so it reads as a note. */}
      {view && !view.replaced && view.reason && (
        <p className="m-0 flex gap-1.5">
          <Info className="mt-px size-3.5 shrink-0 text-slate-500" aria-hidden />
          <span className="min-w-0 wrap-anywhere">{bnReason ? <T say={{ bn: bnReason, en: view.reason }} lang={lang} /> : view.reason}</span>
        </p>
      )}
      {view && view.sources.length > 0 && (
        <div>
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <BookOpen className="size-3.5 shrink-0 text-emerald-700" aria-hidden /> <T say={SAY.sources} lang={lang} />
          </span>
          <ul className="m-0 mt-1.5 flex min-w-0 list-none flex-wrap gap-1.5 p-0">
            {view.sources.map((source) => (
              <li key={source.doc_id} className="max-w-full rounded-lg bg-white px-2 py-1 text-slate-800 ring-1 ring-inset ring-slate-200">
                {/* The id follows the title and drops below it whole, so a long title never squeezes. */}
                <span className="wrap-anywhere">{source.title}</span>{" "}
                <code className="inline-block max-w-full font-mono text-[11.5px] wrap-anywhere text-slate-500">{source.doc_id}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
      {timed && (
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500">
          <Timer className="size-3.5 shrink-0" aria-hidden />
          {view && view.latencyMs !== null && (
            <span><T say={SAY.modelTime} lang={lang} /> <span className="tabular-nums text-slate-700">{fmtMs(view.latencyMs)}</span>
              {view.tokensPerS !== null && <span className="tabular-nums"> · {view.tokensPerS.toFixed(0)} tok/s</span>}</span>
          )}
          {roundTripMs !== null && roundTripMs !== undefined && (
            <span><T say={SAY.roundTrip} lang={lang} /> <span className="tabular-nums text-slate-700">{fmtMs(roundTripMs)}</span></span>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * A reply with its provenance. General guidance the library does not cover is set in the caution colour with the warning
 * above the text, so nobody reads it as verified advice.
 */
export function AnswerCard({ text, answer, lang, roundTripMs, children, className, textClassName }: {
  text: string;
  answer?: AnswerMeta | null;
  lang: AnswerLang;
  /** Measured by the page for the whole request. */
  roundTripMs?: number | null;
  /** Listen buttons and notices, between the reply and its provenance. */
  children?: ReactNode;
  className?: string;
  textClassName?: string;
}) {
  const caution = answer?.verified_from_library === false;
  return (
    <div className={cn("rounded-xl p-3.5 ring-1 ring-inset sm:p-4", caution ? "bg-amber-50 ring-amber-600/30" : "bg-emerald-50/70 ring-emerald-700/10", className)}>
      {caution && (
        <p role="note" className="m-0 mb-2 flex gap-2 text-[13px] leading-snug font-medium text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden /> <span><T say={SAY.caution} lang={lang} /></span>
        </p>
      )}
      <AnswerText text={text} sources={answer?.sources} className={textClassName} />
      {children}
      <AnswerProvenance answer={answer} lang={lang} roundTripMs={roundTripMs}
        className={cn("mt-2.5 border-t pt-2.5", caution ? "border-amber-600/20" : "border-emerald-700/10")} />
    </div>
  );
}
