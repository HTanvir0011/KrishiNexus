import { ArrowRight, Thermometer, Truck } from "lucide-react";
import { useState } from "react";

import { api, type JoinPoolResult, type PoolView } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { navigate, replace } from "../lib/router";
import { refreshPools, setState, useAppState, type Lang } from "../state/store";
import { Bar } from "../story/parts";
import { cropName, placeName, unionName, whoName } from "../story/words";
import { numberOf, turnedDown, useAct, useSeat } from "./desk";
import { Actions, Box, Chips, Detail, Facts, Group, Loading, Main, Note, NotYet, Pill, ProblemNote, Quiet, Row, Second, Split, Tag, Text, TextField, useMore } from "./kit";
import { Held, SALE } from "./sale";
import { aKilo, gradeName, kilos, money, percent, trip } from "./say";
import { Page, Shell } from "./Shell";

const COPY = {
  en: {
    title: "Shared trucks", nearly: "Nearly full", filling: "Still filling", road: "On the road", all: "All trucks", toGo: (kg: string) => `${kg} to go`, full: "full", held: "held", route: (from: string, to: string) => `${from} to ${to}`,
    toFill: (kg: string) => `${kg} to fill`, sub: (crop: string, union: string, upazila: string) => `${crop}, ${union}, ${upazila}`, load: (on: string, of: string, n: number) => `${on} of ${of} kg, from ${n} lots`,
    rule: "It leaves by itself when it is full, or after 8 hours if it is at least 80% full.", add: "Add a member’s lot", farmer: "Farmer’s account ID", farmerHint: "The farmer must live within 5 km of the truck.", farmerBad: "Enter the ID on the farmer’s account, such as FARM-BOG-012.",
    kg: "Kilos", kgHint: (left: string) => `${left} fits. If there is more, the rest goes on a new truck.`, kgBad: "Enter a number from 10 to 5,000.", grade: "Grade", gradeHint: "Grade C goes to processors, not on this truck.", check: "Check this lot",
    on: "On this truck", lot: (kg: string, grade: string) => `${kg}, grade ${grade}`, see: (n: number) => `See all ${n} lots`,
    fills: "This lot fills the truck", thisLot: "This lot", who: "Farmer", after: "Truck after this", afterFull: (kg: string) => `${kg}, full`, fillsMore: "The truck leaves at once. The buyer and price are fixed then, and you cannot undo it.", send: "Add it and send the truck",
    rest: (kg: string) => `The other ${kg} goes on a new truck.`, addQ: (kg: string) => `Add ${kg} to this truck?`, then: (on: string, of: string) => `It will then have ${on} of ${of} kg.`, addIt: "Add this lot",
    added: "The lot is on the truck", noOff: "You cannot take it off in the app.", seeTruck: "See this truck", same: "This farmer’s lot was already on the truck", sameMore: "Nothing was added again.",
    not: "This lot was not added", why: { far: "The farmer lives more than 5 km from this truck. Choose a nearer truck.", grade: "Grade C cannot go on a shared truck. Offer it to a processor instead.", left: "This truck has already left. Choose another truck.", crop: "This truck carries another crop. Choose another truck." },
    gone: "The truck has left", goneSub: (kg: string, crop: string, n: number, full: boolean) => `${kg} of ${crop.toLowerCase()} in ${n} lots. ${full ? "It left full." : "It left after 8 hours."}`,
    heldFor: (tk: string) => `${tk} is held for the farmers`, going: "Going to", price: "Price", net: (price: string) => `${price} after freight, fees and loss`, distance: "Distance", each: "What each farmer gets", example: "Example", noPay: "This demo has no step yet for paying out money from shared trucks.",
    hot: "Is the load too hot?", hotMore: "Send only a temperature you have measured. If the load would spoil on the way, the truck goes to a nearer buyer, and the price and each farmer’s money change. You cannot undo this.", temp: "Temperature in the truck, °C", tempBad: "Enter a number from −5 to 55.", sendTemp: "Send the temperature",
    safe: (t: string) => `Safe at ${t} °C`, safeMore: "The truck can keep going to the same buyer.", nearer: "The truck goes to a nearer buyer", nearerMore: (to: string) => `It would spoil before the first buyer, so it goes to ${to}. The price and payouts have changed.`, late: "No buyer can be reached in time", lateMore: "Unload at the nearest cold store.",
  },
  bn: {
    title: "যৌথ ট্রাক", nearly: "প্রায় ভরে গেছে", filling: "এখনো ভরছে", road: "পথে আছে", all: "সব ট্রাক", toGo: (kg: string) => `বাকি ${kg}`, full: "ভরেছে", held: "জমা আছে", route: (from: string, to: string) => `${from} থেকে ${to}`,
    toFill: (kg: string) => `আরও ${kg} লাগবে`, sub: (crop: string, union: string, upazila: string) => `${crop}, ${union}, ${upazila}`, load: (on: string, of: string, n: number) => `${num(n, "bn")}টি লটে ${of}-এর মধ্যে ${on} কেজি`,
    rule: "ভরে গেলে নিজে থেকেই ছাড়ে। অন্তত ৮০% ভরা থাকলে ৮ ঘণ্টা পরেও ছাড়ে।", add: "সদস্যের লট যোগ করুন", farmer: "কৃষকের অ্যাকাউন্ট আইডি", farmerHint: "কৃষকের বাড়ি ট্রাকের ৫ কিমির মধ্যে হতে হবে।", farmerBad: "কৃষকের অ্যাকাউন্টের আইডি লিখুন, যেমন FARM-BOG-012।",
    kg: "কত কেজি", kgHint: (left: string) => `${left} ধরবে। এর বেশি হলে বাকিটা নতুন ট্রাকে যাবে।`, kgBad: "১০ থেকে ৫,০০০-এর মধ্যে একটি সংখ্যা দিন।", grade: "গ্রেড", gradeHint: "‘সি’ গ্রেডের ফসল এই ট্রাকে যায় না, কারখানায় যায়।", check: "লটটি দেখে নিন",
    on: "এই ট্রাকে আছে", lot: (kg: string, grade: string) => `${kg}, ${gradeName(grade as "A" | "B" | "C", "bn")}`, see: (n: number) => `${num(n, "bn")}টি লটই দেখুন`,
    fills: "এই লটে ট্রাক ভরে যাবে", thisLot: "এই লট", who: "কৃষক", after: "এরপর ট্রাকে", afterFull: (kg: string) => `${kg}, ভরা`, fillsMore: "ট্রাক তখনই ছেড়ে যাবে। ক্রেতা ও দাম তখনই চূড়ান্ত হবে, আর ফেরানো যাবে না।", send: "যোগ করে ট্রাক পাঠান",
    rest: (kg: string) => `বাকি ${kg} নতুন ট্রাকে যাবে।`, addQ: (kg: string) => `এই ট্রাকে ${kg} যোগ করবেন?`, then: (on: string, of: string) => `তখন ট্রাকে থাকবে ${of}-এর মধ্যে ${on} কেজি।`, addIt: "লটটি যোগ করুন",
    added: "লটটি ট্রাকে যোগ হয়েছে", noOff: "অ্যাপ থেকে এটি আর নামানো যাবে না।", seeTruck: "ট্রাকটি দেখুন", same: "এই কৃষকের লট আগেই ট্রাকে ছিল", sameMore: "নতুন করে কিছু যোগ হয়নি।",
    not: "লটটি যোগ হয়নি", why: { far: "কৃষকের বাড়ি এই ট্রাক থেকে ৫ কিমির বেশি দূরে। কাছের ট্রাক বেছে নিন।", grade: "‘সি’ গ্রেডের ফসল যৌথ ট্রাকে নেওয়া হয় না। কারখানায় বেচুন।", left: "ট্রাকটি আগেই ছেড়ে গেছে। অন্য ট্রাক বেছে নিন।", crop: "ট্রাকটি অন্য ফসল নিচ্ছে। অন্য ট্রাক বেছে নিন।" },
    gone: "ট্রাক ছেড়ে গেছে", goneSub: (kg: string, crop: string, n: number, full: boolean) => `${num(n, "bn")}টি লটে ${kg} ${crop}। ${full ? "ভরে যাওয়ায় ট্রাক ছেড়েছে।" : "৮ ঘণ্টা পর ট্রাক ছেড়েছে।"}`,
    heldFor: (tk: string) => `কৃষকদের জন্য ${tk} জমা রাখা আছে`, going: "কোথায় যাচ্ছে", price: "দাম", net: (price: string) => `ভাড়া, ফি ও পচন বাদে ${price}`, distance: "দূরত্ব", each: "কোন কৃষক কত পাবেন", example: "উদাহরণ", noPay: "যৌথ ট্রাকের টাকা হাতে পাওয়ার ধাপ এই ডেমোতে এখনো নেই।",
    hot: "মাল কি বেশি গরম?", hotMore: "মেপে দেখা তাপমাত্রাই পাঠান। পথে মাল নষ্ট হওয়ার ঝুঁকি থাকলে ট্রাক কাছের ক্রেতার কাছে যাবে, দাম আর কৃষকদের টাকাও বদলাবে। এটি আর ফেরানো যাবে না।", temp: "ট্রাকের তাপমাত্রা, °সে", tempBad: "−৫ থেকে ৫৫-এর মধ্যে একটি সংখ্যা দিন।", sendTemp: "তাপমাত্রা পাঠান",
    safe: (t: string) => `${t} ডিগ্রিতে মাল নিরাপদ`, safeMore: "ট্রাক একই ক্রেতার কাছেই যাক।", nearer: "ট্রাক কাছের ক্রেতার কাছে যাচ্ছে", nearerMore: (to: string) => `আগের ক্রেতার কাছে পৌঁছানোর আগে মাল নষ্ট হতো, তাই যাচ্ছে ${to}। দাম ও কৃষকদের টাকা বদলেছে।`, late: "সময়মতো কোনো ক্রেতার কাছে পৌঁছানো যাবে না", lateMore: "কাছের হিমাগারে মাল নামান।",
  },
};
type Copy = (typeof COPY)["en"];
const HOME = "/os/coop";
const where = (p: PoolView, lang: Lang) => `${unionName(p.union, lang)}, ${placeName(p.district, lang)}`;
/** The market a truck unloads at, short enough for a list: the first word of the buyer's own name. */
const stop = (buyer: string, lang: Lang) => whoName(buyer, lang).split(" ")[0];
const put = (pool: PoolView) => setState((s) => ({ pools: s.pools.map((p) => (p.pool_id === pool.pool_id ? pool : p)), focusPoolId: pool.pool_id, reservationPulse: s.reservationPulse + 1 }));

