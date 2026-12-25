import { CircleCheck, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { api, mcpCall } from "../api/client";
import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";
import { ABDUL_SNAPSHOT, abdulFrom, priceDate, runPreset, SNAPSHOT_DATE, type AbdulFacts } from "./data";
import { Bar, CARD, Picker, Waiting } from "./parts";
import { ABDUL } from "./presets";
import { FactRows } from "./RunSection";
import { useLive } from "./useLive";
import { placeName } from "./words";

/** The parts of `calculate_haor_flash_flood_risk` output this card renders. */
interface HaorRisk {
  upstream_rainfall_72h_mm: number;
  embankment_breach_probability_pct: number;
  alert_level: string;
  boro_at_risk_tons: number;
  recommended_harvest_within_hours: number;
}
type Mode = "today" | "surge";

const SURGE_DB = -19.5;
const HISTORY = [
  { district: "Sunamganj", loss: 65 },
  { district: "Kishoreganj", loss: 44 },
  { district: "Netrokona", loss: 21 },
];

const COPY = {
  en: {
    title: "Flood watch for the haor", sub: "Abdul’s Boro rice in Tahirpur, Sunamganj",
    scenario: "Flood scenario", today: "Today", surge: "April 2017 surge",
    chance: "chance the embankment breaks in 72 hours",
    note: "Modelled from a simulated radar pass, not an official warning",
    saved: (date: string) => `Saved result from ${date}, because the server is not answering. Not an official warning.`,
    surgeNote: "Simulation of the April 2017 flood, not today’s forecast",
    loading: "Working out today’s flood risk…",
    failed: "The surge could not be simulated, because the server is not answering. Try again in a moment.",
    level: { GREEN: "Low flood risk", YELLOW: "Raised flood risk", ORANGE: "High flood risk", RED: "Very high flood risk" } as Record<string, string>,
    harvest: "Harvest within", hours: (h: string) => `${h} hours`,
    loss: "Expected Boro loss, all of Tahirpur", tonnes: (t: string) => `${t} t`,
    rain: "Rain upstream, 72 hours", mm: (v: string) => `${v} mm`,
    history: "Boro lost in the 2017 flash flood (cited in brief)",
  },
  bn: {
    title: "হাওরের বন্যা নজরদারি", sub: "তাহিরপুর, সুনামগঞ্জে আব্দুলের বোরো ধান",
    scenario: "বন্যার পরিস্থিতি", today: "আজ", surge: "২০১৭-এর ঢল",
    chance: "আগামী ৭২ ঘণ্টায় বাঁধ ভাঙার সম্ভাবনা",
    note: "কৃত্রিমভাবে তৈরি রাডার তথ্য থেকে আনুমানিক হিসাব, সরকারি সতর্কবার্তা নয়",
    saved: (date: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${date}-এর সংরক্ষিত হিসাব। এটি সরকারি সতর্কবার্তা নয়।`,
    surgeNote: "এপ্রিল ২০১৭-এর মতো ঢল নামলে কী হতো, তার হিসাব। এটি আজকের পূর্বাভাস নয়।",
    loading: "আজকের বন্যার ঝুঁকি হিসাব করা হচ্ছে…",
    failed: "সার্ভার সাড়া দিচ্ছে না, তাই ঢলের হিসাব করা গেল না। একটু পরে আবার চেষ্টা করুন।",
    level: { GREEN: "বন্যার ঝুঁকি কম", YELLOW: "বন্যার ঝুঁকি বেড়েছে", ORANGE: "বন্যার ঝুঁকি বেশি", RED: "বন্যার ঝুঁকি খুব বেশি" } as Record<string, string>,
    harvest: "ধান কাটুন", hours: (h: string) => `${h} ঘণ্টার মধ্যে`,
    loss: "পুরো তাহিরপুরে বোরোর সম্ভাব্য ক্ষতি", tonnes: (t: string) => `${t} টন`,
    rain: "উজানে বৃষ্টি, ৭২ ঘণ্টা", mm: (v: string) => `${v} মিমি`,
    history: "২০১৭ সালের আকস্মিক বন্যায় বোরোর ক্ষতি (প্রকল্পের ব্রিফ থেকে উদ্ধৃত)",
  },
};

/** The 2017 surge on the server's own flood tool. The simulated rain is cleared straight after, so the "today" figures
 *  elsewhere on the page (and for other visitors) stay today's. */
async function simulateSurge(): Promise<HaorRisk> {
  try {
    await api.simulateFlashFlood("Tahirpur");
    return await mcpCall<HaorRisk>("calculate_haor_flash_flood_risk", { upazila: "Tahirpur", sar_water_backscatter_db: SURGE_DB });
  } finally {
    await api.clearAnomalies();
  }
}

/** Abdul's flood risk today, as his own agents worked it out, beside a replay of the April 2017 surge. */
export function HaorCard() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [mode, setMode] = useState<Mode>("today");
  const [surge, setSurge] = useState<HaorRisk | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const today = useLive<AbdulFacts>("today", async () => (await runPreset(ABDUL.id, abdulFrom)).facts, () => ABDUL_SNAPSHOT);

  const choose = async (next: Mode) => {
    setFailed(false);
    if (next === mode || busy) return;
    if (next === "today" || surge) { setMode(next); return; }
    setBusy(true);
    try {
      setSurge(await simulateSurge());
      setMode("surge");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const flood = mode === "surge" ? surge : null;
  const breach = flood ? flood.embankment_breach_probability_pct : today.data?.breachPct ?? null;
  const level = flood ? flood.alert_level : today.data?.alertLevel ?? null;
  const low = level === "GREEN";
  const severe = level === "RED" || level === "ORANGE";

  return (
    <article className={cn(CARD, "reveal")}>
      <h3 className="t-h3 m-0">{c.title}</h3>
      <p className="t-small m-0 mt-1 text-k-muted">{c.sub}</p>
      <div className="mt-6">
        <Picker label={c.scenario} value={mode} busy={busy ? "surge" : null} onChange={(v) => void choose(v)}
          options={[{ value: "today", label: c.today }, { value: "surge", label: c.surge }]} />
      </div>
      {failed && <p role="alert" className="t-small m-0 mt-2 text-k-danger">{c.failed}</p>}

      <div aria-live="polite">
        <p className="m-0 mt-6 flex items-center gap-4">
          <span className={cn("t-num tabular-nums", severe && "text-k-danger")}>{breach !== null ? `${num(breach, lang, 1)}%` : <Waiting className="h-9 w-24" />}</span>
          <span className="t-body text-pretty">{c.chance}</span>
        </p>
        <p className="t-small m-0 mt-2 text-k-muted">
          {flood ? c.surgeNote : today.error ?? (today.status === "loading" ? c.loading : today.status === "cached" ? c.saved(priceDate(SNAPSHOT_DATE, lang)) : c.note)}
        </p>
        {level && (
          <p className={cn("t-small m-0 mt-5 inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold",
            low ? "bg-k-success-bg" : severe ? "bg-k-danger-bg text-k-danger" : "bg-k-warning-bg text-k-warning")}>
            {low ? <CircleCheck className="size-4" aria-hidden /> : <TriangleAlert className="size-4" aria-hidden />} {c.level[level] ?? level}
          </p>
        )}
        {flood && (
          <FactRows className="mt-4 border-t border-k-line" rows={[
            [c.harvest, c.hours(num(flood.recommended_harvest_within_hours, lang))],
            [c.loss, c.tonnes(num(flood.boro_at_risk_tons, lang))],
            [c.rain, c.mm(num(flood.upstream_rainfall_72h_mm, lang))],
          ]} />
        )}
      </div>

      <hr className="my-6 border-0 border-t border-k-line" />
      <h4 className="t-small m-0 font-semibold">{c.history}</h4>
      <ul className="t-body m-0 mt-3 grid list-none gap-3 p-0">
        {HISTORY.map((h) => (
          <li key={h.district} className="grid grid-cols-[6.25rem_minmax(0,1fr)_3rem] items-center gap-4">
            <span>{placeName(h.district, lang)}</span>
            <Bar pct={h.loss} color="bg-k-bad" />
            <span className="text-right font-semibold tabular-nums">{num(h.loss, lang)}%</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
