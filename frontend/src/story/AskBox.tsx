import { ArrowRight, CircleAlert, Mic, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api, ApiError, type VoiceInteractResponse } from "../api/client";
import { AnswerCard, AnswerPending } from "../components/AnswerCard";
import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { listenOnce, speechRecognitionSupported } from "../lib/speech";
import { englishSummary } from "../lib/summary";
import { getState, useAppState } from "../state/store";
import { FIELD, LimeButton, OUTLINE, SECTION } from "./parts";
import { ASK_EXAMPLES } from "./presets";

type View =
  | { kind: "idle" }
  | { kind: "asking"; question: string; since: number }
  | { kind: "answered"; question: string; response: VoiceInteractResponse; ms: number }
  | { kind: "failed"; question: string; message: string; retry: boolean };

const COPY = {
  en: {
    title: "Ask a farming question",
    lede: "Try an example, or ask the way you speak: in Bangla, a regional dialect, Banglish or English.",
    label: "Your farming question",
    placeholder: "e.g. ধানের পাতায় বাদামি দাগ, কী করব?",
    ask: "Ask", speak: "Speak", stop: "Stop",
    listening: "Listening. Say your question, then press Stop.",
    notHeard: "Your voice could not be heard. Check that the browser may use the microphone, or type your question.",
    examples: "Try an example question",
    privacy: "Phone, national ID and mobile-wallet numbers you type are hidden before the AI sees them. If you speak, a speech service (Google’s in Chrome) hears the recording first. Please leave out names and numbers.",
    asked: "You asked",
    clarify: "One detail is missing. Add it to your question above and ask again.",
    unreachable: "The server could not be reached, so this question was not answered. Try again in a moment.",
    busy: (s: number) => `Many questions are arriving right now, so this one was not taken. You can ask again in ${s} seconds.`,
    refused: "The question was not accepted:",
    again: "Ask again",
  },
  bn: {
    title: "চাষবাস নিয়ে প্রশ্ন করুন",
    lede: "নিচের একটি নমুনা প্রশ্ন চাপুন, অথবা যেভাবে কথা বলেন সেভাবেই জিজ্ঞেস করুন: বাংলায়, আঞ্চলিক ভাষায়, বাংলিশে বা ইংরেজিতে।",
    label: "আপনার প্রশ্ন",
    placeholder: "যেমন: ধানের পাতায় বাদামি দাগ, কী করব?",
    ask: "জিজ্ঞেস করুন", speak: "বলুন", stop: "থামুন",
    listening: "শুনছি। প্রশ্নটি বলুন, তারপর “থামুন” চাপুন।",
    notHeard: "আপনার কথা শোনা যায়নি। ব্রাউজারকে মাইক্রোফোন ব্যবহারের অনুমতি দিন, অথবা প্রশ্নটি লিখুন।",
    examples: "নমুনা প্রশ্ন",
    privacy: "লিখে প্রশ্ন করলে এআই দেখার আগেই ফোন, জাতীয় পরিচয়পত্র ও মোবাইল ওয়ালেট নম্বর লুকিয়ে ফেলা হয়। বলে প্রশ্ন করলে আগে একটি অনলাইন সেবা (ক্রোমে গুগলের) আপনার কথা শুনে লেখায় রূপ দেয়। দয়া করে কারও নাম বা নম্বর দেবেন না।",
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
export function AskBox() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [text, setText] = useState("");
  const [view, setView] = useState<View>({ kind: "idle" });
  const [cooling, setCooling] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const asking = view.kind === "asking";
  const [canSpeak] = useState(speechRecognitionSupported);
  const [listening, setListening] = useState(false);
  const [notHeard, setNotHeard] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  // The words land in the field, not on the server: the visitor reads them, mends them and presses Ask.
  const speak = () => {
    if (listening) { stop.current?.(); return; }
    setNotHeard(false);
    setListening(true);
    stop.current = listenOnce("bn-BD", setText, () => setNotHeard(true), () => { setListening(false); input.current?.focus(); }, setText);
  };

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
    <section aria-labelledby="ask-title" className={SECTION}>
      <div className="reveal grid gap-6 rounded-[1.125rem] border border-k-line bg-k-panel p-5 sm:p-8 lg:grid-cols-[23.75rem_minmax(0,1fr)] lg:gap-16 lg:p-12">
        <header>
          <h2 id="ask-title" className="t-h2 m-0 text-balance">{c.title}</h2>
          <p className="t-body m-0 mt-3 text-pretty text-k-muted">{c.lede}</p>
        </header>

        <div className="min-w-0">
          <p id="ask-examples" className="t-small m-0 font-semibold">{c.examples}</p>
          <div role="group" aria-labelledby="ask-examples" className="mt-2 flex flex-wrap gap-2">
            {ASK_EXAMPLES.map((e) => (
              <button key={e.id} type="button" onClick={() => void ask(e.question)} disabled={asking || cooling || listening} title={e.question} aria-pressed={example?.id === e.id}
                className={cn("t-small inline-flex min-h-11 items-center rounded-full border border-k-control px-4 font-semibold transition-colors disabled:cursor-not-allowed",
                  example?.id === e.id ? "bg-k-success-bg" : "bg-k-card enabled:hover:bg-k-soft disabled:opacity-60")}>
                {e.label[lang]}
              </button>
            ))}
          </div>

          <form className="mt-5" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
            <label className="t-small block font-semibold" htmlFor="ask-input">{c.label}</label>
            <div className="mt-2 flex flex-wrap gap-3">
              <div className={cn(FIELD, "min-h-15 pr-4 xl:w-auto xl:flex-1")}>
                <input id="ask-input" ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} lang="bn" readOnly={listening}
                  placeholder={c.placeholder} autoComplete="off" className="t-body min-h-14 w-full min-w-0 border-0 bg-transparent text-k-ink outline-hidden placeholder:text-k-muted" />
              </div>
              {canSpeak && (
                <button type="button" onClick={speak} disabled={asking} className={cn(OUTLINE, "min-h-15 max-xl:flex-1")}>
                  {listening ? c.stop : c.speak} {listening ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
                </button>
              )}
              <LimeButton type="submit" icon={ArrowRight} busy={asking} disabled={cooling || listening || !text.trim()} className="min-h-15 max-xl:flex-1">{c.ask}</LimeButton>
            </div>
            <p role="status" className={cn("t-small m-0", (listening || notHeard) && "mt-2", notHeard && "text-k-danger")}>{listening ? c.listening : notHeard ? c.notHeard : ""}</p>
          </form>

          {shown && (
            <div className="mt-5 grid gap-3" aria-busy={asking} aria-live="polite">
              <div className="rounded-[0.875rem] bg-k-card px-4 py-3">
                <p className="t-small m-0 text-k-muted">{c.asked}</p>
                <p lang="bn" className="voice t-body m-0 wrap-anywhere">{shown.question}</p>
                {lang === "en" && example && <p className="t-small m-0 text-k-muted">“{example.english}”</p>}
              </div>

              {view.kind === "asking" && <AnswerPending since={view.since} lang={lang} className="rounded-[0.875rem] bg-k-card p-4" />}

              {response?.status === "NEEDS_CLARIFICATION" && (
                <div className="rounded-[0.875rem] bg-k-warning-bg p-4">
                  <p lang="bn" className="voice t-body m-0">{response.follow_up_question_bn ?? response.spoken_response_bn}</p>
                  <p className="t-small m-0 mt-1">{c.clarify}</p>
                </div>
              )}

              {response && view.kind === "answered" && response.status !== "NEEDS_CLARIFICATION" && (
                <AnswerCard text={response.spoken_response_bn} answer={response.answer ?? response.orchestration?.state.answer_meta} lang={lang} roundTripMs={view.ms}>
                  {summary && <p className="t-small m-0 mt-2">{summary}</p>}
                </AnswerCard>
              )}

              {view.kind === "failed" && (
                <div role="alert" className="rounded-[0.875rem] bg-k-danger-bg p-4 text-k-danger">
                  <p className="t-body m-0 grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3 wrap-anywhere"><CircleAlert className="mt-0.5 size-5" aria-hidden /> {view.message}</p>
                  {view.retry && <button type="button" className={cn(OUTLINE, "mt-3")} onClick={() => void ask(view.question)}>{c.again} <RotateCcw className="size-5" aria-hidden /></button>}
                </div>
              )}
            </div>
          )}

          <p className="t-small m-0 mt-4 text-pretty text-k-muted">{c.privacy}</p>
        </div>
      </div>
    </section>
  );
}
