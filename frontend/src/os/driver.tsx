import { ArrowRight, CircleAlert, Sprout, Thermometer, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api, type MarketLot } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useNow } from "../lib/motion";
import { navigate, replace } from "../lib/router";
import { useAppState, type Lang } from "../state/store";
import { cropName, placeName, townName, whoName } from "../story/words";
import { numberOf, useAct, useDesk, useSeat } from "./desk";
import { Actions, Amount, Box, Detail, Facts, Group, LoadFailed, Loading, Main, Note, NotYet, Pill, ProblemNote, Quiet, Quote, Row, Second, Split, Text, TextField, Toggle } from "./kit";
import { buyerOf, HeatNote, lotTitle, noteText, ReportPage, SALE, SalePill, SaleSteps } from "./sale";
import { kilos, money, openReport, trip } from "./say";
import { Page, Shell } from "./Shell";

const COPY = {
  en: {
    title: "Your jobs", now: "Your job now", free: "Jobs you can take", done: "Finished", all: "All jobs", hours: (h: string) => `about ${h} h`, km: (n: string) => `${n} km`, load: (kg: string, to: string) => `${kg} to ${to}`, route: (kg: string, from: string, to: string) => `${kg}, ${from} to ${to}`,
    none: "No jobs right now", noneMore: "New loads show here when a farmer sells.", noneNow: "You have no job now. Choose one below.",
    carry: (kg: string, to: string) => `Carry ${kg} to ${to}?`, from: "From", to: "To", distance: "Distance", fine: "This app does not show your pay or anyone’s phone number. Agree the pay with the farmer or the buyer first. You cannot give a job back here.", take: "Take this job",
    loadAt: (kg: string, at: string) => `Load ${kg} at ${at}`, know: "The farmer and the buyer know you are coming.", loadedNote: "Tap only when the load is on the truck. You cannot undo this.", loaded: "I have loaded it. Start the trip",
    takeTo: (to: string) => `Take it to ${to}`, share: "Turn on the switch below, so the buyer can see the truck.", shareTitle: "Show where the truck is",
    shareOff: "Off. When it is on, the farmer, the buyer, the bank and this demo’s judges and admins see your place to within about 1 km. Keep this page open. If you turn it off, they still see your last place.", shareOn: "On. Keep this page open. If you turn it off, they still see your last place.",
    waiting: "Looking for your place.", sent: (ago: string) => `Sent ${ago}.`, justNow: "just now", ago: (m: number) => `${m} min ago`, denied: "Your browser does not share your place with this site. Allow it in the browser’s settings, then turn this on again.", unsupported: "This browser cannot tell where you are.", unavailable: "We cannot find your place yet. We keep trying.", notSent: "Your place was not sent. We keep trying.",
    warm: "How warm is the load?", temp: "Temperature", rh: "Humidity", tempBad: "Enter a number from −5 to 50.", rhBad: "Enter a number from 5 to 100.", send: "Send the reading", delivered: "I have delivered it",
    got: (who: string) => `Has ${who} got the load?`, paid: (who: string) => `${who} is paid at once`, lot: "Lot", undo: "You cannot undo this. Confirm only after the buyer has the load.", still: "If you confirm, the farmer is still paid.", yes: "Yes, they have it. Pay the farmer",
    isDone: "The load is delivered", wasPaid: (who: string, tk: string) => `${who} was paid ${tk}`, others: "See other jobs", gone: "This job is no longer open", goneMore: "Another driver took it, or the sale was cancelled.",
  },
  bn: {
    title: "আপনার কাজ", now: "এখন আপনার কাজ", free: "যে কাজ নিতে পারেন", done: "শেষ হয়েছে", all: "সব কাজ", hours: (h: string) => `প্রায় ${h} ঘণ্টা`, km: (n: string) => `${n} কিমি`, load: (kg: string, to: string) => `${kg}, ${to}`, route: (kg: string, from: string, to: string) => `${kg}, ${from} থেকে ${to}`,
    none: "এখন কোনো কাজ নেই", noneMore: "কোনো কৃষক ফসল বেচলে নতুন কাজ এখানে দেখাবে।", noneNow: "এখন আপনার হাতে কাজ নেই। নিচ থেকে একটি বেছে নিন।",
    carry: (kg: string, to: string) => `${kg} ${inTown(to)} নিয়ে যাবেন?`, from: "কোথা থেকে", to: "কার কাছে", distance: "দূরত্ব", fine: "আপনার ভাড়া বা কারও ফোন নম্বর অ্যাপে নেই। আগে কৃষক বা ক্রেতার সঙ্গে ভাড়া ঠিক করে নিন। একবার নিলে এখান থেকে ফেরত দেওয়া যায় না।", take: "কাজটি নিন",
    loadAt: (kg: string, at: string) => `${at} থেকে ${kg} মাল তুলুন`, know: "আপনি আসছেন, কৃষক ও ক্রেতা তা জানেন।", loadedNote: "মাল ট্রাকে তোলার পরেই চাপুন। এটি আর ফেরানো যাবে না।", loaded: "মাল তুলেছি, রওনা দিচ্ছি",
    takeTo: (to: string) => `${inTown(to)} পৌঁছে দিন`, share: "নিচের সুইচটি চালু করুন, ক্রেতা ট্রাকের অবস্থান দেখতে পাবেন।", shareTitle: "ট্রাক কোথায় আছে জানান",
    shareOff: "এখন বন্ধ। চালু করলে কৃষক, ক্রেতা, ব্যাংক আর এই ডেমোর বিচারক ও অ্যাডমিন আপনার মোটামুটি অবস্থান (প্রায় ১ কিমির মধ্যে) দেখবেন। পাতাটি খোলা রাখুন। বন্ধ করলেও শেষ অবস্থানটি তাঁরা দেখতে পাবেন।", shareOn: "এখন চালু। পাতাটি খোলা রাখুন। বন্ধ করলেও শেষ অবস্থানটি তাঁরা দেখতে পাবেন।",
    waiting: "আপনার অবস্থান খোঁজা হচ্ছে।", sent: (ago: string) => `${ago} পাঠানো হয়েছে।`, justNow: "এইমাত্র", ago: (m: number) => `${num(m, "bn")} মিনিট আগে`, denied: "ব্রাউজার এই সাইটকে আপনার অবস্থান জানাচ্ছে না। ব্রাউজারের সেটিংসে অনুমতি দিয়ে আবার চালু করুন।", unsupported: "এই ব্রাউজার আপনার অবস্থান জানতে পারে না।", unavailable: "এখনো আপনার অবস্থান পাওয়া যায়নি। চেষ্টা চলছে।", notSent: "আপনার অবস্থান পাঠানো যায়নি। চেষ্টা চলছে।",
    warm: "মাল কতটা গরম?", temp: "তাপমাত্রা", rh: "আর্দ্রতা", tempBad: "−৫ থেকে ৫০-এর মধ্যে একটি সংখ্যা দিন।", rhBad: "৫ থেকে ১০০-এর মধ্যে একটি সংখ্যা দিন।", send: "মাপ পাঠান", delivered: "পৌঁছে দিয়েছি",
    got: (who: string) => `${who} কি মাল বুঝে পেয়েছে?`, paid: (who: string) => `${who} সঙ্গে সঙ্গে পাবেন`, lot: "লট", undo: "এটি আর ফেরানো যাবে না। ক্রেতা মাল বুঝে পাওয়ার পরেই নিশ্চিত করুন।", still: "আপনি নিশ্চিত করলে কৃষক তবু টাকা পাবেন।", yes: "হ্যাঁ, কৃষককে টাকা দেওয়া হোক",
    isDone: "মাল পৌঁছে গেছে", wasPaid: (who: string, tk: string) => `${who} ${tk} পেয়েছেন`, others: "অন্য কাজ দেখুন", gone: "কাজটি আর খোলা নেই", goneMore: "অন্য চালক কাজটি নিয়েছেন, অথবা বিক্রি বাতিল হয়েছে।",
  },
};
type Copy = (typeof COPY)["en"];
const HOME = "/os/driver";
/** The Bangla "to" a place: "কারওয়ান বাজার, ঢাকা" is "ঢাকার কারওয়ান বাজারে". */
function inTown(place: string): string {
  const [market, city] = place.split(", ");
  const at = /[ািীুূেো]$/.test(market) ? `${market}য়` : `${market}ে`;
  return city ? `${city}র ${at}` : at;
}
const REPORTER = { farmer: "কৃষক", buyer: "ক্রেতা", driver: "চালক" } as Record<string, string>;
const destination = (job: MarketLot, lang: Lang) => townName(job.delivery?.destination_district ?? "", lang);

