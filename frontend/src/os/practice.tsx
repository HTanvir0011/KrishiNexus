import { ArrowRight, MapPin, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api, type ActiveAnomaly, type QuotaFacility } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { replace } from "../lib/router";
import { getState, refreshQuota, refreshTelemetry, setState, useAppState } from "../state/store";
import { storeName } from "../story/words";
import { useAct } from "./desk";
import { Actions, Box, Detail, Facts, Main, Note, NotYet, ProblemNote, Second, Text } from "./kit";

/* A practice power cut or flood: it changes the demo for everyone, so it is always checked before it starts and can always
   be ended. The cold store, the judge and the admin share these pages. */

const COPY = {
  en: {
    back: "Back", notYet: "Not yet", start: "Start the practice", what: "What changes", who: "Who sees it", everyone: "Everyone using this demo", long: "How long",
    power: { q: "Start a practice power cut?", mine: "Your store shows no power", one: "One cold store shows no power", long: "Up to 6 hours, or until you end it", mineMore: "No real power is cut. While it runs, advice to farmers skips this store.", oneMore: "No real power is cut. While it runs, advice to farmers skips that store." },
    flood: { q: "Start a practice flood?", one: "Tahirpur shows a flash flood", long: "Up to 12 hours, or until you end it", more: "There is no real flood. A haor farmer’s answer replaces Rahim’s on the farmer’s page." },
    powerOn: "A power cut is running", powerWhere: (store: string, chambers: string) => `${store}, ${chambers}. It ends by itself after 6 hours.`, all: (n: number) => (n ? `all ${n} chambers` : "all chambers"), chamber: (n: string) => `chamber ${n}`,
    floodOn: "A practice flood is running", floodWhere: "Tahirpur, Sunamganj. It ends by itself after 12 hours.", end: "End it now", endMore: "This ends every practice running in the demo, for everyone.",
  },
  bn: {
    back: "পেছনে যান", notYet: "এখন না", start: "মহড়া শুরু করুন", what: "কী বদলাবে", who: "কারা দেখবেন", everyone: "এই ডেমোর সবাই", long: "কতক্ষণ",
    power: { q: "বিদ্যুৎ চলে যাওয়ার মহড়া শুরু করবেন?", mine: "আপনার হিমাগার বিদ্যুৎহীন দেখাবে", one: "একটি হিমাগারে বিদ্যুৎ নেই দেখাবে", long: "সর্বোচ্চ ৬ ঘণ্টা, বা আপনি শেষ করা পর্যন্ত", mineMore: "আসলে বিদ্যুৎ যাবে না। মহড়া চলার সময় কৃষকদের পরামর্শে এই হিমাগার বাদ থাকবে।", oneMore: "আসলে বিদ্যুৎ যাবে না। মহড়া চলার সময় কৃষকদের পরামর্শে ওই হিমাগার বাদ থাকবে।" },
    flood: { q: "বন্যার মহড়া শুরু করবেন?", one: "তাহিরপুরে আকস্মিক বন্যা দেখাবে", long: "সর্বোচ্চ ১২ ঘণ্টা, বা আপনি শেষ করা পর্যন্ত", more: "আসলে বন্যা হবে না। কৃষকের পাতায় রহিমের উত্তরের জায়গায় হাওরের এক কৃষকের উত্তর আসবে।" },
    powerOn: "বিদ্যুৎ চলে যাওয়ার মহড়া চলছে", powerWhere: (store: string, chambers: string) => `${store}, ${chambers}। ৬ ঘণ্টা পর নিজে থেকেই শেষ হবে।`, all: (n: number) => (n ? `${num(n, "bn")}টি চেম্বারই` : "সব চেম্বার"), chamber: (n: string) => `চেম্বার ${n}`,
    floodOn: "বন্যার মহড়া চলছে", floodWhere: "তাহিরপুর, সুনামগঞ্জ। ১২ ঘণ্টা পর নিজে থেকেই শেষ হবে।", end: "এখনই শেষ করুন", endMore: "এতে ডেমোতে চলা সবার সব মহড়া শেষ হবে।",
  },
};

/** The store a judge's or an admin's practice cut happens at, and where a store's number says it is. */
export const PRACTICE_STORE = "BCSA-MUN-01";
const DISTRICT: Record<string, string> = { MUN: "Munshiganj", RAN: "Rangpur", BOG: "Bogura", THA: "Thakurgaon" };
export const storeIn = (facilityId: string) => DISTRICT[facilityId.split("-")[1]] ?? "Bogura";

