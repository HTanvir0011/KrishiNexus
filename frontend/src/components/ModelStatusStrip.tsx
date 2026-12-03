import { useEffect, useState } from "react";

import { api, type ModelStatusReport, type Result } from "../api/client";
import { modelState, type ModelState } from "../lib/answer";
import { cn, timeOf } from "../lib/format";
import { useCopy } from "../lib/i18n";

const KEYS = ["detector", "speech_to_text", "dialect_retriever", "advisor", "price_forecast"] as const;
const RECHECK_MS = 20_000;
// A sleeping model server takes one to three minutes to start; after this the strip stops saying "waking up".
const WAKE_WINDOW_MS = 180_000;

type Shown = ModelState | "checking";

const COPY = {
  en: {
    title: "Trained models, live",
    model: { detector: "Crop defect detector", speech_to_text: "Bangla speech-to-text", dialect_retriever: "Dialect retriever",
             advisor: "Advisor (words the reply)", price_forecast: "Staple price forecast" },
    where: { "this node": "on this node", "model server": "on our model server", "not installed": "", unknown: "" },
    state: { checking: "Checking…", ready: "Ready", waking: "Waking up", silent: "Not answering yet", not_installed: "Not installed",
             not_ready: "Not ready", unknown: "Status unknown" } satisfies Record<Shown, string>,
    checked: (time: string) => `Asked GET /edge/model-status at ${time}`,
    unreachable: "This node did not answer, so whether its models are ready is unknown.",
    unreported: "This node does not report model status (an older build), so whether its models are ready is unknown.",
    waking: "A model server that sleeps when idle takes one to three minutes to start; this page asked it to wake and re-checks every 20 seconds. Until then answers use the rules reply.",
  },
  bn: {
    title: "প্রশিক্ষিত মডেল, এই মুহূর্তে",
    model: { detector: "ফসলের ত্রুটি শনাক্তকারী", speech_to_text: "বাংলা কথা থেকে লেখা", dialect_retriever: "আঞ্চলিক ভাষার খোঁজ",
             advisor: "পরামর্শ-মডেল (উত্তর লেখে)", price_forecast: "নিত্যপণ্যের দামের পূর্বাভাস" },
    where: { "this node": "এই নোডে", "model server": "আমাদের মডেল সার্ভারে", "not installed": "", unknown: "" },
    state: { checking: "দেখা হচ্ছে…", ready: "চালু", waking: "জেগে উঠছে", silent: "এখনও সাড়া নেই", not_installed: "ইনস্টল নেই",
             not_ready: "প্রস্তুত নয়", unknown: "অবস্থা অজানা" } satisfies Record<Shown, string>,
    checked: (time: string) => `GET /edge/model-status, ${time}-এ জানা`,
    unreachable: "এই নোড সাড়া দেয়নি, তাই মডেলগুলো প্রস্তুত কি না জানা যাচ্ছে না।",
    unreported: "এই নোড (পুরোনো বিল্ড) মডেলের অবস্থা জানায় না, তাই মডেলগুলো প্রস্তুত কি না জানা যাচ্ছে না।",
    waking: "অলস সময়ে ঘুমিয়ে থাকা মডেল সার্ভার চালু হতে এক থেকে তিন মিনিট লাগে; এই পাতা সেটিকে জাগতে বলেছে এবং ২০ সেকেন্ড পরপর আবার দেখছে। ততক্ষণ উত্তর নিয়মে লেখা হয়।",
  },
};

const DOT: Record<Shown, string> = {
  checking: "animate-pulse-soft bg-slate-300",
  ready: "bg-emerald-600",
  waking: "animate-pulse-soft bg-amber-500",
  silent: "bg-amber-500",
  not_ready: "bg-amber-500",
  not_installed: "bg-white ring-1 ring-inset ring-slate-400",
  unknown: "bg-slate-300",
};