type Place = "off" | "waiting" | "unavailable" | "denied" | "unsupported" | "failed" | { at: number };
/**
 * The truck's place, off until the driver turns it on. While a job is taken or on the road it goes to that sale at most
 * every 15 seconds, rounded to about 100 m before it leaves the phone; the server keeps about 1 km. No job left turns it off.
 */
function usePlace(jobs: MarketLot[]) {
  const [on, setOn] = useState(false);
  const [state, setState] = useState<Place>("off");
  const last = useRef(0);
  const lots = jobs.map((job) => job.lot_id).join(" ");
  useEffect(() => {
    if (!on || !lots) return;
    const send = async (p: GeolocationPosition) => {
      if (Date.now() - last.current < 15_000) return;
      last.current = Date.now();
      const round = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;
      const body = { lat: round(p.coords.latitude, 3), lng: round(p.coords.longitude, 3), accuracy_m: Math.min(10_000, Math.round(p.coords.accuracy)), ...(p.coords.speed !== null ? { speed_kmh: round(p.coords.speed * 3.6, 1) } : {}) };
      const results = await Promise.allSettled(lots.split(" ").map((id) => api.shareLocation(id, body)));
      setState(results.some((r) => r.status === "rejected") ? "failed" : { at: Date.now() });
    };
    last.current = 0;
    const watch = navigator.geolocation.watchPosition((p) => void send(p), (error) => {
      if (error.code === error.PERMISSION_DENIED) {
        setOn(false);
        setState("denied");
      } else setState((s) => (typeof s === "object" ? s : "unavailable"));
    }, { enableHighAccuracy: false, maximumAge: 15_000, timeout: 30_000 });
    return () => navigator.geolocation.clearWatch(watch);
  }, [on, lots]);
  // Off again once nothing is left to deliver, and it stays off for the next job until the driver asks for it.
  useEffect(() => {
    if (lots) return;
    setOn(false);
    setState("off");
  }, [lots]);
  const turn = (next: boolean) => {
    if (next && !("geolocation" in navigator)) return setState("unsupported");
    setOn(next);
    setState(next ? "waiting" : "off");
  };
  return { on, state, turn };
}

