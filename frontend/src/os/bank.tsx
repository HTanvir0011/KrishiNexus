import { ArrowRight, Banknote, CircleAlert, CircleCheck, FileCheck2, Lock, Truck } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";

import { api, type Dispute, type LedgerRow, type MarketLot, type Resolution } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { navigate, replace } from "../lib/router";
import { refreshPools, setState, useAppState, type Lang } from "../state/store";
import { Bar } from "../story/parts";
import { cropName, placeName, plainCrop, whoName } from "../story/words";
import { useAct, useDesk, useSeat } from "./desk";
import { Actions, Amount, Box, Choices, Detail, Facts, Group, LoadFailed, Loading, Main, Note, NotYet, Pill, ProblemNote, Quiet, Quote, Row, Second, Split, Tag, Text, TextField } from "./kit";
import { farmOf, noteText, SALE, SalePill, useTruckNow } from "./sale";
import { clockOf, cropWord, kilos, money, percent } from "./say";
import { Page, Shell } from "./Shell";

const COPY = {
  en: {
    problems: "Problems", payments: "Payments", loans: "Loans",
    title: "Problems with a sale", needs: "Needs your decision", waiting: "Waiting for you", waitingBank: "Waiting for the bank", decided: "Decided", none: "No problems now", noneMore: "Reports from farmers, buyers and drivers show here.", all: "All problems",
    state: { HELD: "held", RELEASED: "paid", REFUNDED: "paid back" }, outcome: { RELEASE_TO_FARMER: "Paid to the farmer", REFUND_TO_BUYER: "Paid back to the buyer", KEEP_HOLDING: "Money still held", NO_CHANGE: "Report closed" },
    by: (role: string, who: string) => `Reported by the ${role}, ${who}`, money: { HELD: "Money held", RELEASED: "Paid to the farmer", REFUNDED: "Paid back to the buyer" }, sale: "Sale", farmer: "Farmer", buyer: "Buyer", driver: "Truck driver", noDriver: "No driver yet", truck: "Truck now",
    drive: { AWAITING_DRIVER: "", ASSIGNED: "on the way to load", PICKED_UP: "on the road", DELIVERED: "has delivered" },
    what: "What should happen to the money?", leave: "To wait for more news, leave this report open.",
    pay: "Pay the farmer now", payMore: (who: string, tk: string) => `${who} gets ${tk}. The delivery carries on.`, back: "Pay the buyer back", backMore: (who: string, tk: string) => `${who} gets ${tk}. The sale is cancelled and the driver’s job ends.`,
    keep: "Keep holding it", keepMore: "This closes the report. The farmer is still paid when the driver confirms delivery.", close: "Close the report only", closeMore: "No decision is recorded. The money stays held, and the farmer is still paid on delivery.", closePaid: "No decision is recorded. The money has already been paid.",
    note: "Note for both sides (optional)", notePlace: "Up to 300 letters", check: "Check my decision", pick: "Choose what should happen first.", only: "Only the bank can decide this.",
    q: { RELEASE_TO_FARMER: "Pay the farmer now?", REFUND_TO_BUYER: "Pay the buyer back?", KEEP_HOLDING: "Keep holding the money?", NO_CHANGE: "Close this report?" },
    gets: (who: string) => `${who} gets`, getsBack: (who: string) => `${who} gets back`, stays: "Stays held", cancelled: "Cancelled", goesOn: "Carries on", nothing: (who: string) => `${who} gets nothing`, jobEnds: (who: string) => `${who}’s job ends`, still: (who: string) => `${who} still delivers`, onDelivery: "Paid when the driver confirms delivery", report: "Report", closed: "Closed", yourNote: "Your note",
    final: "This is final. You cannot undo it.", go: { RELEASE_TO_FARMER: (tk: string) => `Pay ${tk}`, REFUND_TO_BUYER: (tk: string) => `Pay back ${tk}`, KEEP_HOLDING: () => "Keep holding it", NO_CHANGE: () => "Close the report" },
    payTitle: "All payments", heldSum: (n: number) => `Held, ${n} payment${n === 1 ? "" : "s"}`, paidSum: (n: number) => `Paid to farmers, ${n} payment${n === 1 ? "" : "s"}`, backSum: "Paid back to buyers", newest: "Newest first", crop: "Crop", both: "Farmer and buyer", amount: "Money", delivery: "Delivery", who: (label: string, name: string) => `${label}: ${name}`,
    road: "On the road", taken: "Driver on the way", off: "Cancelled", shared: "Shared truck", below: "Below the cost to grow", noPay: "No payments yet", noPayMore: "A payment shows here when a farmer accepts an offer.", simulated: "These payments are simulated. No bKash or Nagad account is used.",
    loanTitle: "Can this farmer borrow?", estimate: "Estimate", yes: (tk: string) => `Yes, up to ${tk}`, no: "Not yet", score: (n: string) => `Score ${n}, out of 850`, range: (band: string) => `${band}. Scores run from 300 to 850, and loans start at 650.`, band: { Excellent: "Very good", Good: "Good", Fair: "Fair" } as Record<string, string>, low: "Low",
    value: (kg: string, crop: string) => `Crop value, ${kg} of ${crop}`, interest: "Interest", year: (p: string) => `${p} a year`, term: "For", months: (n: number) => `${n} months`,
    rule: { 60: "From 750 points, the limit is 60% of the crop’s value, rounded down. No loan is above Tk 50,000.", 50: "From 700 to 749 points, the limit is half the crop’s value, rounded down. From 750 it is 60%. No loan is above Tk 50,000.", 40: "From 650 to 699 points, the limit is 40% of the crop’s value, rounded down. From 700 it is half. No loan is above Tk 50,000.", 0: "A checked grade, a place on a shared truck or a cold store receipt raises the score." } as Record<number, string>,
    from: "From the latest question asked in the demo. Another farmer’s score shows after they ask.", made: "See how the score is made up", base: "Everyone starts with", parts: { "Verified quality grade": "Checked quality grade", "Market linkage": "A buyer is lined up", "Collateral evidence": "Something to back the loan", "Climate risk (72 h)": "Weather in the next 3 days", "Agronomic risk": "Risk of crop disease", "Verified identity": "Checked identity" } as Record<string, string>, of: (a: string, b: string) => `${a} of ${b}`,
    noScore: "No score yet", noScoreMore: "A score shows here after a farmer asks a question.", tryOne: "Score an example farmer", tryMore: "Abdul Karim, Bogura, with 400 kg of potatoes.",
    cert: "Check a quality certificate", certNo: "Certificate number", certHint: "Starts with DQC-EDGE", certBad: "Enter the number on the certificate. It starts with DQC-EDGE.", checkIt: "Check it", useLast: "Use the one from this question", real: "This certificate is real and unchanged", unreal: "Do not rely on this certificate", unrealMore: "It was changed after it was signed, or another device signed it.", unknown: "No certificate has this number", unknownMore: "Check the number, and ask the farmer for the certificate.",
  },
  bn: {
    problems: "অভিযোগ", payments: "লেনদেন", loans: "ঋণ",
    title: "বিক্রি নিয়ে অভিযোগ", needs: "আপনার সিদ্ধান্ত দরকার", waiting: "আপনার অপেক্ষায়", waitingBank: "ব্যাংকের অপেক্ষায়", decided: "সিদ্ধান্ত হয়েছে", none: "এখন কোনো অভিযোগ নেই", noneMore: "কৃষক, ক্রেতা ও চালকের অভিযোগ এখানে দেখাবে।", all: "সব অভিযোগ",
    state: { HELD: "জমা আছে", RELEASED: "দেওয়া হয়েছে", REFUNDED: "ফেরত গেছে" }, outcome: { RELEASE_TO_FARMER: "কৃষক টাকা পেয়েছেন", REFUND_TO_BUYER: "ক্রেতা টাকা ফেরত পেয়েছেন", KEEP_HOLDING: "টাকা এখনো জমা", NO_CHANGE: "অভিযোগ বন্ধ" },
    by: (role: string, who: string) => `জানিয়েছে ${role}, ${who}`, money: { HELD: "জমা আছে", RELEASED: "কৃষক পেয়েছেন", REFUNDED: "ক্রেতা ফেরত পেয়েছেন" }, sale: "বিক্রি", farmer: "কৃষক", buyer: "ক্রেতা", driver: "ট্রাকচালক", noDriver: "এখনো চালক ঠিক হয়নি", truck: "ট্রাক এখন কোথায়",
    drive: { AWAITING_DRIVER: "", ASSIGNED: "মাল তুলতে যাচ্ছেন", PICKED_UP: "পথে আছেন", DELIVERED: "পৌঁছে দিয়েছেন" },
    what: "টাকার কী হবে?", leave: "আরও খবরের অপেক্ষা করতে চাইলে অভিযোগটি খোলা রাখুন।",
    pay: "কৃষককে এখনই দিন", payMore: (who: string, tk: string) => `${who} ${tk} পাবেন। ডেলিভারি চলতে থাকবে।`, back: "ক্রেতাকে ফেরত দিন", backMore: (who: string, tk: string) => `${who} ${tk} পাবে। বিক্রি বাতিল হবে, চালকের কাজও শেষ হবে।`,
    keep: "জমা রাখুন", keepMore: "অভিযোগটি বন্ধ হবে। চালক পৌঁছে দেওয়ার কথা জানালে কৃষক তবু টাকা পাবেন।", close: "শুধু অভিযোগ বন্ধ করুন", closeMore: "কোনো সিদ্ধান্ত লেখা হবে না। টাকা জমাই থাকবে, মাল পৌঁছালে কৃষক টাকা পাবেন।", closePaid: "কোনো সিদ্ধান্ত লেখা হবে না। টাকা আগেই দেওয়া হয়ে গেছে।",
    note: "দুই পক্ষের জন্য নোট (না দিলেও চলবে)", notePlace: "সর্বোচ্চ ৩০০ অক্ষর", check: "সিদ্ধান্ত দেখে নিন", pick: "আগে বেছে নিন টাকার কী হবে।", only: "এই সিদ্ধান্ত শুধু ব্যাংক দিতে পারে।",
    q: { RELEASE_TO_FARMER: "কৃষককে এখনই টাকা দেবেন?", REFUND_TO_BUYER: "ক্রেতাকে টাকা ফেরত দেবেন?", KEEP_HOLDING: "টাকা জমা রাখবেন?", NO_CHANGE: "অভিযোগটি বন্ধ করবেন?" },
    gets: (who: string) => `${who} পাবেন`, getsBack: (who: string) => `${who} ফেরত পাবে`, stays: "জমা থাকবে", cancelled: "বাতিল হবে", goesOn: "চলতে থাকবে", nothing: (who: string) => `${who} টাকা পাবেন না`, jobEnds: (who: string) => `${who}ের কাজ শেষ হবে`, still: (who: string) => `${who} পৌঁছে দেবেন`, onDelivery: "মাল পৌঁছালে টাকা পাবেন", report: "অভিযোগ", closed: "বন্ধ হবে", yourNote: "আপনার নোট",
    final: "এটিই চূড়ান্ত। আর ফেরানো যাবে না।", go: { RELEASE_TO_FARMER: (tk: string) => `${tk} দিন`, REFUND_TO_BUYER: (tk: string) => `${tk} ফেরত দিন`, KEEP_HOLDING: () => "জমা রাখুন", NO_CHANGE: () => "অভিযোগ বন্ধ করুন" },
    payTitle: "সব লেনদেন", heldSum: (n: number) => `জমা আছে, ${num(n, "bn")}টি লেনদেন`, paidSum: (n: number) => `কৃষক পেয়েছেন, ${num(n, "bn")}টি লেনদেন`, backSum: "ক্রেতা ফেরত পেয়েছেন", newest: "নতুনটি আগে", crop: "ফসল", both: "কৃষক ও ক্রেতা", amount: "টাকা", delivery: "ডেলিভারি", who: (label: string, name: string) => `${label}: ${name}`,
    road: "পথে আছে", taken: "চালক আসছেন", off: "বাতিল", shared: "যৌথ ট্রাক", below: "উৎপাদন খরচের চেয়ে কম", noPay: "এখনো কোনো লেনদেন নেই", noPayMore: "কোনো কৃষক দর মেনে নিলে লেনদেন এখানে দেখাবে।", simulated: "এই লেনদেনগুলো শুধু দেখানোর জন্য। কোনো বিকাশ বা নগদ অ্যাকাউন্ট ব্যবহার হয় না।",
    loanTitle: "এই কৃষক কি ঋণ পাবেন?", estimate: "আনুমানিক হিসাব", yes: (tk: string) => `হ্যাঁ, ${tk} পর্যন্ত`, no: "এখনো নয়", score: (n: string) => `স্কোর ${n}, সর্বোচ্চ ৮৫০`, range: (band: string) => `${band}। স্কোর ৩০০ থেকে ৮৫০ পর্যন্ত হয়, ঋণ মেলে ৬৫০ থেকে।`, band: { Excellent: "খুব ভালো", Good: "ভালো", Fair: "মাঝারি" } as Record<string, string>, low: "কম",
    value: (kg: string, crop: string) => `ফসলের দাম, ${kg} ${crop}`, interest: "সুদ", year: (p: string) => `বছরে ${p}`, term: "মেয়াদ", months: (n: number) => `${num(n, "bn")} মাস`,
    rule: { 60: "স্কোর ৭৫০ থেকে ফসলের দামের ৬০% পর্যন্ত ঋণ মেলে, খুচরা অংশ বাদ যায়। ৫০,০০০ টাকার বেশি ঋণ হয় না।", 50: "স্কোর ৭০০ থেকে ৭৪৯ হলে ফসলের দামের অর্ধেক পর্যন্ত ঋণ মেলে, খুচরা অংশ বাদ যায়। ৭৫০ থেকে মেলে ৬০%। ৫০,০০০ টাকার বেশি ঋণ হয় না।", 40: "স্কোর ৬৫০ থেকে ৬৯৯ হলে ফসলের দামের ৪০% পর্যন্ত ঋণ মেলে, খুচরা অংশ বাদ যায়। ৭০০ থেকে মেলে অর্ধেক। ৫০,০০০ টাকার বেশি ঋণ হয় না।", 0: "যাচাই করা গ্রেড, যৌথ ট্রাকে জায়গা বা হিমাগারের রসিদ থাকলে স্কোর বাড়ে।" } as Record<number, string>,
    from: "ডেমোর সর্বশেষ প্রশ্ন থেকে। অন্য কৃষক প্রশ্ন করলে তাঁর স্কোর দেখা যাবে।", made: "স্কোর কীভাবে হলো দেখুন", base: "সবার শুরু", parts: { "Verified quality grade": "যাচাই করা গ্রেড", "Market linkage": "ক্রেতা ঠিক আছে", "Collateral evidence": "ঋণের জামানত", "Climate risk (72 h)": "আগামী ৩ দিনের আবহাওয়া", "Agronomic risk": "ফসলে রোগের ঝুঁকি", "Verified identity": "যাচাই করা পরিচয়" } as Record<string, string>, of: (a: string, b: string) => `${b}-এর মধ্যে ${a}`,
    noScore: "এখনো স্কোর নেই", noScoreMore: "কোনো কৃষক প্রশ্ন করলে তাঁর স্কোর এখানে দেখাবে।", tryOne: "উদাহরণের একজনের স্কোর দেখুন", tryMore: "বগুড়ার আব্দুল করিম, ৪০০ কেজি আলু।",
    cert: "মানের সনদ যাচাই করুন", certNo: "সনদের নম্বর", certHint: "DQC-EDGE দিয়ে শুরু", certBad: "সনদে লেখা নম্বরটি দিন। এটি DQC-EDGE দিয়ে শুরু হয়।", checkIt: "যাচাই করুন", useLast: "এই প্রশ্নের সনদটি নিন", real: "সনদটি আসল, কিছু বদলানো হয়নি", unreal: "এই সনদের ওপর ভরসা করবেন না", unrealMore: "স্বাক্ষরের পর এটি বদলানো হয়েছে, অথবা অন্য যন্ত্র স্বাক্ষর করেছে।", unknown: "এই নম্বরে কোনো সনদ নেই", unknownMore: "নম্বরটি মিলিয়ে নিন, কৃষকের কাছে সনদটি চেয়ে নিন।",
  },
};
type Copy = (typeof COPY)["en"];
const HOME = "/os/bank";
const ROLE_BN: Record<string, string> = { farmer: "কৃষক", buyer: "ক্রেতা", driver: "চালক" };

