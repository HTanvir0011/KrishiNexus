import { ArrowRight, Camera, CircleAlert, Plus, Sprout, Trash2, Truck } from "lucide-react";
import { useState } from "react";

import { api, WALLET_PROVIDERS, type Crop, type MarketBid, type MarketLot, type PoolView, type Wallet } from "../api/client";
import { bnDigits, cn, latinDigits, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { navigate, replace } from "../lib/router";
import { useAppState, type Lang } from "../state/store";
import { SelectField } from "../story/parts";
import { cropName, DISTRICTS, placeName, townName, walletName, whoName } from "../story/words";
import { numberOf, useAct, useDesk, useSeat } from "./desk";
import { FARMER_TABS } from "./farmer";
import { Actions, Amount, Box, Chips, Detail, Facts, Group, Listen, LoadFailed, Loading, Main, Note, NotYet, Pill, ProblemNote, Quiet, Row, Second, Split, Text, TextField } from "./kit";
import { buyerOf, Held, HeatNote, lotTitle, ReportPage, Reports, RoadFacts, SALE, SalePill, SaleSteps, seededText } from "./sale";
import { aKilo, cropWord, gradeName, kilos, money, offersOn, ofBn, percent, soldTo } from "./say";
import { Page, Shell } from "./Shell";

const COPY = {
  en: {
    ask: "Ask", sales: "My sales", title: "Your sales", needs: "Needs your answer", onSale: "On sale", way: "On the way", waiting: "Waiting to leave", done: "Finished",
    offers: (n: number) => (n === 0 ? "No offers yet" : `${n} offer${n === 1 ? "" : "s"}`), best: "a kilo, best", kilo: "a kilo", asked: "a kilo, asked", low: "Below your cost",
    to: (kg: string, who: string) => `${kg}, to ${who}`, onDelivery: "paid on delivery", paidYou: "paid to you", refunded: "paid back", truck: "Shared truck", full: "full", heldFor: "held, estimate",
    put: "Put a crop up for sale", none: "You have nothing on sale", noneMore: "Put a crop up for sale, and buyers can offer you a price.",
    lot: (grade: string, ask: string | null) => `${grade}.${ask ? ` You asked ${ask}.` : ""}`, bestOffer: "Best offer", accept: "Accept", noOffers: "No offers yet", noOffersMore: "Buyers can see your crop. Offers will show here.",
    cost: (crop: string, floor: string) => `Growing ${crop} costs about ${floor} (estimate).`, compare: { one: " This offer is above that.", oneLow: " This offer is below that.", both: " Both offers are above that.", all: " All offers are above that.", some: " Some offers are below that." },
    off: "Take this off sale", offQ: (crop: string) => `Take this ${crop} off sale?`, offPotato: "Take these potatoes off sale?", lose: (n: number) => (n === 0 ? "Nobody has offered yet" : n === 1 ? "You lose this offer" : n === 2 ? "You lose both offers" : `You lose all ${n} offers`), noUndo: "You cannot undo this. To sell them later, you put them up for sale again.", keep: "Keep them on sale",
    sellTo: (who: string) => `Sell to ${who}?`, listen: "Listen to this page", youGet: "You get", yourCrop: "Your crop", price: "Price", otherOffer: (n: number) => (n === 1 ? "The other offer" : `The other ${n} offers`), turned: "Will be turned down",
    payout: "Where should payouts go?", number: (wallet: string) => `Your ${wallet} number`, numberHint: "11 digits, starting 01. Bangla digits are fine.", numberBad: "Enter 11 digits, starting 013 to 019.", locked: (wallet: string) => `Payouts go to the ${wallet} account you signed up with.`,
    terms: "The buyer’s money is held first. You are paid when the driver confirms delivery. After you sell, you cannot cancel in the app.", sellFor: (tk: string) => `Sell for ${tk}`,
    lossQ: "This price is below your cost", loss: (tk: string, kg: string) => `You would lose about ${tk} on ${kg}.`, thisOffer: "This offer", avg: "Average cost to grow", waitBetter: "Wait for a better offer", atLoss: "Sell at a loss",
    soldTo: (who: string) => `Sold to ${who}`, held: (tk: string) => `${tk} is held for you`, heldMore: "You do not have it yet. You are paid when the driver confirms delivery.", next: "What happens next", drivers: "Drivers can see your lot now. We show it here when one takes the job.",
    paidOn: "You are paid on", backSales: "Back to my sales", soldAt: (price: string) => `Sold at ${price}`,
    reportMore: "You do not need to do anything now. If the driver confirms delivery before the bank decides, you are paid. The bank can also pay the buyer back.", side: "Tell the bank your side",
    paid: (tk: string) => `You have been paid ${tk}`, sent: (where: string) => `Sent to ${where}`, back: "The bank paid the buyer back", backMore: "This sale was cancelled. You can put the crop up for sale again.",
    what: "What are you selling?", crop: "Crop", kg: "How many kilos?", kgHint: "50 to 20,000 kg. One maund is 40 kg.", kgBad: "Enter a number from 50 to 20,000.", grade: "Grade", grades: { A: "A, best", B: "B, for wholesale", C: "C, for processing" }, gradeHint: "You set this yourself, and buyers are told so.", gradeBad: "Choose a grade first.", photo: "Not sure? Check with a photo",
    district: "District", want: "Price you want, Tk a kilo (optional)", wantBad: "Enter a price from 1 to 500, or leave it empty.", go: "Ask buyers for offers",
    pool: (on: string, of: string) => `${on} of ${of} kg are on it now.`, yourLoad: "Your load", leavesFrom: "Leaves from", when: "Leaves", whenFull: "When full, or after 8 hours if 80% full", noTakeOff: "You cannot take your crop off this truck in the app.",
    poolGone: "This truck has left", yourShare: "Your share", poolHeld: "This demo has no step yet for paying out money from shared trucks.",
  },
  bn: {
    ask: "জিজ্ঞাসা", sales: "আমার বিক্রি", title: "আপনার বিক্রি", needs: "আপনার উত্তর দরকার", onSale: "বিক্রির জন্য দেওয়া", way: "পথে আছে", waiting: "ছাড়ার অপেক্ষায়", done: "শেষ হয়েছে",
    offers: (n: number) => (n === 0 ? "এখনো কেউ দর দেননি" : `${num(n, "bn")}টি দর`), best: "কেজিপ্রতি, সর্বোচ্চ", kilo: "কেজিপ্রতি", asked: "কেজিপ্রতি চেয়েছেন", low: "খরচের চেয়ে কম",
    to: (kg: string, who: string) => `${kg}, ${who} কিনেছে`, onDelivery: "পৌঁছালে পাবেন", paidYou: "পেয়েছেন", refunded: "ফেরত গেছে", truck: "যৌথ ট্রাক", full: "ভরেছে", heldFor: "জমা আছে, আনুমানিক",
    put: "ফসল বিক্রির জন্য দিন", none: "এখন বিক্রির জন্য কিছু নেই", noneMore: "ফসল বিক্রির জন্য দিন, ক্রেতারা দর দেবেন।",
    lot: (grade: string, ask: string | null) => `${grade}।${ask ? ` আপনি চেয়েছেন ${ask}।` : ""}`, bestOffer: "সবচেয়ে বেশি", accept: "রাজি", noOffers: "এখনো কেউ দর দেননি", noOffersMore: "ক্রেতারা আপনার ফসল দেখতে পাচ্ছেন। দর এলে এখানে দেখাবে।",
    cost: (crop: string, floor: string) => `${crop} ফলাতে প্রায় ${floor} খরচ হয় (আনুমানিক)।`, compare: { one: " দরটি এর চেয়ে বেশি।", oneLow: " দরটি এর চেয়ে কম।", both: " দুটি দরই এর চেয়ে বেশি।", all: " সব দরই এর চেয়ে বেশি।", some: " কিছু দর এর চেয়ে কম।" },
    off: "বিক্রি বন্ধ করুন", offQ: (crop: string) => `এই ${crop} বিক্রি বন্ধ করবেন?`, offPotato: "এই আলুর বিক্রি বন্ধ করবেন?", lose: (n: number) => (n === 0 ? "এখনো কেউ দর দেননি" : n === 1 ? "দরটি বাতিল হবে" : n === 2 ? "দুটি দরই বাতিল হবে" : `${num(n, "bn")}টি দরই বাতিল হবে`), noUndo: "এটি আর ফেরানো যাবে না। পরে বেচতে চাইলে আবার বিক্রির জন্য দিতে হবে।", keep: "বিক্রি চালু রাখুন",
    sellTo: (who: string) => `${ofBn(who)} কাছে বেচবেন?`, listen: "পাতাটি শুনুন", youGet: "আপনি পাবেন", yourCrop: "আপনার ফসল", price: "দাম", otherOffer: (n: number) => (n === 1 ? "অন্য দরটি" : `অন্য ${num(n, "bn")}টি দর`), turned: "বাতিল হবে",
    payout: "টাকা কোথায় পাবেন?", number: (wallet: string) => `আপনার ${wallet} নম্বর`, numberHint: "০১ দিয়ে শুরু, ১১ অঙ্ক। বাংলা অঙ্কেও লেখা যায়।", numberBad: "০১৩ থেকে ০১৯ দিয়ে শুরু ১১ অঙ্কের নম্বর লিখুন।", locked: (wallet: string) => `নিবন্ধনের সময় দেওয়া ${wallet} অ্যাকাউন্টেই টাকা যাবে।`,
    terms: "ক্রেতার টাকা আগে জমা রাখা হবে। মাল পৌঁছেছে বলে চালক জানালেই আপনি টাকা পাবেন। একবার বেচলে অ্যাপ থেকে আর বাতিল করা যাবে না।", sellFor: (tk: string) => `${tk}য় বেচুন`,
    lossQ: "এই দর আপনার খরচের চেয়ে কম", loss: (tk: string, kg: string) => `${kg}তে প্রায় ${tk} লোকসান হবে।`, thisOffer: "এই দর", avg: "গড় উৎপাদন খরচ", waitBetter: "ভালো দরের অপেক্ষায় থাকুন", atLoss: "লোকসানেই বেচুন",
    soldTo: (who: string) => `${ofBn(who)} কাছে বিক্রি হয়েছে`, held: (tk: string) => `ক্রেতার ${tk} জমা রাখা হয়েছে`, heldMore: "টাকা এখনো আপনি পাননি। মাল পৌঁছেছে বলে চালক জানালেই পাবেন।", next: "এরপর কী হবে", drivers: "চালকেরা এখন আপনার লটটি দেখতে পাচ্ছেন। কেউ কাজটি নিলে এখানে জানাব।",
    paidOn: "টাকা পাবেন", backSales: "আমার বিক্রিতে ফিরুন", soldAt: (price: string) => `${price} দরে বিক্রি`,
    reportMore: "এখন আপনাকে কিছু করতে হবে না। ব্যাংক সিদ্ধান্ত দেওয়ার আগে মাল পৌঁছেছে বলে চালক জানালে আপনি টাকা পাবেন। তবে ব্যাংক ক্রেতাকে টাকা ফেরতও দিতে পারে।", side: "ব্যাংককে আপনার কথা জানান",
    paid: (tk: string) => `আপনি ${tk} পেয়েছেন`, sent: (where: string) => `${where} নম্বরে পাঠানো হয়েছে`, back: "ব্যাংক ক্রেতাকে টাকা ফেরত দিয়েছে", backMore: "বিক্রিটি বাতিল হয়েছে। ফসলটি আবার বিক্রির জন্য দিতে পারেন।",
    what: "কী বেচবেন?", crop: "ফসল", kg: "কত কেজি?", kgHint: "৫০ থেকে ২০,০০০ কেজি। এক মণে ৪০ কেজি।", kgBad: "৫০ থেকে ২০,০০০-এর মধ্যে একটি সংখ্যা দিন।", grade: "গ্রেড", grades: { A: "‘এ’, সেরা", B: "‘বি’, পাইকারির জন্য", C: "‘সি’, কারখানার জন্য" }, gradeHint: "এটি আপনি নিজে ঠিক করছেন, ক্রেতাও তা জানবেন।", gradeBad: "আগে গ্রেড বেছে নিন।", photo: "নিশ্চিত নন? ছবি তুলে দেখুন",
    district: "জেলা", want: "যে দাম চান, কেজিতে টাকা (না দিলেও চলবে)", wantBad: "১ থেকে ৫০০-এর মধ্যে দাম দিন, নয়তো খালি রাখুন।", go: "ক্রেতাদের দর দিতে বলুন",
    pool: (on: string, of: string) => `ট্রাকে এখন ${of}-এর মধ্যে ${on} কেজি আছে।`, yourLoad: "আপনার মাল", leavesFrom: "কোথা থেকে ছাড়বে", when: "কখন ছাড়বে", whenFull: "ভরে গেলে, নয়তো ৮০% ভরা থাকলে ৮ ঘণ্টা পর", noTakeOff: "অ্যাপ থেকে এই ট্রাকের ফসল আর তুলে নেওয়া যায় না।",
    poolGone: "ট্রাক ছেড়ে গেছে", yourShare: "আপনার ভাগ", poolHeld: "যৌথ ট্রাকের টাকা হাতে পাওয়ার ধাপ এই ডেমোতে এখনো নেই।",
  },
};
type Copy = (typeof COPY)["en"];
const HOME = "/os/farmer/sales";

/** "My sales": what needs an answer, what is on the road, what has been paid. */
export default function FarmerSales({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const lang = useAppState((s) => s.lang);
  const seat = useSeat("farmer");
  const pools = useAppState((s) => s.pools);
  const { data, failed, reload } = useDesk(api.marketLots);
  const mine = (data ?? []).filter((lot) => lot.farmer_id === seat.id);
  const open = mine.filter((lot) => lot.status === "OPEN");
  const groups = {
    needs: open.filter((lot) => offersOn(lot).length > 0),
    onSale: open.filter((lot) => offersOn(lot).length === 0),
    way: mine.filter((lot) => lot.status === "SOLD" || lot.status === "IN_TRANSIT"),
    done: mine.filter((lot) => lot.status === "DELIVERED" || (lot.status === "CANCELLED" && lot.escrow)),
  };
  const trucks = pools.filter((p) => p.lots.some((lot) => lot.farmer_id === seat.id));
  const [id, step, bidId] = rest;
  const first = groups.needs[0] ?? groups.way[0] ?? groups.onSale[0] ?? groups.done[0];
  const lot = id ? mine.find((l) => l.lot_id === id) : first;
  const truck = trucks.find((p) => p.pool_id === id);
  const chosen = id ?? first?.lot_id;
  const row = (l: MarketLot) => <SaleRow key={l.lot_id} lot={l} c={c} lang={lang} selected={chosen === l.lot_id} />;

  return (
    <Shell tabs={FARMER_TABS(c)} current={HOME}>
      <Page title={c.title} open={Boolean(id)} looking={!seat.can && seat.name}>
        {failed && <LoadFailed />}
        {data === null ? !failed && <Loading /> : (
          <Split open={Boolean(id)} list={
            <>
              {groups.needs.length > 0 && <Group title={c.needs}>{groups.needs.map(row)}</Group>}
              {groups.way.length > 0 && <Group title={c.way}>{groups.way.map(row)}</Group>}
              {trucks.length > 0 && <Group title={c.waiting}>{trucks.map((p) => <TruckRow key={p.pool_id} pool={p} me={seat.id} c={c} lang={lang} selected={chosen === p.pool_id} />)}</Group>}
              {groups.onSale.length > 0 && <Group title={c.onSale}>{groups.onSale.map(row)}</Group>}
              {groups.done.length > 0 && <Group title={c.done}>{groups.done.map(row)}</Group>}
              {mine.length === 0 && trucks.length === 0 && <Note icon={Sprout} title={c.none}>{c.noneMore}</Note>}
              {seat.can && <Second icon={Plus} to={`${HOME}/new`} className="w-full">{c.put}</Second>}
            </>
          }>
            {id === "new" ? <NewLot c={c} lang={lang} reload={reload} home={seat.district} />
              : truck ? <TruckShare pool={truck} me={seat.id} c={c} lang={lang} />
              : !lot ? id && <Detail back={c.title} backTo={HOME} title={c.none}><Text>{c.noneMore}</Text></Detail>
              : step === "accept" && lot.status === "OPEN" && seat.can ? <Accept key={bidId} lot={lot} bid={offersOn(lot).find((b) => b.bid_id === bidId)} c={c} lang={lang} reload={reload} />
              : step === "off" && lot.status === "OPEN" && seat.can ? <TakeOff lot={lot} c={c} lang={lang} reload={reload} />
              : step === "report" && lot.escrow && seat.can ? <ReportPage lot={lot} role="farmer" backTo={`${HOME}/${lot.lot_id}`} reload={reload} />
              : lot.status === "OPEN" ? <Offers lot={lot} c={c} lang={lang} can={seat.can} />
              : <Sold lot={lot} c={c} lang={lang} can={seat.can} fresh={step === "sold"} />}
          </Split>
        )}
      </Page>
    </Shell>
  );
}

function SaleRow({ lot, c, lang, selected }: { lot: MarketLot; c: Copy; lang: Lang; selected: boolean }) {
  const to = `${HOME}/${lot.lot_id}`;
  const name = cropName(lot.crop, lang);
  if (lot.status === "OPEN") {
    const offers = offersOn(lot);
    const price = offers[0]?.price_tk_per_kg ?? lot.asking_price_tk_per_kg;
    return <Row to={to} selected={selected} icon={Sprout} name={name} lines={[`${kilos(lot.weight_kg, lang)}, ${lang === "en" && offers.length === 0 ? "no offers yet" : c.offers(offers.length)}`]}
      value={price ? money(price, lang) : undefined} unit={offers.length > 1 ? c.best : offers.length === 1 ? c.kilo : c.asked}
      status={offers[0] && offers[0].price_tk_per_kg < lot.floor_tk_per_kg && <Pill tone="warning">{c.low}</Pill>} />;
  }
  const paid = lot.escrow?.status;
  return <Row to={to} selected={selected} icon={Truck} name={name} lines={[c.to(kilos(lot.weight_kg, lang), buyerOf(lot, lang))]} value={money(lot.escrow?.amount_tk ?? 0, lang)}
    unit={paid === "RELEASED" ? c.paidYou : paid === "REFUNDED" ? c.refunded : c.onDelivery} status={lot.status === "DELIVERED" && paid === "RELEASED" ? undefined : <SalePill lot={lot} />} />;
}

function TruckRow({ pool, me, c, lang, selected }: { pool: PoolView; me: string; c: Copy; lang: Lang; selected: boolean }) {
  const kg = pool.lots.filter((lot) => lot.farmer_id === me).reduce((sum, lot) => sum + lot.weight_kg, 0);
  const load = `${cropName(pool.crop, lang)}, ${kilos(kg, lang)}`;
  return pool.dispatch
    ? <Row to={`${HOME}/${pool.pool_id}`} selected={selected} icon={Truck} name={c.truck} lines={[load]} value={money(Math.round(kg * pool.dispatch.contract_price_tk_per_kg), lang)} unit={c.heldFor} />
    : <Row to={`${HOME}/${pool.pool_id}`} selected={selected} icon={Truck} name={c.truck} lines={[load]} value={percent(pool.fill_pct, lang)} unit={c.full} />;
}

function TruckShare({ pool, me, c, lang }: { pool: PoolView; me: string; c: Copy; lang: Lang }) {
  const s = useCopy(SALE);
  const kg = pool.lots.filter((lot) => lot.farmer_id === me).reduce((sum, lot) => sum + lot.weight_kg, 0);
  const load = `${cropName(pool.crop, lang)}, ${kilos(kg, lang)}`;
  const from = `${placeName(pool.union, lang)}, ${placeName(pool.upazila, lang)}`;
  return (
    <Detail back={c.title} backTo={HOME} title={pool.dispatch ? c.poolGone : c.truck} sub={pool.dispatch ? undefined : c.pool(num(pool.loaded_kg, lang), num(pool.capacity_kg, lang))} doodle="truck">
      <Box>
        {pool.dispatch && <Held title={c.held(money(Math.round(kg * pool.dispatch.contract_price_tk_per_kg), lang))}>{c.poolHeld}</Held>}
        <Facts rows={[[c.yourLoad, load], [c.leavesFrom, from], !pool.dispatch && [c.when, c.whenFull], pool.dispatch && [s.to, whoName(pool.dispatch.buyer_name, lang)], pool.dispatch && [c.price, aKilo(pool.dispatch.contract_price_tk_per_kg, lang)]]} />
        <Text small>{pool.dispatch ? s.demo : c.noTakeOff}</Text>
      </Box>
    </Detail>
  );
}

function Offers({ lot, c, lang, can }: { lot: MarketLot; c: Copy; lang: Lang; can: boolean }) {
  const offers = offersOn(lot);
  const low = offers.filter((b) => b.price_tk_per_kg < lot.floor_tk_per_kg).length;
  const how = offers.length === 1 ? (low ? "oneLow" : "one") : low ? "some" : offers.length === 2 ? "both" : "all";
  const to = (b: MarketBid) => `${HOME}/${lot.lot_id}/accept/${b.bid_id}`;
  return (
    <Detail back={c.title} backTo={HOME} title={lotTitle(lot, lang)} sub={c.lot(gradeName(lot.grade, lang), lot.asking_price_tk_per_kg ? aKilo(lot.asking_price_tk_per_kg, lang) : null)} doodle="plants">
      {offers.length === 0 ? <Note title={c.noOffers}>{c.noOffersMore}</Note> : (
        <section className="grid gap-2.5">
          <h3 className="t-h3 m-0">{c.offers(offers.length)}</h3>
          {offers.map((b, i) => (
            <div key={b.bid_id} className={cn("flex items-center justify-between gap-3 rounded-[0.875rem] bg-k-card p-4", i === 0 ? "outline-2 -outline-offset-2 outline-k-brand" : "border border-k-line")}>
              <div className="min-w-0">
                <p className="t-h3 m-0 tabular-nums">{aKilo(b.price_tk_per_kg, lang)}</p>
                <p className="t-body m-0">{whoName(b.buyer_name, lang)}, {townName(b.buyer_district, lang)}</p>
                {b.note && <p className="t-small m-0 text-k-muted">“{seededText(b.note, lang)}”</p>}
                {i === 0 && offers.length > 1 && <div className="mt-1.5"><Pill>{c.bestOffer}</Pill></div>}
              </div>
              {can && (i === 0 ? <Main className="max-lg:w-auto! shrink-0" icon={ArrowRight} onClick={() => navigate(to(b))}>{c.accept}</Main>
                : <Second className="max-lg:w-auto! shrink-0" icon={ArrowRight} to={to(b)}>{c.accept}</Second>)}
            </div>
          ))}
          <Text small>{c.cost(cropWord(lot.crop, lang), aKilo(lot.floor_tk_per_kg, lang))}{c.compare[how]}</Text>
        </section>
      )}
      {can && <Quiet icon={Trash2} danger to={`${HOME}/${lot.lot_id}/off`}>{c.off}</Quiet>}
    </Detail>
  );
}

/** The last look before a sale: the amount, the wallet, and a stop when the price is a loss. */
function Accept({ lot, bid, c, lang, reload }: { lot: MarketLot; bid: MarketBid | undefined; c: Copy; lang: Lang; reload: () => Promise<void> }) {
  const s = useCopy(SALE);
  const kyc = useAppState((st) => st.user?.kyc);
  const [wallet, setWallet] = useState<Wallet>((kyc?.wallet_provider as Wallet | undefined) ?? "bKash");
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  const [loss, setLoss] = useState(false);
  const act = useAct();
  const back = `${HOME}/${lot.lot_id}`;
  if (!bid) return <Offers lot={lot} c={c} lang={lang} can />;
  const who = whoName(bid.buyer_name, lang);
  const total = money(bid.price_tk_per_kg * lot.weight_kg, lang);
  const others = offersOn(lot).length - 1;
  const below = bid.price_tk_per_kg < lot.floor_tk_per_kg;

  if (below && !loss) return (
    <Detail back={s.back} backTo={back} step title={c.lossQ}>
      <Box>
        <Text>{c.loss(money(Math.round((lot.floor_tk_per_kg - bid.price_tk_per_kg) * lot.weight_kg), lang), kilos(lot.weight_kg, lang))}</Text>
        <Facts rows={[[c.thisOffer, aKilo(bid.price_tk_per_kg, lang)], [c.avg, aKilo(lot.floor_tk_per_kg, lang)]]} />
      </Box>
      <Actions>
        <Main icon={ArrowRight} onClick={() => navigate(back)}>{c.waitBetter}</Main>
        <Second icon={ArrowRight} onClick={() => setLoss(true)}>{c.atLoss}</Second>
      </Actions>
    </Detail>
  );

  const number = latinDigits(typed).replace(/[\s-]/g, "");
  const valid = /^01[3-9]\d{8}$/.test(number);
  const sell = () => {
    if (!valid) return setWrong(true);
    void act.run("sell", () => api.acceptBid(lot.lot_id, { bid_id: bid.bid_id, wallet, wallet_number: number, accept_below_floor: below }), async () => {
      await reload();
      replace(`${back}/sold`);
    });
  };
  const name = walletName(wallet, lang);
  return (
    <Detail back={s.back} backTo={back} step title={c.sellTo(who)}>
      <Listen label={c.listen} text={`${c.sellTo(who)} ${c.youGet} ${total}. ${c.yourCrop}: ${lotTitle(lot, lang)}. ${c.price}: ${aKilo(bid.price_tk_per_kg, lang)}. ${c.terms}`} />
      <Box>
        <Amount label={c.youGet} value={total} note={s.demo} />
        <Facts rows={[[c.yourCrop, lotTitle(lot, lang)], [c.price, aKilo(bid.price_tk_per_kg, lang)], others > 0 && [c.otherOffer(others), c.turned]]} />
      </Box>
      <Box>
        {kyc?.wallet_provider ? <Text small>{c.locked(name)}</Text>
          : <SelectField label={c.payout} value={wallet} onChange={(w) => setWallet(w as Wallet)} options={WALLET_PROVIDERS.map((w) => ({ value: w, label: walletName(w, lang) }))} />}
        <TextField label={c.number(name)} hint={c.numberHint} value={typed} onChange={(v) => { setTyped(v); setWrong(false); }} inputMode="tel" autoComplete="tel-national" maxLength={16}
          placeholder={lang === "bn" ? "০১XXXXXXXXX" : "01XXXXXXXXX"} error={wrong && !valid ? c.numberBad : undefined} />
      </Box>
      <Text>{c.terms}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={ArrowRight} busy={act.busy === "sell"} onClick={sell}>{c.sellFor(total)}</Main>
        <NotYet to={back}>{s.notYet}</NotYet>
      </Actions>
    </Detail>
  );
}

function TakeOff({ lot, c, lang, reload }: { lot: MarketLot; c: Copy; lang: Lang; reload: () => Promise<void> }) {
  const s = useCopy(SALE);
  const act = useAct();
  const offers = offersOn(lot);
  const back = `${HOME}/${lot.lot_id}`;
  const title = lot.crop.endsWith("Potato") ? c.offPotato : c.offQ(cropWord(lot.crop, lang));
  return (
    <Detail back={s.back} backTo={back} step title={title}>
      <Listen label={c.listen} text={`${title} ${c.lose(offers.length)}. ${c.noUndo}`} />
      <Box title={c.lose(offers.length)}>
        {offers.length > 0 && <Facts rows={offers.map((b) => [whoName(b.buyer_name, lang), money(b.price_tk_per_kg * lot.weight_kg, lang)])} />}
      </Box>
      <Text>{c.noUndo}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={ArrowRight} onClick={() => navigate(back)}>{c.keep}</Main>
        <Second icon={Trash2} danger busy={act.busy === "off"} onClick={() => void act.run("off", () => api.cancelLot(lot.lot_id), async () => { await reload(); replace(HOME); })}>{c.off}</Second>
      </Actions>
    </Detail>
  );
}

/** A sale after the farmer said yes: held money, the road, the driver, and any report. */
function Sold({ lot, c, lang, can, fresh }: { lot: MarketLot; c: Copy; lang: Lang; can: boolean; fresh: boolean }) {
  const s = useCopy(SALE);
  const bid = soldTo(lot);
  if (!lot.escrow) return null;
  const amount = money(lot.escrow.amount_tk, lang);
  const wallet = `${walletName(lot.escrow.wallet, lang)} ${lang === "bn" ? bnDigits(lot.escrow.wallet_masked) : lot.escrow.wallet_masked}`;
  if (fresh) return (
    <Detail done title={c.soldTo(buyerOf(lot, lang))}>
      <Held title={c.held(amount)}>{c.heldMore}</Held>
      <Text small>{s.demo}</Text>
      <Box title={c.next}>
        <SaleSteps lot={lot} />
        <Text>{c.drivers}</Text>
        <Facts rows={[[s.ref, lot.lot_id], [c.paidOn, wallet]]} />
      </Box>
      <Actions><Main icon={ArrowRight} onClick={() => navigate(HOME)}>{c.backSales}</Main></Actions>
    </Detail>
  );
  const { status } = lot.escrow;
  const open = lot.disputes.some((d) => d.status === "OPEN");
  return (
    <Detail back={c.title} backTo={HOME} title={lotTitle(lot, lang)} sub={bid && c.soldAt(aKilo(bid.price_tk_per_kg, lang))} doodle="truck">
      <Box>
        {status !== "REFUNDED" && <SaleSteps lot={lot} />}
        {status === "RELEASED" ? <Note tone="success" title={c.paid(amount)}>{c.sent(wallet)}</Note>
          : status === "REFUNDED" ? <Note tone="warning" title={c.back}>{c.backMore}</Note>
          : <Held title={c.held(amount)}>{c.heldMore}</Held>}
        <Text small>{s.demo}</Text>
        <HeatNote lot={lot} />
        <RoadFacts lot={lot} extra={status === "HELD" ? [[c.paidOn, wallet]] : []} />
      </Box>
      <Reports lot={lot} more={c.reportMore} />
      {can && status !== "REFUNDED" && <Quiet icon={CircleAlert} to={`${HOME}/${lot.lot_id}/report`}>{open ? c.side : s.report}</Quiet>}
    </Detail>
  );
}

const CROPS: Crop[] = ["Cardinal Potato", "Diamant Potato", "Green Chili", "Brinjal", "Boro Rice"];

function NewLot({ c, lang, reload, home }: { c: Copy; lang: Lang; reload: () => Promise<void>; home: string }) {
  const s = useCopy(SALE);
  // What the farmer just asked about or photographed is filled in; the rest is theirs to say.
  const plan = useAppState((st) => st.lastVoice?.orchestration?.state);
  const graded = useAppState((st) => (st.lastGrade?.source === "uploaded_image" ? st.lastGrade : null));
  const [crop, setCrop] = useState<Crop>(CROPS.find((x) => x === graded?.crop) ?? plan?.crop ?? "Cardinal Potato");
  const same = plan?.crop === crop;
  const [kg, setKg] = useState(same && plan ? num(plan.quantity_kg, lang) : "");
  const [grade, setGrade] = useState<"A" | "B" | "C" | null>(graded?.crop === crop ? graded.grade_letter : null);
  const places = DISTRICTS.includes(home) || !home ? DISTRICTS : [home, ...DISTRICTS];
  const [district, setDistrict] = useState(home || (plan?.district && DISTRICTS.includes(plan.district) ? plan.district : "Rangpur"));
  const [price, setPrice] = useState("");
  const [tried, setTried] = useState(false);
  const act = useAct();
  const weight = numberOf(kg), want = price.trim() ? numberOf(price) : null;
  const badKg = !(weight >= 50 && weight <= 20_000), badPrice = want !== null && !(want >= 1 && want <= 500);
  const go = () => {
    setTried(true);
    if (badKg || badPrice || !grade) return;
    void act.run("list", () => api.listLot({ crop, grade, weight_kg: weight, district, upazila: same && plan?.district === district ? plan.upazila : undefined, asking_price_tk_per_kg: want ?? undefined }), async (lot) => {
      await reload();
      replace(`${HOME}/${lot.lot_id}`);
    });
  };
  return (
    <Detail back={s.back} backTo={HOME} step title={c.what}>
      <Box>
        <SelectField label={c.crop} value={crop} onChange={(x) => setCrop(x as Crop)} options={CROPS.map((x) => ({ value: x, label: cropName(x, lang) }))} />
        <TextField label={c.kg} hint={c.kgHint} value={kg} onChange={setKg} inputMode="decimal" maxLength={9} error={tried && badKg ? c.kgBad : undefined} />
        <div className="grid gap-1">
          <Chips label={c.grade} hint={c.gradeHint} error={tried && !grade ? c.gradeBad : undefined} value={grade} onChange={setGrade} options={(["A", "B", "C"] as const).map((g) => ({ value: g, label: c.grades[g] }))} />
          {crop !== "Boro Rice" && <Quiet icon={Camera} to="/os/farmer/photo">{c.photo}</Quiet>}
        </div>
        <SelectField label={c.district} value={district} onChange={setDistrict} options={places.map((d) => ({ value: d, label: placeName(d, lang) }))} />
        <TextField label={c.want} value={price} onChange={setPrice} inputMode="decimal" maxLength={7} error={tried && badPrice ? c.wantBad : undefined} />
      </Box>
      <ProblemNote problem={act.problem} />
      <Actions><Main icon={ArrowRight} busy={act.busy === "list"} onClick={go}>{c.go}</Main></Actions>
    </Detail>
  );
}
