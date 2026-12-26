import { ArrowRight, CircleAlert, Sprout, Truck } from "lucide-react";
import { useEffect, useState } from "react";

import { api, type MarketLot, type PriceMonitorReport } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { navigate, replace } from "../lib/router";
import { useAppState, type Lang } from "../state/store";
import { cropName, placeName, whoName } from "../story/words";
import { numberOf, useAct, useDesk, useSeat } from "./desk";
import { Actions, Amount, Box, Chips, Detail, Facts, Group, LoadFailed, Loading, Main, Note, NotYet, Pill, ProblemNote, Quiet, Row, Second, Split, Text, TextField } from "./kit";
import { Held, HeatNote, lotTitle, ReportPage, Reports, RoadFacts, SALE, SalePill, SaleSteps } from "./sale";
import { aKilo, gradeName, kilos, money, offersOn, soldTo } from "./say";
import { Page, Shell } from "./Shell";

const COPY = {
  en: {
    lots: "Lots", purchases: "Purchases", trucks: "Shared trucks", title: "Lots open for offers", outbid: "You were outbid", ahead: "You are ahead", others: "Other lots open now", allLots: "All lots",
    youOffered: (kg: string, tk: string) => `${kg}, you offered ${tk}`, highest: "a kilo, highest", yours: "your offer, a kilo", asked: "a kilo, asked", noOffers: "No offers yet", behind: "Another buyer is ahead",
    none: "No lots are open right now", noneMore: "New lots show here when a farmer puts a crop up for sale.",
    sub: (grade: string, ask: string | null) => `${grade}, set by the farmer.${ask ? ` Asks ${ask}.` : ""}`, farmer: "Farmer", high: "Highest offer", your: "Your offer", next: "Next highest", noneYet: "None yet",
    more: "Offer more", first: "Make an offer", price: "Your price, Tk a kilo", above: "Above the highest by", pay: (kg: string) => `You pay for ${kg}`, fare: "Truck fare", notIn: "Not included", check: "Check my offer",
    low: (tk: string) => `This is not above the highest offer, ${tk}.`, bad: "Enter a price from 1 to 500.",
    q: (price: string) => `Offer ${price}?`, ifYes: "If the farmer accepts, you pay", lot: "Lot", terms: "You can raise your offer later, but you cannot take it back. The money is held until the driver confirms delivery.", send: (tk: string) => `Offer ${tk}`,
    top: (tk: string) => `You are the highest at ${tk}`, topMore: "The farmer decides next. You do not need to offer more.", raise: "Raise my offer", see: "See lots you can buy",
    bought: "Your purchases", way: "On the way", done: "Finished", from: (kg: string, who: string) => `${kg} from ${who}`, held: "held", paid: "paid", back: "paid back", noBuy: "You have not bought anything yet", noBuyMore: "When a farmer accepts your offer, it shows here.",
    boughtAt: (who: string, price: string) => `Bought from ${who} at ${price}`, yourHeld: (tk: string) => `Your ${tk} is held`, heldMore: "It goes to the farmer when the driver confirms delivery.", paidFarmer: (tk: string) => `The farmer was paid ${tk}`, refund: (tk: string) => `You were paid back ${tk}`, refundMore: "The bank cancelled this sale.",
    poolTitle: "Shared trucks filling now", poolMore: "One crop on each truck, up to 5,000 kg. You cannot make an offer here. When a truck leaves, the app picks the buyer by estimated price.", poolLine: (place: string, n: number) => `${place}, ${n} lots`, of: (kg: string) => `of ${kg}`, noPools: "No truck is filling right now",
    shop: "Shop prices in Dhaka", source: "Measured in 2026 by the World Food Programme.", staple: { rice_coarse: "Coarse rice", lentils_masur: "Red lentils", wheat_flour: "Wheat flour", palm_oil: "Palm oil" } as Record<string, string>, litre: (tk: string) => `${tk} a litre`,
  },
  bn: {
    lots: "ফসলের লট", purchases: "আমার কেনা", trucks: "যৌথ ট্রাক", title: "যেসব লটে দর দিতে পারেন", outbid: "আপনার চেয়ে বেশি দর এসেছে", ahead: "আপনি এগিয়ে আছেন", others: "আরও যেসব লট খোলা আছে", allLots: "সব লট",
    youOffered: (kg: string, tk: string) => `${kg}, আপনার দর ${tk}`, highest: "কেজিতে সর্বোচ্চ দর", yours: "কেজিতে আপনার দর", asked: "কেজিতে চাওয়া দাম", noOffers: "এখনো কেউ দর দেননি", behind: "অন্যের দর বেশি",
    none: "এখন কোনো লট খোলা নেই", noneMore: "কোনো কৃষক ফসল বিক্রির জন্য দিলে এখানে দেখাবে।",
    sub: (grade: string, ask: string | null) => `${grade}, কৃষক নিজে দিয়েছেন।${ask ? ` চেয়েছেন ${ask}।` : ""}`, farmer: "কৃষক", high: "সর্বোচ্চ দর", your: "আপনার দর", next: "তার পরের দর", noneYet: "এখনো নেই",
    more: "দর বাড়ান", first: "দর দিন", price: "আপনার দর, কেজিতে টাকা", above: "সর্বোচ্চ দরের চেয়ে বেশি", pay: (kg: string) => `${kg}র জন্য দেবেন`, fare: "ট্রাক ভাড়া", notIn: "এর মধ্যে নেই", check: "দরটি দেখে নিন",
    low: (tk: string) => `এটি সর্বোচ্চ দর ${tk}র চেয়ে বেশি নয়।`, bad: "১ থেকে ৫০০-এর মধ্যে দর দিন।",
    q: (price: string) => `${price} দর দেবেন?`, ifYes: "কৃষক রাজি হলে দিতে হবে", lot: "লট", terms: "পরে দর বাড়াতে পারবেন, কিন্তু ফিরিয়ে নিতে পারবেন না। মাল পৌঁছেছে বলে চালক না জানানো পর্যন্ত টাকা জমা থাকবে।", send: (tk: string) => `${tk} দর দিন`,
    top: (tk: string) => `${tk}য় আপনিই এগিয়ে`, topMore: "এবার কৃষক ঠিক করবেন। আর দর বাড়ানোর দরকার নেই।", raise: "আমার দর বাড়ান", see: "যেসব লট কিনতে পারেন, দেখুন",
    bought: "আপনার কেনা ফসল", way: "পথে আছে", done: "শেষ হয়েছে", from: (kg: string, who: string) => `${kg}, ${who}`, held: "জমা আছে", paid: "দেওয়া হয়েছে", back: "ফেরত পেয়েছেন", noBuy: "এখনো কিছু কেনেননি", noBuyMore: "কোনো কৃষক আপনার দরে রাজি হলে এখানে দেখাবে।",
    boughtAt: (who: string, price: string) => `${who}র কাছ থেকে ${price} দরে কেনা`, yourHeld: (tk: string) => `আপনার ${tk} জমা রাখা আছে`, heldMore: "মাল পৌঁছেছে বলে চালক জানালে টাকা কৃষক পাবেন।", paidFarmer: (tk: string) => `কৃষক ${tk} পেয়েছেন`, refund: (tk: string) => `আপনি ${tk} ফেরত পেয়েছেন`, refundMore: "ব্যাংক বিক্রিটি বাতিল করেছে।",
    poolTitle: "যেসব যৌথ ট্রাক ভরছে", poolMore: "এক ট্রাকে এক রকম ফসল, সর্বোচ্চ ৫,০০০ কেজি। এখানে দর দেওয়া যায় না। ট্রাক ছাড়ার সময় আনুমানিক দাম দেখে অ্যাপ ক্রেতা ঠিক করে।", poolLine: (place: string, n: number) => `${place}, ${num(n, "bn")}টি লট`, of: (kg: string) => `${kg}-এর মধ্যে`, noPools: "এখন কোনো ট্রাক ভরছে না",
    shop: "ঢাকায় খুচরা দাম", source: "২০২৬ সালে বিশ্ব খাদ্য কর্মসূচির (ডব্লিউএফপি) সংগ্রহ করা দাম।", staple: { rice_coarse: "মোটা চাল", lentils_masur: "মসুর ডাল", wheat_flour: "আটা", palm_oil: "পাম তেল" } as Record<string, string>, litre: (tk: string) => `লিটার ${tk}`,
  },
};
type Copy = (typeof COPY)["en"];
const LOTS = "/os/buyer", BOUGHT = "/os/buyer/purchases", TRUCKS = "/os/buyer/trucks";
const STEPS_UP = [0.25, 0.5, 1];