/** The bank's pages: who needs a decision, where every taka is, and whether a farmer may borrow. */
export default function Bank({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const user = useAppState((s) => s.user);
  const seat = useSeat("bank");
  const can = seat.can || user?.role === "admin";   // the server lets an admin decide too
  const page = rest[0] === "payments" || rest[0] === "loans" ? rest[0] : "problems";
  const tabs = [{ to: HOME, label: c.problems }, { to: `${HOME}/payments`, label: c.payments }, { to: `${HOME}/loans`, label: c.loans }];
  const looking = !can && seat.name;
  return (
    <Shell tabs={tabs} current={page === "problems" ? HOME : `${HOME}/${page}`}>
      {page === "problems" ? <Problems rest={rest} c={c} can={can} looking={looking} /> : page === "payments" ? <Payments c={c} looking={looking} /> : <Loans c={c} looking={looking} />}
    </Shell>
  );
}

type Looking = string | false;
interface Books { ledger: LedgerRow[]; disputes: Dispute[]; lots: Map<string, MarketLot> }
const loadBooks = async (): Promise<Books> => {
  const [ledger, disputes, lots] = await Promise.all([api.ledger(), api.disputes(), api.marketLots()]);
  return { ledger, disputes, lots: new Map(lots.map((lot) => [lot.lot_id, lot])) };
};

function Problems({ rest, c, can, looking }: { rest: string[]; c: Copy; can: boolean; looking: Looking }) {
  const s = useCopy(SALE);
  const lang = useAppState((st) => st.lang);
  const { data, failed, reload } = useDesk(loadBooks);
  const [id, step] = rest;
  const list = data?.disputes ?? [];
  const open = list.filter((d) => d.status === "OPEN"), settled = list.filter((d) => d.status !== "OPEN");
  const picked = (id && list.find((d) => d.dispute_id === id)) || (open[0] ?? settled[0]);
  const lot = picked && data?.lots.get(picked.lot_id), paid = picked && data?.ledger.find((r) => r.lot_id === picked.lot_id);
  const row = (d: Dispute) => {
    const r = data?.ledger.find((x) => x.lot_id === d.lot_id);
    return <Row key={d.dispute_id} to={`${HOME}/${d.dispute_id}`} selected={d === picked} icon={CircleAlert} name={s.kind[d.kind][0]}
      lines={[[r && plainCrop(r.crop, lang), r && kilos(r.weight_kg, lang), whoName(d.raised_by_name, lang)].filter(Boolean).join(", ")]}
      value={r && money(r.amount_tk, lang)} unit={r && c.state[r.status]}
      status={d.status === "OPEN" ? <Pill tone="warning">{can ? c.waiting : c.waitingBank}</Pill> : <Pill tone={d.resolution === "RELEASE_TO_FARMER" || d.resolution === "REFUND_TO_BUYER" ? "success" : "plain"} icon={CircleCheck}>{c.outcome[d.resolution ?? "NO_CHANGE"]}</Pill>} />;
  };
  return (
    <Page title={c.title} open={Boolean(id)} looking={looking}>
      {failed && <LoadFailed />}
      {data === null ? !failed && <Loading /> : list.length === 0 ? <Note tone="success" title={c.none}>{c.noneMore}</Note> : (
        <Split open={Boolean(id)} list={
          <>
            {open.length > 0 ? <Group title={c.needs}>{open.map(row)}</Group> : <Note tone="success" title={c.none}>{c.noneMore}</Note>}
            {settled.length > 0 && <Group title={c.decided}>{settled.map(row)}</Group>}
          </>
        }>
          {picked && lot && paid && <Problem key={picked.dispute_id} d={picked} lot={lot} paid={paid} check={step === "check"} c={c} lang={lang} can={can} reload={reload} />}
        </Split>
      )}
    </Page>
  );
}

function Problem({ d, lot, paid, check, c, lang, can, reload }: { d: Dispute; lot: MarketLot; paid: LedgerRow; check: boolean; c: Copy; lang: Lang; can: boolean; reload: () => Promise<void> }) {
  const s = useCopy(SALE);
  const [choice, setChoice] = useState<Resolution | null>(null);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const act = useAct();
  const truck = useTruckNow(lot);
  const here = `${HOME}/${d.dispute_id}`;
  const held = paid.status === "HELD";
  const tk = money(paid.amount_tk, lang), farmer = whoName(paid.farmer, lang), buyer = whoName(paid.buyer, lang);
  const driver = lot.delivery?.driver_name ? whoName(lot.delivery.driver_name, lang) : null;
  const text = noteText(d, lang);

  if (check && choice && can && d.status === "OPEN") {
    const facts: ([ReactNode, ReactNode] | false)[] = choice === "REFUND_TO_BUYER" ? [[c.sale, c.cancelled], [c.farmer, c.nothing(farmer)], driver !== null && [c.driver, c.jobEnds(driver)]]
      : choice === "RELEASE_TO_FARMER" ? [[c.sale, c.goesOn], [c.buyer, buyer], driver !== null && lot.delivery?.status !== "DELIVERED" && [c.driver, c.still(driver)]]
      : [[c.report, c.closed], held && [c.farmer, c.onDelivery]];
    return (
      <Detail back={s.back} backTo={here} step title={c.q[choice]}>
        <Box>
          {held && <Amount label={choice === "REFUND_TO_BUYER" ? c.getsBack(buyer) : choice === "RELEASE_TO_FARMER" ? c.gets(farmer) : c.stays} value={tk} note={s.demo} />}
          <Facts rows={[...facts, note.trim() !== "" && [c.yourNote, note.trim()]]} />
        </Box>
        <Text strong>{c.final}</Text>
        <ProblemNote problem={act.problem} />
        <Actions>
          <Main icon={ArrowRight} busy={act.busy === "decide"} onClick={() => void act.run("decide", () => api.resolveDispute(d.dispute_id, choice, note.trim()), async () => { await reload(); replace(here); })}>{c.go[choice](tk)}</Main>
          <NotYet to={here}>{s.notYet}</NotYet>
        </Actions>
      </Detail>
    );
  }
  const options: { value: Resolution; title: string; detail: string }[] = [
    ...(held ? [
      { value: "RELEASE_TO_FARMER" as const, title: c.pay, detail: c.payMore(farmer, tk) },
      { value: "REFUND_TO_BUYER" as const, title: c.back, detail: c.backMore(buyer, tk) },
      { value: "KEEP_HOLDING" as const, title: c.keep, detail: c.keepMore },
    ] : []),
    { value: "NO_CHANGE", title: c.close, detail: held ? c.closeMore : c.closePaid },
  ];
  return (
    <Detail back={c.all} backTo={HOME} title={s.kind[d.kind][0]} sub={c.by(lang === "bn" ? ROLE_BN[d.raised_by_role] ?? d.raised_by_role : d.raised_by_role, whoName(d.raised_by_name, lang))}>
      {text && <Quote>“{text}”</Quote>}
      <Box>
        <Facts rows={[[c.money[paid.status], tk], [c.sale, `${cropName(lot.crop, lang)}, ${kilos(lot.weight_kg, lang)}`], [c.farmer, `${farmer}, ${farmOf(lot, lang).split(", ")[0]}`], d.raised_by_role !== "buyer" && [c.buyer, buyer],
          lot.delivery && [c.driver, driver ? `${driver}${c.drive[lot.delivery.status] && `, ${c.drive[lot.delivery.status]}`}` : c.noDriver], lot.delivery && lot.status !== "CANCELLED" && [c.truck, truck]]} />
      </Box>
      {d.status === "RESOLVED" && d.resolution ? (
        <Note tone={d.resolution === "NO_CHANGE" || d.resolution === "KEEP_HOLDING" ? "plain" : "success"} icon={CircleCheck} title={s.settled}>
          <p className="m-0">{s.result[d.resolution]}{d.resolution_note ? ` “${d.resolution_note}”` : ""}</p>
          {d.resolved_at && <p className="m-0 text-k-muted">{clockOf(d.resolved_at, lang)}</p>}
        </Note>
      ) : !can ? <Text small>{c.only}</Text> : (
        <>
          <Choices label={c.what} hint={c.leave} value={choice} onChange={(v) => { setChoice(v); setMissing(false); }} options={options} />
          <TextField label={c.note} value={note} onChange={setNote} placeholder={c.notePlace} maxLength={300} />
          {missing && <Note tone="danger" alert title={c.pick} />}
          <Actions><Main icon={ArrowRight} onClick={() => (choice ? navigate(`${here}/check`) : setMissing(true))}>{c.check}</Main></Actions>
        </>
      )}
    </Detail>
  );
}

function Payments({ c, looking }: { c: Copy; looking: Looking }) {
  const lang = useAppState((s) => s.lang);
  const { data, failed } = useDesk(loadBooks);
  const rows = data?.ledger ?? [];
  const of = (status: LedgerRow["status"]) => rows.filter((r) => r.status === status);
  const sum = (status: LedgerRow["status"]) => money(of(status).reduce((t, r) => t + r.amount_tk, 0), lang);
  const stage = (r: LedgerRow) => {
    const lot = r.lot_id ? data?.lots.get(r.lot_id) : undefined;
    const state = !lot ? <Pill tone="plain" icon={Truck}>{c.shared}</Pill> : lot.status === "CANCELLED" ? <Pill tone="plain">{c.off}</Pill>
      : lot.disputes.some((d) => d.status === "OPEN") || lot.delivery?.at_risk || lot.delivery?.status === "AWAITING_DRIVER" || lot.status === "DELIVERED" ? <SalePill lot={lot} />
      : <Pill tone="info" icon={Truck}>{lot.delivery?.status === "ASSIGNED" ? c.taken : c.road}</Pill>;
    return <>{state}{r.below_floor && <Pill tone="warning">{c.below}</Pill>}</>;
  };
  const people = (r: LedgerRow) => [kilos(r.weight_kg, lang), c.who(c.farmer, whoName(FARMER[r.farmer] ?? r.farmer, lang)), c.who(c.buyer, whoName(r.buyer, lang))];
  return (
    <Page title={c.payTitle} looking={looking}>
      {failed && <LoadFailed />}
      {data === null ? !failed && <Loading /> : (
        <>
          <section className="rounded-[1.25rem] bg-k-card p-5 [&_dl>div:first-child]:border-t-0">
            <Facts rows={[[c.heldSum(of("HELD").length), sum("HELD")], [c.paidSum(of("RELEASED").length), sum("RELEASED")], [c.backSum, sum("REFUNDED")]]} />
          </section>
          {rows.length === 0 ? <Note icon={Banknote} title={c.noPay}>{c.noPayMore}</Note> : (
            <>
              <div className="lg:hidden"><Group title={c.newest}>{rows.map((r) => <Row key={r.escrow_id} icon={Banknote} name={plainCrop(r.crop, lang)} lines={people(r)} value={money(r.amount_tk, lang)} unit={c.state[r.status]} status={stage(r)} />)}</Group></div>
              <div className="rounded-[1.25rem] bg-k-card p-5 max-lg:hidden">
                <table className="t-body w-full border-collapse text-left">
                  <thead><tr>{[c.crop, c.both, c.amount, c.delivery].map((h) => <th key={h} scope="col" className="t-small px-1 pb-3 font-normal text-k-muted">{h}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.escrow_id} className="border-t border-k-line">
                        <th scope="row" className="w-[17%] px-1 py-3.5 font-semibold">{plainCrop(r.crop, lang)}</th>
                        <td className="px-1 py-3.5">{people(r).map((line) => <span key={line} className="block">{line}</span>)}</td>
                        <td className="w-[17%] px-1 py-3.5"><span className="block font-semibold tabular-nums">{money(r.amount_tk, lang)}</span><span className="t-small text-k-muted">{c.state[r.status]}</span></td>
                        <td className="w-[26%] px-1 py-3.5"><span className="flex flex-wrap gap-1.5">{stage(r)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <Text small>{c.simulated}</Text>
        </>
      )}
    </Page>
  );
}

/** The demo's farmers by account, and by the number a recorded question carries. */
const FARMER: Record<string, string> = { "FARM-RAN-001": "Rahim Mia", "FARM-RAN-212": "Rahim Mia", "FARM-BOG-104": "Abdul Karim", "FARM-SUN-007": "Jamila Begum" };
/** The credit agent's loan-to-value bands (backend/agents/climate_credit_agent._ltv_for), to explain the limit. */
const shareOf = (score: number) => (score >= 750 ? 60 : score >= 700 ? 50 : score >= 650 ? 40 : 0);

function Loans({ c, looking }: { c: Copy; looking: Looking }) {
  const lang = useAppState((s) => s.lang);
  const plan = useAppState((s) => s.lastVoice?.orchestration?.state);
  const grade = useAppState((s) => s.lastGrade);
  const credit = plan?.climate_credit_report;
  const [open, setOpen] = useState(false);
  const act = useAct();
  const example = useCallback(async () => {
    // A photo graded in this visit, of the crop this question is about, grades the lot.
    const photo = grade?.source === "uploaded_image" && grade.crop === "Cardinal Potato" ? grade : null;
    const { data } = await api.voiceInteract({
      text: "আমার কাছে ৪০০ কেজি কার্ডিনাল আলু আছে, ফড়িয়া ১১ টাকা কেজি বলছে।", district: "Bogura", upazila: "Shibganj", farmer_id: "FARM-BOG-104",
      ...(photo ? { edge_certificate_id: photo.digital_certificate.cert_id } : { grade_sample_preset: "high_grade_harvest" as const }),
    });
    if (data.unsent) throw new Error("not sent");
    setState({ lastVoice: data });
    await refreshPools();
  }, [grade]);
  const cold = plan?.cold_storage_arbitrage_plan;
  // The credit agent's own sum: a cold store receipt is worth the later price less spoilage, anything else the sale's contract.
  const value = plan && cold?.reservation?.receipt_id ? plan.quantity_kg * (1 - (cold.lambda_rot ?? 0.012)) * (cold.expected_future_price_tk_per_kg ?? 0) : plan?.syndicate_bypass_plan?.lot_value_b2b_tk ?? null;
  const certId = plan?.optical_grade_cert?.edge_certificate_id ?? grade?.digital_certificate.cert_id ?? null;
  const card = "grid content-start gap-4 rounded-[1.25rem] bg-k-card p-5 lg:p-6";
  return (
    <Page title={c.loanTitle} looking={looking}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2 lg:gap-8">
        {plan && credit ? (
          <section className={card}>
            <div className="flex items-start justify-between gap-3"><h2 className="t-h3 m-0">{FARMER[plan.farmer_id] ? whoName(FARMER[plan.farmer_id], lang) : plan.farmer_id}, {placeName(plan.district, lang)}</h2><Tag>{c.estimate}</Tag></div>
            <p className="t-h2 m-0">{credit.loan_eligible ? c.yes(money(credit.loan_amount_tk, lang)) : c.no}</p>
            <div className="grid gap-2">
              <p className="t-body m-0 font-semibold tabular-nums">{c.score(num(credit.credit_score, lang))}</p>
              <Bar pct={((credit.credit_score - 300) / 550) * 100} color="bg-k-good" />
              <Text small>{c.range(c.band[credit.score_band] ?? c.low)}</Text>
            </div>
            <Facts rows={[value !== null && [c.value(kilos(plan.quantity_kg, lang), cropWord(plan.crop, lang)), money(Math.round(value), lang)], credit.loan_eligible && [c.interest, c.year(percent(credit.annual_rate_pct, lang))], credit.loan_eligible && [c.term, c.months(credit.tenor_months)]]} />
            <Text small>{c.rule[shareOf(credit.credit_score)]}</Text>
            <Text small>{c.from}</Text>
            <Quiet onClick={() => setOpen((v) => !v)} expanded={open}>{c.made}</Quiet>
            {open && (
              <dl className="m-0 grid gap-3">
                <div className="t-body flex justify-between gap-4"><dt>{c.base}</dt><dd className="m-0 font-semibold tabular-nums">{num(300, lang)}</dd></div>
                {credit.score_components.map((part) => (
                  <div key={part.name} className="grid gap-1.5">
                    <div className="t-body flex justify-between gap-4"><dt>{c.parts[part.name] ?? part.name}</dt><dd className="m-0 shrink-0 font-semibold tabular-nums">{c.of(num(part.points, lang), num(part.max_points, lang))}</dd></div>
                    <Bar pct={(part.points / part.max_points) * 100} color="bg-k-neutral" />
                  </div>
                ))}
              </dl>
            )}
          </section>
        ) : (
          <section className={card}>
            <h2 className="t-h3 m-0">{c.noScore}</h2>
            <Text>{c.noScoreMore}</Text>
            <Text small>{c.tryMore}</Text>
            <ProblemNote problem={act.problem} />
            <Main icon={ArrowRight} className="justify-self-start" busy={act.busy === "example"} onClick={() => void act.run("example", example)}>{c.tryOne}</Main>
          </section>
        )}
        <Certificate className={card} c={c} last={certId} />
      </div>
    </Page>
  );
}

function Certificate({ c, last, className }: { c: Copy; last: string | null; className: string }) {
  const [id, setId] = useState("");
  const [tried, setTried] = useState(false);
  const [good, setGood] = useState<boolean | null>(null);
  const act = useAct();
  const bad = !/^DQC-[A-Z0-9-]{4,60}$/i.test(id.trim());
  const change = (value: string) => { setId(value); setGood(null); setTried(false); act.clear(); };
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); setTried(true); if (!bad) void act.run("cert", () => api.verifyCertificate(id.trim().toUpperCase()), (r) => setGood(r.known && r.payload_hash_valid && r.signature_valid && !r.tampered)); }}>
      <h2 className="t-h3 m-0">{c.cert}</h2>
      <TextField label={c.certNo} value={id} onChange={change} placeholder={c.certHint} maxLength={64} lang="en" error={tried && bad ? c.certBad : undefined} />
      {last && id !== last && <Quiet onClick={() => change(last)}>{c.useLast}</Quiet>}
      <Second icon={FileCheck2} type="submit" busy={act.busy === "cert"} className="w-full">{c.checkIt}</Second>
      <div role="status" className="empty:hidden">
        {good === true && <Note tone="success" title={c.real} />}
        {good === false && <Note tone="danger" icon={Lock} title={c.unreal}>{c.unrealMore}</Note>}
      </div>
      <ProblemNote problem={act.problem} title={c.unknown}>{c.unknownMore}</ProblemNote>
    </form>
  );
}