/** One store's name and size. */
export function useStore(facilityId: string | undefined): QuotaFacility | null {
  const [store, setStore] = useState<QuotaFacility | null>(null);
  useEffect(() => {
    if (!facilityId) return;
    let gone = false;
    api.coldStorageQuota(storeIn(facilityId)).then(({ data }) => !gone && setStore(data.facilities.find((f) => f.facility_id === facilityId) ?? null), () => undefined);
    return () => { gone = true; };
  }, [facilityId]);
  return store?.facility_id === facilityId ? store : null;
}

/** The practices running now, looked at every ten seconds: someone else can start or end one. */
export function usePractices() {
  const [list, setList] = useState<ActiveAnomaly[] | null>(null);
  const reload = useCallback(() => api.anomalies().then(setList, () => undefined), []);
  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), 10_000);
    return () => window.clearInterval(timer);
  }, [reload]);
  return { list, reload };
}

export async function startPractice(kind: "power" | "flood", facilityId = PRACTICE_STORE): Promise<void> {
  if (kind === "power") await api.simulatePowerCut(facilityId, { generatorFailed: true });
  else {
    await api.simulateFlashFlood("Tahirpur");
    setState({ floodReport: await api.sarFloodCheck() });
    const { data } = await api.voiceInteract({ preset_id: "sunamganj_haor_flood", offline_mode: getState().offlineMode });
    setState({ lastVoice: data });
  }
  await Promise.all([refreshTelemetry(), refreshQuota()]);
}
export async function endPractices(): Promise<void> {
  await api.clearAnomalies();
  setState({ floodReport: null });
  await Promise.all([refreshTelemetry(), refreshQuota()]);
}

/** The last look before a practice starts. */
export function PracticeCheck({ kind, facilityId, mine = false, backTo, onDone }: { kind: "power" | "flood"; facilityId?: string; mine?: boolean; backTo: string; onDone: () => Promise<unknown> }) {
  const c = useCopy(COPY);
  const act = useAct();
  const words = kind === "power" ? { q: c.power.q, change: mine ? c.power.mine : c.power.one, long: c.power.long, more: mine ? c.power.mineMore : c.power.oneMore }
    : { q: c.flood.q, change: c.flood.one, long: c.flood.long, more: c.flood.more };
  return (
    <Detail back={c.back} backTo={backTo} step title={words.q}>
      <Box><Facts rows={[[c.what, words.change], [c.who, c.everyone], [c.long, words.long]]} /></Box>
      <Text>{words.more}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={kind === "power" ? Zap : MapPin} busy={act.busy === "start"} onClick={() => void act.run("start", () => startPractice(kind, facilityId), async () => { await onDone(); if (!mine) replace(backTo); })}>{c.start}</Main>
        <NotYet to={backTo}>{c.notYet}</NotYet>
      </Actions>
    </Detail>
  );
}

/** What is running, and the one button that ends it. */
export function PracticeNotes({ list, onEnded }: { list: ActiveAnomaly[]; onEnded: () => Promise<void> }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const act = useAct();
  const flood = list.some((a) => a.anomaly_type === "haor_flash_flood");
  const cut = list.find((a) => a.anomaly_type === "cold_chamber_power_cut");
  const facilityId = cut?.target.split("/")[0];
  const store = useStore(facilityId);
  if (list.length === 0) return null;
  const chamber = cut?.target.split("/")[1] ?? "";
  const where = cut && c.powerWhere(store ? storeName(store.name, lang) : facilityId ?? "", /^CH-\d+$/.test(chamber) ? c.chamber(num(Number(chamber.slice(3)), lang)) : c.all(store?.chambers ?? 0));
  const end = (
    <>
      <ProblemNote problem={act.problem} />
      <Second icon={ArrowRight} busy={act.busy === "end"} className="w-full bg-k-card" onClick={() => void act.run("end", endPractices, onEnded)}>{c.end}</Second>
      {list.length > 1 && <p className="t-small m-0">{c.endMore}</p>}
    </>
  );
  return (
    <div role="status" className="grid gap-2">
      {cut && <Note tone="info" icon={Zap} title={c.powerOn} foot={!flood && end}>{where}</Note>}
      {flood && <Note tone="info" icon={MapPin} title={c.floodOn} foot={end}>{c.floodWhere}</Note>}
    </div>
  );
}