const highestOf = (lot: MarketLot) => offersOn(lot)[0];
const farmerLine = (lot: MarketLot, lang: Lang) => [whoName(lot.farmer_name, lang), placeName(lot.upazila || lot.district, lang)].join(", ");
/** The next sensible price: a step above the highest, else what the farmer asks, else a little over the cost of growing it. */
const suggested = (lot: MarketLot) => highestOf(lot) ? highestOf(lot).price_tk_per_kg + STEPS_UP[0] : lot.asking_price_tk_per_kg ?? lot.floor_tk_per_kg + 2;

export default function Buyer({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const seat = useSeat("buyer");
  const { data, failed, reload } = useDesk(api.marketLots);
  const tab = rest[0] === "purchases" ? BOUGHT : rest[0] === "trucks" ? TRUCKS : LOTS;
  const [id, step] = tab === LOTS ? rest : rest.slice(1);
  const title = tab === LOTS ? c.title : tab === BOUGHT ? c.bought : c.poolTitle;
  return (
    <Shell tabs={[{ to: LOTS, label: c.lots }, { to: BOUGHT, label: c.purchases }, { to: TRUCKS, label: c.trucks }]} current={tab}>
      <Page key={tab} title={title} open={Boolean(id)} looking={!seat.can && seat.name}>
        {tab === TRUCKS ? <Trucks c={c} /> : (
          <>
            {failed && <LoadFailed />}
            {data === null ? !failed && <Loading />
              : tab === LOTS ? <Lots c={c} lots={data.filter((lot) => lot.status === "OPEN")} me={seat.id} can={seat.can} id={id} step={step} reload={reload} />
              : <Purchases c={c} lots={data.filter((lot) => soldTo(lot)?.buyer_id === seat.id)} can={seat.can} id={id} step={step} reload={reload} />}
          </>
        )}
      </Page>
    </Shell>
  );
}

interface ListProps { c: Copy; lots: MarketLot[]; can: boolean; id?: string; step?: string; reload: () => Promise<void> }

function Lots({ c, lots, me, can, id, step, reload }: ListProps & { me: string }) {
  const lang = useAppState((s) => s.lang);
  // A typed price survives the walk to the check page and back.
  const [prices, setPrices] = useState<Record<string, string>>({});
  const mineOn = (lot: MarketLot) => offersOn(lot).find((b) => b.buyer_id === me);
  const outbid = lots.filter((lot) => mineOn(lot) && highestOf(lot).buyer_id !== me);
  const ahead = lots.filter((lot) => mineOn(lot) && highestOf(lot).buyer_id === me);
  const others = lots.filter((lot) => !mineOn(lot));
  const first = outbid[0] ?? others[0] ?? ahead[0];
  const lot = id ? lots.find((l) => l.lot_id === id) : first;
  const row = (l: MarketLot) => {
    const mine = mineOn(l), top = highestOf(l);
    const lead = top?.buyer_id === me;
    const kg = kilos(l.weight_kg, lang);
    const shown = top?.price_tk_per_kg ?? l.asking_price_tk_per_kg;
    return <Row key={l.lot_id} to={`${LOTS}/${l.lot_id}`} selected={l.lot_id === lot?.lot_id} icon={Sprout} name={cropName(l.crop, lang)}
      lines={[mine && !lead ? c.youOffered(kg, money(mine.price_tk_per_kg, lang)) : `${kg}, ${placeName(l.upazila || l.district, lang)}`]}
      value={shown ? money(shown, lang) : undefined} unit={lead ? c.yours : top ? c.highest : c.asked}
      status={mine && !lead && <Pill tone="warning">{c.behind}</Pill>} />;
  };
  return (
    <Split open={Boolean(id)} list={
      <>
        {outbid.length > 0 && <Group title={c.outbid}>{outbid.map(row)}</Group>}
        {ahead.length > 0 && <Group title={c.ahead}>{ahead.map(row)}</Group>}
        {others.length > 0 && <Group title={c.others}>{others.map(row)}</Group>}
        {lots.length === 0 && <Note icon={Sprout} title={c.none}>{c.noneMore}</Note>}
      </>
    }>
      {lot ? <Offer key={lot.lot_id} c={c} lot={lot} me={me} can={can} check={step === "check" && can} price={prices[lot.lot_id]} setPrice={(p) => setPrices((all) => ({ ...all, [lot.lot_id]: p }))} reload={reload} />
        : id && <Detail back={c.allLots} backTo={LOTS} title={c.none}><Text>{c.noneMore}</Text></Detail>}
    </Split>
  );
}

function Offer({ c, lot, me, can, check, price, setPrice, reload }: { c: Copy; lot: MarketLot; me: string; can: boolean; check: boolean; price?: string; setPrice: (price: string) => void; reload: () => Promise<void> }) {
  const s = useCopy(SALE);
  const lang = useAppState((st) => st.lang);
  const [tried, setTried] = useState(false);
  const [raising, setRaising] = useState(false);
  const act = useAct();
  const here = `${LOTS}/${lot.lot_id}`;
  const offers = offersOn(lot);
  const top = offers[0], next = offers.find((b) => b.buyer_id !== me), mine = offers.find((b) => b.buyer_id === me);
  const lead = Boolean(top) && top.buyer_id === me;
  const typed = price ?? num(suggested(lot), lang, 2);
  const value = numberOf(typed);
  const high = top?.price_tk_per_kg ?? 0;
  const error = !(value >= 1 && value <= 500) ? c.bad : top && value <= high ? c.low(money(high, lang)) : undefined;
  const total = Number.isFinite(value) ? money(value * lot.weight_kg, lang) : "";
  const by = top && !error ? STEPS_UP.find((up) => Math.abs(value - high - up) < 0.001) : undefined;

  if (check && !error) return (
    <Detail back={s.back} backTo={here} step title={c.q(aKilo(value, lang))}>
      <Box>
        <Amount label={c.ifYes} value={total} note={s.demo} />
        <Facts rows={[[c.lot, lotTitle(lot, lang)], [c.farmer, farmerLine(lot, lang)], [c.fare, c.notIn]]} />
      </Box>
      <Text>{c.terms}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={ArrowRight} busy={act.busy === "bid"} onClick={() => void act.run("bid", () => api.placeBid(lot.lot_id, value), async () => { await reload(); setRaising(false); replace(here); })}>{c.send(money(value, lang))}</Main>
        <NotYet to={here}>{s.notYet}</NotYet>
      </Actions>
    </Detail>
  );

  const form = can && (!lead || raising);
  return (
    <Detail back={c.allLots} backTo={LOTS} title={lotTitle(lot, lang)} sub={c.sub(gradeName(lot.grade, lang), lot.asking_price_tk_per_kg ? aKilo(lot.asking_price_tk_per_kg, lang) : null)}>
      {lead && <Note tone="success" title={c.top(money(high, lang))}>{c.topMore}</Note>}
      <Box>
        <Facts rows={[[c.farmer, farmerLine(lot, lang)], [c.high, top ? lead ? money(high, lang) : `${money(high, lang)}, ${whoName(top.buyer_name, lang)}` : c.noneYet],
          lead ? next && [c.next, `${money(next.price_tk_per_kg, lang)}, ${whoName(next.buyer_name, lang)}`] : mine && [c.your, money(mine.price_tk_per_kg, lang)]]} />
      </Box>
      {form && (
        <Box title={top ? c.more : c.first}>
          <TextField label={c.price} value={typed} onChange={(v) => { setPrice(v); setTried(true); }} inputMode="decimal" maxLength={7} error={tried ? error : undefined} />
          {top && <Chips label={c.above} value={by ? String(by) : null} onChange={(up) => setPrice(num(high + Number(up), lang, 2))} options={STEPS_UP.map((up) => ({ value: String(up), label: money(up, lang) }))} />}
          <p className="m-0 flex items-baseline justify-between gap-4 rounded-[0.875rem] bg-k-soft px-4 py-3"><span className="t-body">{c.pay(kilos(lot.weight_kg, lang))}</span><span className="t-h3 tabular-nums">{error ? "–" : total}</span></p>
          <Facts rows={[[c.fare, c.notIn]]} />
        </Box>
      )}
      {lead && can && !raising && <Quiet onClick={() => setRaising(true)}>{c.raise}</Quiet>}
      {form ? <Actions><Main icon={ArrowRight} onClick={() => { setTried(true); if (!error) navigate(`${here}/check`); }}>{c.check}</Main></Actions>
        : lead && <Actions><Second icon={ArrowRight} to={LOTS} className="lg:hidden">{c.see}</Second></Actions>}
    </Detail>
  );
}

function Purchases({ c, lots, can, id, step, reload }: ListProps) {
  const s = useCopy(SALE);
  const lang = useAppState((st) => st.lang);
  const way = lots.filter((lot) => lot.status === "SOLD" || lot.status === "IN_TRANSIT");
  const done = lots.filter((lot) => !way.includes(lot));
  const lot = id ? lots.find((l) => l.lot_id === id) : way[0] ?? done[0];
  const row = (l: MarketLot) => <Row key={l.lot_id} to={`${BOUGHT}/${l.lot_id}`} selected={l.lot_id === lot?.lot_id} icon={l.status === "DELIVERED" ? Sprout : Truck} name={cropName(l.crop, lang)}
    lines={[c.from(kilos(l.weight_kg, lang), whoName(l.farmer_name, lang))]} value={money(l.escrow?.amount_tk ?? 0, lang)} unit={l.escrow?.status === "RELEASED" ? c.paid : l.escrow?.status === "REFUNDED" ? c.back : c.held} status={l.status !== "CANCELLED" && <SalePill lot={l} />} />;
  const here = lot && `${BOUGHT}/${lot.lot_id}`;
  const bid = lot && soldTo(lot);
  const amount = money(lot?.escrow?.amount_tk ?? 0, lang);
  return (
    <Split open={Boolean(id)} list={
      <>
        {way.length > 0 && <Group title={c.way}>{way.map(row)}</Group>}
        {done.length > 0 && <Group title={c.done}>{done.map(row)}</Group>}
        {lots.length === 0 && <Note icon={Truck} title={c.noBuy}>{c.noBuyMore}</Note>}
      </>
    }>
      {!lot || !here ? id && <Detail back={c.bought} backTo={BOUGHT} title={c.noBuy}><Text>{c.noBuyMore}</Text></Detail>
        : step === "report" && can ? <ReportPage lot={lot} role="buyer" backTo={here} reload={reload} /> : (
          <Detail back={c.bought} backTo={BOUGHT} title={lotTitle(lot, lang)} sub={bid && c.boughtAt(whoName(lot.farmer_name, lang), aKilo(bid.price_tk_per_kg, lang))} doodle="truck">
            <Box>
              {lot.status !== "CANCELLED" && <SaleSteps lot={lot} />}
              {lot.escrow?.status === "HELD" ? <Held title={c.yourHeld(amount)}>{c.heldMore}</Held>
                : lot.escrow?.status === "RELEASED" ? <Note tone="success" title={c.paidFarmer(amount)}>{s.demo}</Note>
                : <Note tone="warning" title={c.refund(amount)}>{c.refundMore}</Note>}
              <HeatNote lot={lot} />
              <RoadFacts lot={lot} from />
            </Box>
            <Reports lot={lot} more={s.hasMore} />
            {can && lot.escrow?.status !== "REFUNDED" && <Quiet icon={CircleAlert} to={`${here}/report`}>{s.report}</Quiet>}
          </Detail>
        )}
    </Split>
  );
}

function Trucks({ c }: { c: Copy }) {
  const lang = useAppState((s) => s.lang);
  const pools = useAppState((s) => s.pools).filter((p) => p.status === "OPEN");
  const [prices, setPrices] = useState<PriceMonitorReport["series"]>([]);
  useEffect(() => {
    let gone = false;
    // The list of trucks stands on its own: with no price report the box is left out.
    api.priceMonitor("Dhaka").then((report) => !gone && setPrices(report.series), () => undefined);
    return () => { gone = true; };
  }, []);
  const staples = Object.keys(c.staple).flatMap((key) => prices.filter((p) => p.key.startsWith(`${key}|`)).slice(0, 1).map((p) => ({ ...p, name: c.staple[key] })));
  const month = (iso: string) => new Date(`${iso}-15`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { month: "long" });
  return (
    <>
      <Text>{c.poolMore}</Text>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        <div className="grid justify-items-start gap-3 [&>section]:w-full">
          {pools.length === 0 ? <Note icon={Truck} title={c.noPools} /> : (
            <Group>
              {pools.map((p) => <Row key={p.pool_id} icon={Truck} name={cropName(p.crop, lang)} lines={[c.poolLine(placeName(p.upazila, lang), p.smallholders)]} value={kilos(p.loaded_kg, lang)} unit={c.of(num(p.capacity_kg, lang))} />)}
            </Group>
          )}
          <Quiet to={LOTS}>{c.see}</Quiet>
        </div>
        {staples.length > 0 && (
          <section className="grid gap-3 rounded-[1.25rem] bg-k-card p-5 lg:p-8">
            <h2 className="t-h3 m-0">{c.shop}</h2>
            <Facts rows={staples.map((p) => [p.name, `${/^l/i.test(p.unit) ? c.litre(money(p.last_price_tk, lang)) : aKilo(p.last_price_tk, lang)}, ${month(p.last_month)}`])} />
            <Text small>{c.source}</Text>
          </section>
        )}
      </div>
    </>
  );
}
