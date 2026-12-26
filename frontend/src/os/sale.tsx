import { ArrowRight, CircleCheck, LoaderCircle, Lock, Truck, User } from "lucide-react";
import { useState, type ReactNode } from "react";

import { api, type Dispute, type DisputeKind, type MarketLot } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useNow } from "../lib/motion";
import { replace } from "../lib/router";
import { useAppState, type Lang } from "../state/store";
import { cropName, townName, whoName } from "../story/words";
import { useAct } from "./desk";
import { Actions, Box, Choices, Detail, Facts, Main, Note, NotYet, Pill, ProblemNote, Quote, Steps, Text, TextField } from "./kit";
import { kilos, soldTo, trip } from "./say";

/* What a sale looks like to everyone who is part of it: the road, the truck, the report to the bank. */

export const SALE = {
  en: {
    steps: ["Sold", "Driver", "On the road", "Delivered"], stepsLabel: "Progress of this sale",
    from: "From", to: "Going to", distance: "Distance", driver: "Truck driver", noDriver: "No driver yet", now: "Truck now", notShared: "Location not shared yet",
    truckAt: (km: string, hours: string) => `${km} km to go, about ${hours} h`, seen: (minutes: number) => (minutes < 1 ? "just now" : `${minutes} min ago`),
    demo: "A demo amount. No real money moves.", ref: "Reference", problem: "Problem reported", delivered: "Delivered", waiting: "Waiting for a driver",
    report: "Report a problem", back: "Back", notYet: "Not yet",
    ask: "What went wrong?",
    kind: {
      DELIVERY_PROBLEM: ["Delivery problem", "It is late, or there is no news of the truck."],
      QUALITY_MISMATCH: ["Quality is not as promised", "The crop is worse than its grade."],
      WRONG_AMOUNT: ["Wrong amount", "The weight is not what was agreed."],
      PAYMENT_NOT_RECEIVED: ["Payment not received", "The load is delivered, but no money has come."],
      OTHER: ["Something else", "Tell the bank in your own words."],
    } satisfies Record<DisputeKind, [string, string]>,
    what: "What happened?", few: "Write a few words", send: "Send to the bank", pick: "Choose what went wrong first.", say: "Tell the bank what happened in a few words.",
    has: "The bank has your report", hasMore: "A report does not stop the payment. If the driver confirms delivery before the bank decides, the farmer is paid.",
    looking: "The bank is looking into a report", by: (who: string) => `Reported by ${who}`, reported: (who: string) => `The ${who} reported a problem`,
    settled: "The bank has decided",
    result: { RELEASE_TO_FARMER: "The farmer was paid.", REFUND_TO_BUYER: "The buyer was paid back, and the sale was cancelled.", KEEP_HOLDING: "The money stays held until delivery.", NO_CHANGE: "The report was closed with no change." },
    hot: "This load may spoil on the way", hotMore: "Cool it down, or deliver sooner. The farmer, buyer and bank can see this too.",
    warm: (t: string, rh: string) => `Last reading ${t} °C and ${rh}% humidity`,
  },
  bn: {
    steps: ["বিক্রি হয়েছে", "চালক", "পথে আছে", "পৌঁছেছে"], stepsLabel: "এই বিক্রি কত দূর এগোল",
    from: "কোথা থেকে", to: "কোথায় যাচ্ছে", distance: "দূরত্ব", driver: "ট্রাকচালক", noDriver: "এখনো চালক ঠিক হয়নি", now: "ট্রাক এখন কোথায়", notShared: "অবস্থান এখনো জানানো হয়নি",
    truckAt: (km: string, hours: string) => `আর ${km} কিমি, প্রায় ${hours} ঘণ্টা`, seen: (minutes: number) => (minutes < 1 ? "এইমাত্র" : `${num(minutes, "bn")} মিনিট আগে`),
    demo: "ডেমোর হিসাব। আসল টাকার লেনদেন হয় না।", ref: "রেফারেন্স", problem: "সমস্যা জানানো হয়েছে", delivered: "পৌঁছেছে", waiting: "চালকের অপেক্ষায়",
    report: "সমস্যা জানান", back: "পেছনে যান", notYet: "এখন না",
    ask: "কী সমস্যা হয়েছে?",
    kind: {
      DELIVERY_PROBLEM: ["ডেলিভারিতে সমস্যা", "দেরি হচ্ছে, বা ট্রাকের খবর নেই।"],
      QUALITY_MISMATCH: ["মান কথামতো নয়", "যে গ্রেড বলা হয়েছে, ফসল তার চেয়ে খারাপ।"],
      WRONG_AMOUNT: ["পরিমাণ ঠিক নেই", "যত কেজি কথা ছিল, তত কেজি নেই।"],
      PAYMENT_NOT_RECEIVED: ["টাকা পাইনি", "মাল পৌঁছেছে, কিন্তু টাকা আসেনি।"],
      OTHER: ["অন্য সমস্যা", "নিজের কথায় ব্যাংককে জানান।"],
    } satisfies Record<DisputeKind, [string, string]>,
    what: "কী হয়েছে, লিখুন", few: "অল্প কথায় লিখুন", send: "ব্যাংকে পাঠান", pick: "আগে সমস্যাটি বেছে নিন।", say: "কী হয়েছে, অল্প কথায় ব্যাংককে লিখুন।",
    has: "ব্যাংক আপনার অভিযোগ পেয়েছে", hasMore: "অভিযোগ করলেই টাকা দেওয়া থামে না। ব্যাংক সিদ্ধান্ত দেওয়ার আগে মাল পৌঁছেছে বলে চালক জানালে কৃষক টাকা পেয়ে যাবেন।",
    looking: "ব্যাংক অভিযোগটি খতিয়ে দেখছে", by: (who: string) => `জানিয়েছে ${who}`, reported: (who: string) => `${who} সমস্যা জানিয়েছেন`,
    settled: "ব্যাংক সিদ্ধান্ত দিয়েছে",
    result: { RELEASE_TO_FARMER: "কৃষককে টাকা দেওয়া হয়েছে।", REFUND_TO_BUYER: "ক্রেতাকে টাকা ফেরত দেওয়া হয়েছে, বিক্রি বাতিল।", KEEP_HOLDING: "মাল না পৌঁছানো পর্যন্ত টাকা জমা থাকবে।", NO_CHANGE: "কিছু না বদলে অভিযোগটি বন্ধ করা হয়েছে।" },
    hot: "পথেই মাল নষ্ট হতে পারে", hotMore: "মাল ঠান্ডা রাখুন, নয়তো তাড়াতাড়ি পৌঁছে দিন। কৃষক, ক্রেতা ও ব্যাংকও এটি দেখতে পাচ্ছেন।",
    warm: (t: string, rh: string) => `শেষ মাপ ${t} ডিগ্রি, আর্দ্রতা ${rh}%`,
  },
};