/** The driver's page: the job in hand, the ones to take, and the button that pays the farmer. */
export default function Driver({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const s = useCopy(SALE);
  const lang = useAppState((st) => st.lang);
  const seat = useSeat("driver");
  const { data, failed, reload } = useDesk(api.deliveries);
  const [id, step] = rest;
  const mine = (data ?? []).filter((job) => job.delivery?.driver_id === seat.id);
  const now = mine.filter((job) => job.delivery?.status !== "DELIVERED"), done = mine.filter((job) => job.delivery?.status === "DELIVERED");
  const free = (data ?? []).filter((job) => job.delivery?.status === "AWAITING_DRIVER");
  const place = usePlace(seat.can ? now : []);
  const job = id ? data?.find((j) => j.lot_id === id) : now[0] ?? free[0] ?? done[0];
  const row = (j: MarketLot) => {
    const d = j.delivery;
    if (!d) return null;
    const kg = kilos(j.weight_kg, lang), taken = now.includes(j);
    return <Row key={j.lot_id} to={`${HOME}/${j.lot_id}`} selected={j === job} icon={taken ? Truck : Sprout} name={cropName(j.crop, lang)}
      lines={[taken ? c.load(kg, destination(j, lang)) : c.route(kg, placeName(j.upazila || j.district, lang), destination(j, lang))]} value={c.km(num(d.distance_km, lang))} unit={c.hours(num(Math.max(1, Math.round(d.eta_hours)), lang))}
      status={taken && !openReport(j) && !d.at_risk ? undefined : d.status !== "AWAITING_DRIVER" && <SalePill lot={j} />} />;
  };
  return (
    <Shell>
      <Page title={c.title} open={Boolean(id)} looking={!seat.can && seat.name}>
        {failed && <LoadFailed />}
        {data === null ? !failed && <Loading /> : (
          <Split open={Boolean(id)} list={
            <>
              {now.length > 0 && <Group title={c.now}>{now.map(row)}</Group>}
              {free.length > 0 && <Group title={c.free} note={now.length === 0 ? c.noneNow : undefined}>{free.map(row)}</Group>}
              {now.length === 0 && free.length === 0 && <Note icon={Truck} title={c.none}>{c.noneMore}</Note>}
              {done.length > 0 && <Group title={c.done}>{done.map(row)}</Group>}
            </>
          }>
            {!job ? id && <Detail back={c.all} backTo={HOME} title={c.gone}><Text>{c.goneMore}</Text></Detail>
              : step === "report" && seat.can && now.includes(job) ? <ReportPage lot={job} role="driver" backTo={`${HOME}/${job.lot_id}`} reload={reload} />
              : step === "deliver" && seat.can && job.delivery?.status === "PICKED_UP" ? <Confirm job={job} c={c} lang={lang} reload={reload} back={s.back} />
              : job.delivery?.status === "DELIVERED" ? <Finished job={job} fresh={step === "deliver"} c={c} lang={lang} />
              : <Job key={job.lot_id} job={job} c={c} lang={lang} can={seat.can} place={place} reload={reload} />}
          </Split>
        )}
      </Page>
    </Shell>
  );
}

function Job({ job, c, lang, can, place, reload }: { job: MarketLot; c: Copy; lang: Lang; can: boolean; place: ReturnType<typeof usePlace>; reload: () => Promise<void> }) {
  const s = useCopy(SALE);
  const act = useAct();
  const d = job.delivery;
  if (!d) return null;
  const here = `${HOME}/${job.lot_id}`;
  const to = destination(job, lang), kg = kilos(job.weight_kg, lang), at = placeName(job.upazila || job.district, lang);
  const report = openReport(job);
  const free = d.status === "AWAITING_DRIVER", road = d.status === "PICKED_UP";
  const title = free ? c.carry(kg, to) : road ? c.takeTo(to) : c.loadAt(kg, at);
  const step = (name: "claim" | "pickup") => void act.run(name, () => api.deliveryStep(job.lot_id, name), () => reload());
  return (
    <Detail back={c.all} backTo={HOME} title={title} sub={road ? lotTitle(job, lang) : cropName(job.crop, lang)} doodle="truck">
      <Box>
        {!free && <SaleSteps lot={job} />}
        <Facts rows={[[c.from, `${whoName(job.farmer_name, lang)}, ${at}`], [c.to, buyerOf(job, lang)], [c.distance, trip(d.distance_km, d.eta_hours, lang)]]} />
      </Box>
      {free && <Text>{c.fine}</Text>}
      {!free && report && <Note tone="warning" title={s.reported(lang === "bn" ? REPORTER[report.raised_by_role] ?? report.raised_by_role : report.raised_by_role)}>{road && can && !place.on ? c.share : <Quote>“{noteText(report, lang)}”</Quote>}</Note>}
      {!free && !road && <Text>{c.know}</Text>}
      {road && can && <PlaceBox place={place} c={c} />}
      {road && (can ? <Warmth job={job} c={c} reload={reload} /> : <HeatNote lot={job} />)}
      {can && !free && !road && <Quiet icon={CircleAlert} to={`${here}/report`}>{s.report}</Quiet>}
      <ProblemNote problem={act.problem} />
      {can && road && <Quiet icon={CircleAlert} to={`${here}/report`} className="lg:hidden">{s.report}</Quiet>}
      {can && (
        <Actions note={!free && !road ? c.loadedNote : undefined}>
          {free ? <Main icon={ArrowRight} busy={act.busy === "claim"} onClick={() => step("claim")}>{c.take}</Main>
            : road ? <><Main icon={ArrowRight} onClick={() => navigate(`${here}/deliver`)}>{c.delivered}</Main><Quiet icon={CircleAlert} to={`${here}/report`} className="max-lg:hidden">{s.report}</Quiet></>
            : <Main icon={ArrowRight} busy={act.busy === "pickup"} onClick={() => step("pickup")}>{c.loaded}</Main>}
        </Actions>
      )}
    </Detail>
  );
}

function PlaceBox({ place, c }: { place: ReturnType<typeof usePlace>; c: Copy }) {
  const now = useNow(15_000);
  const { state } = place;
  const minutes = typeof state === "object" ? Math.max(0, Math.floor((now - state.at) / 60_000)) : 0;
  const news = typeof state === "object" ? c.sent(minutes < 1 ? c.justNow : c.ago(minutes)) : state === "waiting" ? c.waiting : state === "unavailable" ? c.unavailable : state === "failed" ? c.notSent : null;
  return (
    <Box title={c.shareTitle} aside={<div className="-my-2"><Toggle on={place.on} label={c.shareTitle} onChange={place.turn} /></div>}>
      <Text small>{place.on ? c.shareOn : c.shareOff}</Text>
      <p role="status" className="t-small m-0 font-semibold empty:hidden">{news}</p>
      {(state === "denied" || state === "unsupported") && <Note tone="danger" alert title={state === "denied" ? c.denied : c.unsupported} />}
    </Box>
  );
}

function Warmth({ job, c, reload }: { job: MarketLot; c: Copy; reload: () => Promise<void> }) {
  const lang = useAppState((s) => s.lang);
  const [temp, setTemp] = useState("");
  const [rh, setRh] = useState("");
  const [tried, setTried] = useState(false);
  const act = useAct();
  const t = numberOf(temp), h = numberOf(rh);
  const badT = !(t >= -5 && t <= 50), badH = !(h >= 5 && h <= 100);
  const send = () => {
    setTried(true);
    if (badT || badH) return;
    void act.run("warm", () => api.reportTemperature(job.lot_id, t, h), async () => {
      await reload();
      setTemp("");
      setRh("");
      setTried(false);
    });
  };
  return (
    <Box title={c.warm}>
      <HeatNote lot={job} />
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <div className="grid grid-cols-2 gap-3">
          <TextField label={c.temp} value={temp} onChange={setTemp} inputMode="decimal" maxLength={5} placeholder={lang === "bn" ? "°সে" : "°C"} error={tried && badT ? c.tempBad : undefined} />
          <TextField label={c.rh} value={rh} onChange={setRh} inputMode="decimal" maxLength={4} placeholder="%" error={tried && badH ? c.rhBad : undefined} />
        </div>
        <Second icon={Thermometer} type="submit" busy={act.busy === "warm"} className="lg:justify-self-start">{c.send}</Second>
      </form>
      <ProblemNote problem={act.problem} />
    </Box>
  );
}

/** Delivering pays the farmer at once and cannot be undone, so it is asked twice. */
function Confirm({ job, c, lang, reload, back }: { job: MarketLot; c: Copy; lang: Lang; reload: () => Promise<void>; back: string }) {
  const s = useCopy(SALE);
  const act = useAct();
  const here = `${HOME}/${job.lot_id}`;
  const held = job.escrow?.status === "HELD";
  const report = openReport(job);
  return (
    <Detail back={back} backTo={here} step title={c.got(buyerOf(job, lang))}>
      <Box>
        {held && <Amount label={c.paid(whoName(job.farmer_name, lang))} value={money(job.escrow?.amount_tk ?? 0, lang)} note={s.demo} />}
        <Facts rows={[[c.lot, lotTitle(job, lang)], [c.to, buyerOf(job, lang)]]} />
      </Box>
      <Text strong>{c.undo}</Text>
      {report && held && (
        <Box>
          <div><Pill tone="warning">{s.reported(lang === "bn" ? REPORTER[report.raised_by_role] ?? report.raised_by_role : report.raised_by_role)}</Pill></div>
          {report.note && <Quote>“{noteText(report, lang)}”</Quote>}
          <Text strong>{c.still}</Text>
        </Box>
      )}
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={ArrowRight} busy={act.busy === "deliver"} onClick={() => void act.run("deliver", () => api.deliveryStep(job.lot_id, "deliver"), () => reload())}>{c.yes}</Main>
        <NotYet to={here}>{s.notYet}</NotYet>
      </Actions>
    </Detail>
  );
}

function Finished({ job, fresh, c, lang }: { job: MarketLot; fresh: boolean; c: Copy; lang: Lang }) {
  const s = useCopy(SALE);
  const paid = job.escrow?.status === "RELEASED";
  return (
    <Detail done={fresh} back={fresh ? undefined : c.all} backTo={HOME} title={c.isDone} doodle={fresh ? undefined : "truck"}>
      {paid && <Note tone="success" title={c.wasPaid(whoName(job.farmer_name, lang), money(job.escrow?.amount_tk ?? 0, lang))}>{s.demo}</Note>}
      <Box>
        <SaleSteps lot={job} />
        <Facts rows={[[c.lot, lotTitle(job, lang)], [c.to, buyerOf(job, lang)], [s.ref, job.lot_id]]} />
      </Box>
      {fresh && <Actions><Main icon={ArrowRight} onClick={() => replace(HOME)}>{c.others}</Main></Actions>}
    </Detail>
  );
}
