import { CircleAlert, EyeOff, MessageCircleQuestion, RotateCcw, Send, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";

import { api, ApiError, type VoiceInteractResponse } from "../api/client";
import { AnswerCard, AnswerPending } from "../components/AnswerCard";
import { Button, Spinner } from "../components/ui";
import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { englishSummary } from "../lib/summary";
import { getState, useAppState } from "../state/store";
import { ASK_EXAMPLES } from "./presets";

type View =
  | { kind: "idle" }
  | { kind: "asking"; question: string; since: number }
  | { kind: "answered"; question: string; response: VoiceInteractResponse; ms: number }
  | { kind: "failed"; question: string; message: string; retry: boolean };

const COPY = {
  en: {
    title: "Ask anything about farming",
    lede: "Type a question the way a farmer would: in Bangla, a regional dialect, Banglish or English.",
    how: "Answers come from the agents' tools and a knowledge library; a language model only words the reply, and its numbers are checked against them, except in general guidance the library does not cover, which is marked with a caution.",
    label: "Your farming question",
    placeholder: "e.g. ধানের পাতায় বাদামি দাগ, কী করব?",
    ask: "Ask",
    examples: "Try one:",
    privacy: "Names and phone numbers are hidden before any agent or model sees the question.",
    asked: "You asked",
    clarify: "One detail is missing. Add it to your question above and ask again.",
    unreachable: "The server could not be reached, so this question was not answered. Try again in a moment.",
    busy: (s: number) => `Many questions are arriving right now, so this one was not taken. You can ask again in ${s} seconds.`,
    refused: "The question was not accepted:",
    again: "Ask again",
  },
  bn: {
    title: "কৃষি নিয়ে যেকোনো প্রশ্ন করুন",
    lede: "কৃষক যেভাবে বলেন সেভাবেই লিখুন: বাংলায়, আঞ্চলিক ভাষায়, বাংলিশে বা ইংরেজিতে।",
    how: "উত্তর আসে এজেন্টদের টুল আর তথ্যভান্ডার থেকে; ভাষা-মডেল শুধু উত্তরটি গুছিয়ে লেখে, আর তার সংখ্যাগুলো এগুলোর সাথে মিলিয়ে দেখা হয়। তথ্যভান্ডারে নেই এমন সাধারণ পরামর্শে মেলানোর সূত্র থাকে না, তাই সেটি সতর্কতা দিয়ে চিহ্নিত থাকে।",
    label: "আপনার কৃষি প্রশ্ন",
    placeholder: "যেমন: ধানের পাতায় বাদামি দাগ, কী করব?",
    ask: "জিজ্ঞেস করুন",
    examples: "উদাহরণ:",
    privacy: "কোনো এজেন্ট বা মডেল প্রশ্নটি দেখার আগেই নাম ও ফোন নম্বর লুকিয়ে ফেলা হয়।",
    asked: "আপনার প্রশ্ন",
    clarify: "একটি তথ্য বাকি আছে। উপরের প্রশ্নে সেটি যোগ করে আবার জিজ্ঞেস করুন।",
    unreachable: "সার্ভারের সাথে সংযোগ হয়নি, তাই প্রশ্নটির উত্তর দেওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।",
    busy: (s: number) => `এই মুহূর্তে অনেক প্রশ্ন আসছে, তাই এটি নেওয়া হয়নি। ${s} সেকেন্ড পরে আবার জিজ্ঞেস করতে পারবেন।`,
    refused: "প্রশ্নটি গ্রহণ করা হয়নি:",
    again: "আবার জিজ্ঞেস করুন",
  },
};

/**
 * The landing page's free question box: POST /edge/voice-interact with the typed text. A farming question comes back as
 * an advisory answer from the library, a sale question as the agents' decision, a sale without its quantity as a question
 * back. One question at a time, and a 429 is honoured for as long as the node asks.
 */
export function AskBox({ className }: { className?: string }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [text, setText] = useState("");
  const [view, setView] = useState<View>({ kind: "idle" });
  const [cooling, setCooling] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const asking = view.kind === "asking";

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || asking || cooling) return;
    setText(question);
    const since = performance.now();
    setView({ kind: "asking", question, since });
    try {
      const sessionId = `KNX-ASK-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      const result = await api.voiceInteract({ text: question, session_id: sessionId, offline_mode: getState().offlineMode });
      // The client's offline stand-in is not an answer: say the question did not get through.
      if (!result.live) setView({ kind: "failed", question, message: c.unreachable, retry: true });
      else setView({ kind: "answered", question, response: result.data, ms: performance.now() - since });
      if (result.data.status === "NEEDS_CLARIFICATION") input.current?.focus();
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        const wait = error.retryAfterS ?? 30;
        setCooling(true);
        window.setTimeout(() => setCooling(false), wait * 1_000);
        setView({ kind: "failed", question, message: c.busy(wait), retry: false });
        return;
      }
      setView({ kind: "failed", question, message: `${c.refused} ${error instanceof Error ? error.message : String(error)}`, retry: false });
    }
  };

  const shown = view.kind === "idle" ? null : view;
  const example = shown && ASK_EXAMPLES.find((e) => e.question === shown.question);
  const response = view.kind === "answered" ? view.response : null;
  const summary = response && lang === "en" ? englishSummary(response) : "";

  return (
    <section aria-labelledby="ask-title" className={cn("surface p-4 sm:p-5", className)}>
      <h2 id="ask-title" className="m-0 flex items-center gap-2 text-[18px] leading-snug font-semibold tracking-[-0.01em] text-slate-900">
        <MessageCircleQuestion className="size-5 shrink-0 text-emerald-700" aria-hidden /> {c.title}
      </h2>
      <p className="m-0 mt-1 text-[14px] leading-relaxed text-pretty text-slate-600">{c.lede}</p>

      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <label className="sr-only" htmlFor="ask-input">{c.label}</label>
        <input id="ask-input" ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} lang="bn"
          placeholder={c.placeholder} autoComplete="off"
          className="min-h-12 min-w-0 flex-1 rounded-lg bg-white px-3.5 text-[16px] text-slate-900 ring-1 ring-inset ring-slate-300 transition-shadow placeholder:text-slate-500 hover:ring-slate-400 focus:ring-2 focus:ring-emerald-700 focus:outline-hidden" />
        <Button variant="primary" type="submit" className="min-h-12 shrink-0 px-4" disabled={asking || cooling || !text.trim()}>
          {asking ? <Spinner /> : <Send className="size-4" aria-hidden />} <span className="max-[400px]:sr-only">{c.ask}</span>
        </Button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-[12.5px] text-slate-500">{c.examples}</span>
        {ASK_EXAMPLES.map((e) => (
          <button key={e.id} type="button" onClick={() => void ask(e.question)} disabled={asking || cooling} title={e.question} lang={lang}
            className={cn("inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-medium ring-1 ring-inset transition-colors enabled:hover:bg-emerald-50 enabled:hover:text-emerald-800 enabled:hover:ring-emerald-700/30 disabled:cursor-not-allowed disabled:opacity-50 max-sm:min-h-10",
              example?.id === e.id ? "bg-emerald-50 text-emerald-800 ring-emerald-700/30" : "bg-white text-slate-700 ring-slate-300")}>
            {e.label[lang]}
          </button>
        ))}
      </div>

      {shown && (
        <div className="mt-4 space-y-3" aria-busy={asking} aria-live="polite">
          <div className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200">
            <div className="text-[12px] text-slate-500">{c.asked}</div>
            <p lang="bn" className="voice m-0 text-[16px] leading-relaxed wrap-anywhere text-slate-900">{shown.question}</p>
            {lang === "en" && example && <p className="m-0 text-[13px] text-slate-600">“{example.english}”</p>}
          </div>

          {view.kind === "asking" && <AnswerPending since={view.since} lang={lang} className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200" />}

          {response?.status === "NEEDS_CLARIFICATION" && (
            <div className="animate-rise rounded-xl bg-amber-100/70 p-3 ring-1 ring-inset ring-amber-600/25">
              <p lang="bn" className="voice m-0 text-[16px] leading-relaxed text-amber-950">{response.follow_up_question_bn ?? response.spoken_response_bn}</p>
              <p className="m-0 mt-1 text-[12.5px] text-amber-900/80">{c.clarify}</p>
            </div>
          )}

          {response && view.kind === "answered" && response.status !== "NEEDS_CLARIFICATION" && (
            <AnswerCard text={response.spoken_response_bn} answer={response.answer ?? response.orchestration?.state.answer_meta} lang={lang}
              roundTripMs={view.ms} className="animate-rise">
              {summary && <p className="m-0 mt-2 text-[13.5px] leading-relaxed text-slate-600">{summary}</p>}
            </AnswerCard>
          )}

          {view.kind === "failed" && (
            <div role="alert" className="flex flex-wrap items-start gap-2 rounded-xl bg-rose-50 p-3 text-[13.5px] text-rose-800 ring-1 ring-inset ring-rose-600/20">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 wrap-anywhere">{view.message}</span>
              {view.retry && (
                <Button variant="ghost" className="min-h-9" onClick={() => void ask(view.question)}>
                  <RotateCcw className="size-3.5" aria-hidden /> {c.again}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* How answers are made and what is hidden: always shown, after the answer so it never parts question and reply. */}
      <ul className="m-0 mt-4 grid list-none gap-1.5 border-t border-slate-200 p-0 pt-3 text-[12.5px] leading-relaxed">
        <li className="flex gap-2 text-slate-600">
          <ShieldCheck className="mt-[3px] size-3.5 shrink-0 text-emerald-700" aria-hidden /> <span className="max-w-[72ch]">{c.how}</span>
        </li>
        <li className="flex gap-2 text-slate-500">
          <EyeOff className="mt-[3px] size-3.5 shrink-0" aria-hidden /> <span>{c.privacy}</span>
        </li>
      </ul>
    </section>
  );
}