const STAGE = { AWAITING_DRIVER: 0, ASSIGNED: 1, PICKED_UP: 2, DELIVERED: 3 } as const;
export const lotTitle = (lot: MarketLot, lang: Lang) => `${cropName(lot.crop, lang)}, ${kilos(lot.weight_kg, lang)}`;
export const buyerOf = (lot: MarketLot, lang: Lang) => whoName(soldTo(lot)?.buyer_name ?? "", lang);
export const farmOf = (lot: MarketLot, lang: Lang) => [lot.upazila, lot.district].filter(Boolean).map((p) => townName(p, lang)).join(", ");

export function SaleSteps({ lot }: { lot: MarketLot }) {
  const c = useCopy(SALE);
  const at = lot.delivery ? STAGE[lot.delivery.status] : 0;
  return <Steps steps={c.steps} at={at} label={c.stepsLabel} icon={[CircleCheck, User, Truck, CircleCheck][at]} />;
}

/** Where the truck is: the distance left once the driver shares it. */
export function useTruckNow(lot: MarketLot): string {
  const c = useCopy(SALE);
  const lang = useAppState((s) => s.lang);
  const now = useNow(15_000);
  const at = lot.delivery?.position;
  if (lot.delivery?.status === "DELIVERED") return c.delivered;
  if (!at) return c.notShared;
  return `${c.truckAt(num(at.km_to_destination, lang), num(Math.max(1, at.eta_hours_left), lang))}, ${c.seen(Math.max(0, Math.round((now - Date.parse(at.at)) / 60_000)))}`;
}

export function RoadFacts({ lot, from = false, extra = [] }: { lot: MarketLot; from?: boolean; extra?: [string, ReactNode][] }) {
  const c = useCopy(SALE);
  const lang = useAppState((s) => s.lang);
  const truck = useTruckNow(lot);
  const d = lot.delivery;
  if (!d) return null;
  return <Facts rows={[from && [c.from, farmOf(lot, lang)], [c.to, townName(d.destination_district, lang)], [c.distance, trip(d.distance_km, d.eta_hours, lang)],
    [c.driver, d.driver_name ? whoName(d.driver_name, lang) : c.noDriver], [c.now, truck], ...extra]} />;
}

/** The state of a sale after it is sold, as one pill for a list row. */
export function SalePill({ lot }: { lot: MarketLot }) {
  const c = useCopy(SALE);
  if (lot.disputes.some((d) => d.status === "OPEN")) return <Pill tone="warning">{c.problem}</Pill>;
  if (lot.delivery?.at_risk && lot.delivery.status !== "DELIVERED") return <Pill tone="warning">{c.hot}</Pill>;
  if (lot.status === "DELIVERED") return <Pill>{c.delivered}</Pill>;
  if (lot.delivery?.status === "AWAITING_DRIVER") return <Pill tone="plain" icon={LoaderCircle}>{c.waiting}</Pill>;
  return null;
}