// The state word carries the dot's meaning in text, each at AA on white.
const STATE_TEXT: Record<Shown, string> = {
  checking: "text-slate-500",
  ready: "text-emerald-800",
  waking: "text-amber-800",
  silent: "text-amber-800",
  not_ready: "text-amber-800",
  not_installed: "text-slate-600",
  unknown: "text-slate-500",
};

/**
 * The five trained models behind the node (GET /edge/model-status) and whether each can answer now. A model on the
 * sleeping model server reads "waking up" only because this page asks it to start (POST /edge/warm); if it is still not up
 * after the wake window it reads "not answering yet". An unreachable node reads "status unknown", never "not installed".
 */
export function ModelStatusStrip({ className }: { className?: string }) {
  const c = useCopy(COPY);
  const [report, setReport] = useState<Result<ModelStatusReport> | null>(null);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const started = Date.now();
    const check = async () => {
      const result = await api.modelStatus();
      if (!active) return;
      setReport(result);
      const sleeping = result.live && KEYS.some((key) => result.data[key]?.where === "model server" && !result.data[key]?.ready);
      if (sleeping) api.warm();
      if ((sleeping || (!result.live && result.status !== 404)) && Date.now() - started < WAKE_WINDOW_MS) timer = window.setTimeout(() => void check(), RECHECK_MS);
      else setWaited(true);
    };
    void check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const states = KEYS.map((key): Shown => (report ? modelState(report.data[key], report.live, waited) : "checking"));
  const checkedAt = report?.live ? timeOf(report.data.checked_at) : "";
  // One status board: a row per model on phones, two columns from 32rem (the landing hero; the last model spans both), five
  // columns from 56rem (docs). The 1 px gaps over a slate ground draw the dividers in every layout.
  // Text outside the white board sits on the page canvas, where slate-500 is just under AA, so it is slate-600.
  return (
    <section aria-labelledby="models-title" className={cn("@container min-w-0", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 id="models-title" className="m-0 text-[14px] font-semibold text-slate-900">{c.title}</h2>
        {checkedAt && <span className="font-mono text-[11.5px] text-slate-600">{c.checked(checkedAt)}</span>}
      </div>
      <ul className="m-0 mt-2 grid list-none gap-px overflow-hidden rounded-xl bg-slate-200 p-0 shadow-card ring-1 ring-slate-200 @lg:grid-cols-2 @4xl:grid-cols-5">
        {KEYS.map((key, i) => {
          const model = report?.data[key];
          const where = model ? c.where[model.where] : "";
          return (
            <li key={key} className="min-w-0 bg-white px-3.5 py-2.5 @lg:last:col-span-2 @4xl:last:col-span-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-medium text-slate-900">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[states[i]])} />
                  <span className="truncate">{c.model[key]}</span>
                </span>
                <span className={cn("ml-auto shrink-0 text-[12.5px] font-medium @4xl:ml-0 @4xl:basis-full @4xl:pl-4", STATE_TEXT[states[i]])}>{c.state[states[i]]}</span>
              </div>
              {(where || model?.name) && (
                <div className="mt-0.5 flex min-w-0 flex-wrap gap-x-1.5 pl-4 text-[12px] text-slate-600 @4xl:flex-col">
                  {where && <span>{where}</span>}
                  {where && model?.name && <span aria-hidden className="@4xl:hidden">·</span>}
                  {model?.name && <span className="min-w-0 truncate font-mono text-[11.5px] text-slate-500" title={model.name}>{model.name}</span>}
                </div>
              )}
              {model?.detail && <p className="m-0 mt-0.5 line-clamp-2 pl-4 text-[11.5px] leading-snug text-slate-500" title={model.detail}>{model.detail}</p>}
            </li>
          );
        })}
      </ul>
      {report && !report.live && <p className="m-0 mt-2 text-[12px] text-slate-600">{report.status === 404 ? c.unreported : c.unreachable}</p>}
      {states.includes("waking") && <p className="m-0 mt-2 text-[12px] text-slate-600">{c.waking}</p>}
    </section>
  );
}