/** The co-op's page: which truck is nearly full, whose lot goes on it, and what the road does to the money. */
export default function Coop({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const lang = useAppState((s) => s.lang);
  const seat = useSeat("coop");
  const pools = useAppState((s) => s.pools);
  const [id, step] = rest;
  const open = pools.filter((p) => p.status === "OPEN").sort((a, b) => b.fill_pct - a.fill_pct);
  const near = open.filter((p) => p.fill_pct >= 80), filling = open.filter((p) => p.fill_pct < 80), road = pools.filter((p) => p.dispatch);
  const pool = (id && pools.find((p) => p.pool_id === id)) || (near[0] ?? filling[0] ?? road[0]);
  const row = (p: PoolView) => p.dispatch
    ? <Row key={p.pool_id} to={`${HOME}/${p.pool_id}`} selected={p === pool} icon={Truck} name={cropName(p.crop, lang)} lines={[c.route(unionName(p.union, lang), stop(p.dispatch.buyer_name, lang)), kilos(p.loaded_kg, lang)]} value={money(Math.round(p.dispatch.contract_value_tk), lang)} unit={c.held} />
    : <Row key={p.pool_id} to={`${HOME}/${p.pool_id}`} selected={p === pool} icon={Truck} name={cropName(p.crop, lang)} lines={[where(p, lang), c.toGo(kilos(p.remaining_kg, lang))]} value={percent(p.fill_pct, lang)} unit={c.full} />;
  return (
    <Shell>
      <Page title={c.title} open={Boolean(id)} looking={!seat.can && seat.name}>
        {pools.length === 0 ? <Loading /> : (
          <Split open={Boolean(id)} list={
            <>
              {near.length > 0 && <Group title={c.nearly}>{near.map(row)}</Group>}
              {road.length > 0 && <Group title={c.road}>{road.map(row)}</Group>}
              {filling.length > 0 && <Group title={c.filling}>{filling.map(row)}</Group>}
            </>
          }>
            {pool && (pool.dispatch ? <OnTheRoad key={pool.pool_id} pool={pool} c={c} lang={lang} can={seat.can} /> : <Fill key={pool.pool_id} pool={pool} step={step} c={c} lang={lang} can={seat.can} />)}
          </Split>
        )}
      </Page>
    </Shell>
  );
}

function Lots({ pool, c, lang }: { pool: PoolView; c: Copy; lang: Lang }) {
  const list = useMore([...pool.lots].reverse(), 3);
  const price = pool.dispatch?.contract_price_tk_per_kg;
  return (
    <Box title={price ? c.each : c.on} aside={price ? <Tag>{c.example}</Tag> : undefined}>
      <Facts rows={list.shown.map((lot) => [lot.farmer_id, price ? money(Math.round(lot.weight_kg * price), lang) : c.lot(kilos(lot.weight_kg, lang), lot.grade)])} />
      {list.hidden && <Quiet onClick={list.showAll}>{c.see(pool.lots.length)}</Quiet>}
      {price && <Text small>{c.noPay}</Text>}
    </Box>
  );
}

function Fill({ pool, step, c, lang, can }: { pool: PoolView; step?: string; c: Copy; lang: Lang; can: boolean }) {
  const s = useCopy(SALE);
  const [farmer, setFarmer] = useState("");
  const [kg, setKg] = useState("");
  const [grade, setGrade] = useState<"A" | "B">("A");
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState<JoinPoolResult | null>(null);
  const act = useAct();
  const here = `${HOME}/${pool.pool_id}`;
  const weight = numberOf(kg), id = farmer.trim().toUpperCase();
  const badFarmer = !/^[A-Z0-9-]{3,40}$/.test(id), badKg = !(weight >= 10 && weight <= 5_000);
  const of = num(pool.capacity_kg, lang);

  if (done && step === "check") {
    if (!done.accepted) return (
      <Detail back={s.back} backTo={here} step title={c.not}>
        <Text>{c.why[turnedDown(done.message)]}</Text>
        <Actions><Main icon={ArrowRight} onClick={() => { setDone(null); navigate(HOME); }}>{c.all}</Main></Actions>
      </Detail>
    );
    return (
      <Detail done title={done.idempotent_replay ? c.same : c.added}>
        <Text>{done.idempotent_replay ? c.sameMore : c.noOff}</Text>
        <Actions><Main icon={ArrowRight} onClick={() => { setDone(null); setFarmer(""); setKg(""); setTried(false); replace(here); }}>{c.seeTruck}</Main></Actions>
      </Detail>
    );
  }
  if (step === "check" && can && !badFarmer && !badKg) {
    const fills = weight >= pool.remaining_kg, takes = Math.min(weight, pool.remaining_kg), over = weight - takes;
    const add = () => act.run("add", () => api.joinPool({ cluster_id: pool.pool_id, farmer_id: id, crop: pool.crop, weight_kg: weight, grade: `Grade-${grade}` }), (result) => {
      put(result.pool);
      void refreshPools();
      // A truck this lot fills has left: its own page now shows the buyer and the money.
      if (result.accepted && result.pool.dispatch) replace(here);
      else setDone(result);
    });
    return (
      <Detail back={s.back} backTo={here} step title={fills ? c.fills : c.addQ(kilos(weight, lang))}>
        <Box>
          <Bar pct={((pool.loaded_kg + takes) / pool.capacity_kg) * 100} color="bg-k-good" />
          <Facts rows={[[c.thisLot, c.lot(kilos(weight, lang), grade)], [c.who, id], [c.after, fills ? c.afterFull(kilos(pool.capacity_kg, lang)) : kilos(pool.loaded_kg + takes, lang)]]} />
        </Box>
        <Text>{fills ? c.fillsMore : `${c.then(num(pool.loaded_kg + takes, lang), of)} ${c.noOff}`}{over > 0 ? ` ${c.rest(kilos(over, lang))}` : ""}</Text>
        <ProblemNote problem={act.problem} />
        <Actions>
          <Main icon={ArrowRight} busy={act.busy === "add"} onClick={() => void add()}>{fills ? c.send : c.addIt}</Main>
          <NotYet to={here}>{s.notYet}</NotYet>
        </Actions>
      </Detail>
    );
  }
  return (
    <Detail back={c.all} backTo={HOME} title={c.toFill(kilos(pool.remaining_kg, lang))} sub={c.sub(cropName(pool.crop, lang), placeName(pool.union, lang), placeName(pool.upazila, lang))} doodle="truck">
      <div className="grid gap-1.5">
        <Bar pct={pool.fill_pct} color="bg-k-good" />
        <p className="t-body m-0 font-semibold tabular-nums">{c.load(num(pool.loaded_kg, lang), of, pool.lots.length)}</p>
        <Text small>{c.rule}</Text>
      </div>
      {can && (
        <form className="contents" onSubmit={(e) => { e.preventDefault(); setTried(true); setDone(null); if (!badFarmer && !badKg) navigate(`${here}/check`); }}>
          <Box title={c.add}>
            <TextField label={c.farmer} hint={c.farmerHint} value={farmer} onChange={setFarmer} maxLength={40} lang="en" placeholder={`FARM-${pool.pool_id.slice(5, 8)}-012`} error={tried && badFarmer ? c.farmerBad : undefined} />
            <TextField label={c.kg} hint={c.kgHint(kilos(pool.remaining_kg, lang))} value={kg} onChange={setKg} inputMode="decimal" maxLength={7} error={tried && badKg ? c.kgBad : undefined} />
            <Chips label={c.grade} hint={c.gradeHint} value={grade} onChange={setGrade} options={[{ value: "A", label: lang === "bn" ? "এ" : "A" }, { value: "B", label: lang === "bn" ? "বি" : "B" }]} />
          </Box>
          <div className="contents max-lg:[&>*]:order-1"><Actions><Main type="submit" icon={ArrowRight}>{c.check}</Main></Actions></div>
        </form>
      )}
      <Lots pool={pool} c={c} lang={lang} />
    </Detail>
  );
}

/** A truck that has left: whose money is held, and what a warm load does to its road. */
function OnTheRoad({ pool, c, lang, can }: { pool: PoolView; c: Copy; lang: Lang; can: boolean }) {
  const s = useCopy(SALE);
  const [temp, setTemp] = useState("");
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<{ temp: number; what: "safe" | "nearer" | "late" } | null>(null);
  const act = useAct();
  const d = pool.dispatch;
  if (!d) return null;
  const value = numberOf(temp), bad = !(value >= -5 && value <= 55);
  const send = () => {
    setTried(true);
    if (bad) return;
    void act.run("temp", () => api.transitCheck(pool.pool_id, value), (next) => {
      put(next);
      const last = [...(next.recent_events ?? [])].reverse().find((e) => /^(TransitChecked|TransitAtRisk|TruckRerouted)$/.test(e.event_type));
      setSent({ temp: value, what: last?.event_type === "TruckRerouted" ? "nearer" : last?.event_type === "TransitAtRisk" ? "late" : "safe" });
      setTemp("");
      setTried(false);
    });
  };
  return (
    <Detail back={c.all} backTo={HOME} title={c.gone} sub={c.goneSub(kilos(pool.loaded_kg, lang), cropName(pool.crop, lang), pool.lots.length, pool.fill_pct >= 100)} doodle="truck">
      <Box>
        <Held title={c.heldFor(money(Math.round(d.contract_value_tk), lang))}>{s.demo}</Held>
        <Facts rows={[[c.going, whoName(d.buyer_name, lang)], [c.price, c.net(aKilo(d.contract_price_tk_per_kg, lang))], d.road_distance_km !== undefined && [c.distance, trip(d.road_distance_km, d.eta_hours, lang)]]} />
      </Box>
      <Lots pool={pool} c={c} lang={lang} />
      {can && (
        <Box title={c.hot}>
          <Text small>{c.hotMore}</Text>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <TextField label={c.temp} value={temp} onChange={(v) => { setTemp(v); setSent(null); }} inputMode="decimal" maxLength={5} error={tried && bad ? c.tempBad : undefined} />
            <Second icon={Thermometer} type="submit" busy={act.busy === "temp"} className="lg:justify-self-start">{c.sendTemp}</Second>
          </form>
          <ProblemNote problem={act.problem} />
          <div role="status" className="grid gap-2 empty:hidden">
            {sent?.what === "safe" && <><div><Pill>{c.safe(num(sent.temp, lang, Number.isInteger(sent.temp) ? 0 : 1))}</Pill></div><Text small>{c.safeMore}</Text></>}
            {sent?.what === "nearer" && <Note tone="warning" title={c.nearer}>{c.nearerMore(whoName(d.buyer_name, lang))}</Note>}
            {sent?.what === "late" && <Note tone="danger" title={c.late}>{c.lateMore}</Note>}
          </div>
        </Box>
      )}
    </Detail>
  );
}