export function HeatNote({ lot }: { lot: MarketLot }) {
  const c = useCopy(SALE);
  const lang = useAppState((s) => s.lang);
  const d = lot.delivery;
  if (!d || d.last_temp_c === null || d.status === "DELIVERED") return null;
  const reading = c.warm(num(d.last_temp_c, lang, 1), num(d.last_rh_pct ?? 0, lang));
  return d.at_risk ? <Note tone="warning" title={c.hot}>{c.hotMore} {reading}.</Note> : <Note tone="success" title={reading} />;
}

/** The reports on a sale, to someone who is part of it. `more` is what this reader should know about an open one. */
export function Reports({ lot, more }: { lot: MarketLot; more: string }) {
  const c = useCopy(SALE);
  const lang = useAppState((s) => s.lang);
  const me = useAppState((s) => s.user?.user_id);
  if (lot.disputes.length === 0) return null;
  return (
    <>
      {lot.disputes.map((d) => (
        <Note key={d.dispute_id} tone={d.status === "OPEN" ? "warning" : "plain"} title={d.status === "RESOLVED" ? c.settled : d.raised_by === me ? c.has : c.looking}>
          {d.status === "RESOLVED" && d.resolution && <p className="m-0">{c.result[d.resolution]}{d.resolution_note ? ` “${d.resolution_note}”` : ""}</p>}
          {d.note && <Quote>“{noteText(d, lang)}”</Quote>}
          {d.raised_by !== me && <p className="m-0 text-k-muted">{c.by(whoName(d.raised_by_name, lang))}</p>}
          {d.status === "OPEN" && <p className="m-0">{more}</p>}
        </Note>
      ))}
    </>
  );
}

// The two reports the demo starts with, in Bangla. A report someone types is shown as they typed it.
const SEEDED: Record<string, string> = {
  "No update from the truck since it left Rangpur; please hold the payment until it arrives.": "রংপুর ছাড়ার পর ট্রাকের কোনো খবর নেই। পৌঁছানো পর্যন্ত টাকাটা জমা রাখুন।",
  "The rice was weighed at Karwan Bazar but nothing has reached my bKash.": "কারওয়ান বাজারে ধান মাপা হয়েছে, কিন্তু আমার বিকাশে কিছু আসেনি।",
  "Can collect this week": "এই সপ্তাহেই নিতে পারব", "Grade B, small tubers": "‘বি’ গ্রেড, ছোট আলু",
};
export const seededText = (text: string, lang: Lang): string => (lang === "bn" ? SEEDED[text] ?? text : text);
export const noteText = (d: Dispute, lang: Lang): string => seededText(d.note, lang);

const KINDS: Record<"farmer" | "buyer" | "driver", DisputeKind[]> = {
  farmer: ["PAYMENT_NOT_RECEIVED", "WRONG_AMOUNT", "DELIVERY_PROBLEM", "OTHER"],
  buyer: ["DELIVERY_PROBLEM", "QUALITY_MISMATCH", "WRONG_AMOUNT", "OTHER"],
  driver: ["DELIVERY_PROBLEM", "WRONG_AMOUNT", "OTHER"],
};

/** Tell the bank what went wrong with a sale. */
export function ReportPage({ lot, role, backTo, reload }: { lot: MarketLot; role: "farmer" | "buyer" | "driver"; backTo: string; reload: () => Promise<void> }) {
  const c = useCopy(SALE);
  const lang = useAppState((s) => s.lang);
  const [kind, setKind] = useState<DisputeKind | null>(null);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const act = useAct();
  const needsWords = kind === "OTHER" && !note.trim();
  const send = () => {
    if (!kind || needsWords) return setMissing(true);
    void act.run("send", () => api.raiseDispute(lot.lot_id, kind, note.trim()), async () => {
      await reload();
      replace(backTo);
    });
  };
  return (
    <Detail back={c.back} backTo={backTo} step title={c.report} sub={lotTitle(lot, lang)}>
      <Choices label={c.ask} value={kind} onChange={(k) => { setKind(k); setMissing(false); }} options={KINDS[role].map((k) => ({ value: k, title: c.kind[k][0], detail: c.kind[k][1] }))} />
      {missing && !kind && <Note tone="danger" alert title={c.pick} />}
      <Box><TextField long label={c.what} value={note} onChange={setNote} placeholder={c.few} maxLength={300} error={missing && needsWords ? c.say : undefined} /></Box>
      <Text small>{c.hasMore}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={ArrowRight} busy={act.busy === "send"} onClick={send}>{c.send}</Main>
        <NotYet to={backTo}>{c.notYet}</NotYet>
      </Actions>
    </Detail>
  );
}

/** "Tk 14,400 is held for you", in the blue of money that waits. */
export function Held({ title, children }: { title: string; children?: ReactNode }) {
  return <Note tone="info" icon={Lock} title={title}>{children}</Note>;
}
