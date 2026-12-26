import { ArrowRight, Ban, Check, CircleCheck, Clock, Eye, FileCheck2, Landmark, Lock, MapPin, Plus, RotateCw, Settings2, ShoppingBasket, Trash2, Truck, User, UserX, Users, Warehouse, X, Zap, type LucideIcon } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";

import { api, type AuthUser, type Role } from "../api/client";
import { num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { ROLE_NAME } from "../lib/roles";
import { navigate, replace, type AdminSection } from "../lib/router";
import { useAct, useDesk } from "../os/desk";
import { Actions, Box, Detail, Facts, Group, LoadFailed, Loading, Main, Note, Pill, ProblemNote, Quiet, Row, Second, Split, Text, TextField, useMore } from "../os/kit";
import { PracticeCheck, PracticeNotes, PRACTICE_STORE, usePractices, useStore } from "../os/practice";
import { clockOf, dateOf, digits, kilos, money, percent } from "../os/say";
import { Page, Shell } from "../os/Shell";
import { setState, useAppState, type Lang } from "../state/store";
import { Bar, SelectField } from "../story/parts";
import { nodeOf, PIPELINE } from "../story/pipeline";
import { cropName, DISTRICTS, placeName, storeName, unionName, walletName, whoName } from "../story/words";

const COPY = {
  en: {
    title: "Run the demo", admin: "Admin", back: "Back", else: "Everything else", notYet: "Not yet", more: "Show more", refresh: "Look again",
    menu: { approvals: "Waiting for approval", accounts: "Accounts", pools: "Shared trucks", escrows: "Money held for shared trucks", anomalies: "Practice incidents", activity: "What the AI did", feedback: "What users say" },
    people: (n: number) => `${n} ${n === 1 ? "person" : "people"}`, nobody: "Nobody now", forYou: "Waiting for you", active: (n: number) => `${n} active`, filling: (n: number) => `${n} filling`, noneYet: "None yet", held: (n: number, tk: string) => `${n} held, ${tk}`, noneOn: "None running", on: (n: number) => `${n} running`, latest: "The latest steps", useful: "Was the advice useful?",
    noWaiting: "Nobody is waiting", noWaitingMore: "Co-ops, cold stores and banks that sign up show here until you approve them.",
    type: "Account type", organisation: "Organisation", district: "District", id: "Account ID", nid: "National ID", last4: (n: string) => `Last 4 digits ${n}`, phone: "Phone", wallet: "Wallet", signed: "Signed up",
    real: "Make sure the organisation is real before you approve it.", approve: "Approve", down: "Turn down", approved: (who: string) => `${who} can log in now`, downQ: "Turn down this sign-up?", downMore: "It is deleted, and you cannot undo that. They can sign up again.", downGo: "Turn down and delete", gone: "This sign-up is no longer waiting",
    find: "Find an account", findHint: "Name or account ID", noMatch: "No account has this name or ID", all: (n: number) => `Show all ${n}`, add: "Add a demo account", reset: "Bring back the original accounts", allAccounts: "All accounts",
    isActive: "Active", isOff: "Turned off", isWaiting: "Waiting for approval", place: "Place", does: "What this person does", doesMore: "Changing this changes what they can see and do. Nothing changes until you press Save.", save: "Save", saved: "Saved", off: "Turn this account off", turnOn: "Turn this account on", remove: "Delete this account", self: "This is your own account. Another admin has to change it.", see: "See this sign-up",
    delQ: (who: string) => `Delete ${who}’s account?`, delMore: "They will not be able to log in. You cannot undo this. To stop them for a while, turn the account off.", keepOne: "Keep the account", offInstead: "Turn it off instead", delGo: "Delete for good", noAccount: "This account is not here any more",
    name: "Name", nameBad: "Enter a name of 2 to 60 letters.", noDistrict: "Not set", about: "What they do (optional)", aboutHint: "For example: Potato grower, Pirgachha", password: "Password (optional)", passwordHint: "Leave it empty to use the demo password.", passwordBad: "Use at least 8 letters or numbers.", addGo: "Add the account", addTitle: "Add a demo account",
    resetQ: "Bring back the original accounts?", comes: "Comes back", comesWhat: "The 11 demo accounts", deleted: "Deleted", deletedWhat: "Every account people made", resetMore: "People who signed up will have to sign up again. You cannot undo this.", keep: "Keep the accounts", resetGo: "Delete them and start again",
    fill: (kg: string) => `of ${kg}`, road: "On the road", fills: "Filling", lots: (n: number) => `${n} ${n === 1 ? "lot" : "lots"}`, poolReset: "Start all trucks again", poolQ: "Start all shared trucks again?", poolBack: "The 5 example trucks", poolGone: "Every lot people added", undo: "You cannot undo this.", poolKeep: "Keep the trucks", poolGo: "Clear them and start again",
    noHeld: "No money is held yet", noHeldMore: "Money shows here when a farmer fixes a price in advance. Payments for direct sales are on the bank’s page.", simulated: "These payments are simulated. No real money is held.", below: "Below the cost to grow", farmer: (who: string) => `Farmer: ${who}`, heldNow: "held",
    practice: "These change everyone’s demo until you end them, or until their time runs out.", nothing: "Nothing is running", nothingMore: "Start one below to show how the system reacts.", cut: "Start a practice power cut", cutMore: (store: string, n: number) => `${store}, all ${n} chambers. Ends by itself after 6 hours.`, flood: "Start a practice flood", floodMore: "Tahirpur, Sunamganj. Ends by itself after 12 hours.",
    didMore: "Each step the AI took to answer a question, newest first.", noSteps: "No steps yet", noStepsMore: "Steps show here after someone asks a question.",
    said: (yes: string, all: string) => `${yes} of ${all} said yes`, private: "Phone and ID numbers are removed before a comment is saved.", noSaid: "Nobody has answered yet", noSaidMore: "Farmers are asked after each piece of advice.", yes: "It was useful", no: "It was not useful", visitor: "Visitor", newest: "Newest first",
  },
  bn: {
    title: "ডেমো পরিচালনা", admin: "অ্যাডমিন", back: "পেছনে যান", else: "বাকি সব", notYet: "এখন না", more: "আরও দেখান", refresh: "আবার দেখুন",
    menu: { approvals: "অনুমোদনের অপেক্ষায়", accounts: "অ্যাকাউন্ট", pools: "যৌথ ট্রাক", escrows: "যৌথ ট্রাকের জমা টাকা", anomalies: "মহড়া", activity: "এআই যা করেছে", feedback: "ব্যবহারকারীর মতামত" },
    people: (n: number) => `${num(n, "bn")} জন`, nobody: "এখন কেউ নেই", forYou: "আপনার অপেক্ষায়", active: (n: number) => `${num(n, "bn")}টি চালু`, filling: (n: number) => `${num(n, "bn")}টি ভরছে`, noneYet: "এখনো নেই", held: (n: number, tk: string) => `${num(n, "bn")}টি জমা, ${tk}`, noneOn: "কোনোটি চলছে না", on: (n: number) => `${num(n, "bn")}টি চলছে`, latest: "সর্বশেষ ধাপগুলো", useful: "পরামর্শ কাজে লেগেছে কি না",
    noWaiting: "কেউ অপেক্ষায় নেই", noWaitingMore: "সমবায়, হিমাগার বা ব্যাংক অ্যাকাউন্ট খুললে অনুমোদন পর্যন্ত এখানে দেখাবে।",
    type: "অ্যাকাউন্টের ধরন", organisation: "প্রতিষ্ঠান", district: "জেলা", id: "অ্যাকাউন্ট আইডি", nid: "পরিচয়পত্র", last4: (n: string) => `শেষ ৪ অঙ্ক ${n}`, phone: "ফোন", wallet: "ওয়ালেট", signed: "খোলা হয়েছে",
    real: "অনুমোদনের আগে প্রতিষ্ঠানটি আসল কি না জেনে নিন।", approve: "অনুমোদন দিন", down: "নাকচ করুন", approved: (who: string) => `${who} এখন লগইন করতে পারবেন`, downQ: "আবেদনটি নাকচ করবেন?", downMore: "আবেদনটি মুছে যাবে, আর ফেরানো যাবে না। তাঁরা চাইলে আবার অ্যাকাউন্ট খুলতে পারবেন।", downGo: "নাকচ করে মুছুন", gone: "এই আবেদনটি আর অপেক্ষায় নেই",
    find: "অ্যাকাউন্ট খুঁজুন", findHint: "নাম বা অ্যাকাউন্ট আইডি", noMatch: "এই নাম বা আইডির কোনো অ্যাকাউন্ট নেই", all: (n: number) => `${num(n, "bn")}টিই দেখান`, add: "ডেমো অ্যাকাউন্ট যোগ করুন", reset: "শুরুর অ্যাকাউন্টগুলো ফিরিয়ে আনুন", allAccounts: "সব অ্যাকাউন্ট",
    isActive: "চালু", isOff: "বন্ধ", isWaiting: "অনুমোদনের অপেক্ষায়", place: "ঠিকানা", does: "এই ব্যক্তির কাজ", doesMore: "এটি বদলালে তিনি কী দেখবেন ও করতে পারবেন, তা বদলে যাবে। সংরক্ষণ চাপার আগে কিছু বদলাবে না।", save: "সংরক্ষণ করুন", saved: "সংরক্ষণ হয়েছে", off: "অ্যাকাউন্টটি বন্ধ করুন", turnOn: "অ্যাকাউন্টটি চালু করুন", remove: "অ্যাকাউন্টটি মুছুন", self: "এটি আপনার নিজের অ্যাকাউন্ট। এটি বদলাতে অন্য একজন অ্যাডমিন লাগবে।", see: "আবেদনটি দেখুন",
    delQ: (who: string) => `${who}-এর অ্যাকাউন্ট মুছবেন?`, delMore: "তিনি আর লগইন করতে পারবেন না। এটি ফেরানো যাবে না। কিছুদিনের জন্য থামাতে চাইলে অ্যাকাউন্টটি বন্ধ রাখুন।", keepOne: "অ্যাকাউন্টটি থাকুক", offInstead: "মুছবেন না, বন্ধ রাখুন", delGo: "পুরোপুরি মুছুন", noAccount: "এই অ্যাকাউন্টটি আর নেই",
    name: "নাম", nameBad: "২ থেকে ৬০ অক্ষরের একটি নাম দিন।", noDistrict: "ঠিক করা নেই", about: "তিনি কী করেন (না দিলেও চলবে)", aboutHint: "যেমন: আলুচাষি, পীরগাছা", password: "পাসওয়ার্ড (না দিলেও চলবে)", passwordHint: "খালি রাখলে ডেমোর পাসওয়ার্ডই থাকবে।", passwordBad: "অন্তত ৮টি অক্ষর বা সংখ্যা দিন।", addGo: "অ্যাকাউন্টটি যোগ করুন", addTitle: "ডেমো অ্যাকাউন্ট যোগ করুন",
    resetQ: "শুরুর অ্যাকাউন্টগুলো ফিরিয়ে আনবেন?", comes: "ফিরে আসবে", comesWhat: "ডেমোর ১১টি অ্যাকাউন্ট", deleted: "মুছে যাবে", deletedWhat: "লোকজনের খোলা সব অ্যাকাউন্ট", resetMore: "যাঁরা অ্যাকাউন্ট খুলেছেন, তাঁদের আবার খুলতে হবে। এটি আর ফেরানো যাবে না।", keep: "অ্যাকাউন্টগুলো থাকুক", resetGo: "মুছে নতুন করে শুরু করুন",
    fill: (kg: string) => `মোট ${kg}র মধ্যে`, road: "পথে আছে", fills: "ভরছে", lots: (n: number) => `${num(n, "bn")}টি লট`, poolReset: "সব ট্রাক নতুন করে শুরু করুন", poolQ: "সব যৌথ ট্রাক নতুন করে শুরু করবেন?", poolBack: "উদাহরণের ৫টি ট্রাক", poolGone: "লোকজনের যোগ করা সব লট", undo: "এটি আর ফেরানো যাবে না।", poolKeep: "ট্রাকগুলো থাকুক", poolGo: "মুছে নতুন করে শুরু করুন",
    noHeld: "এখনো কোনো টাকা জমা নেই", noHeldMore: "কৃষক আগে থেকে দাম ঠিক করলে টাকা এখানে দেখাবে। সরাসরি বিক্রির লেনদেন ব্যাংকের পাতায় আছে।", simulated: "এই লেনদেনগুলো শুধু দেখানোর জন্য। আসল টাকা জমা নেই।", below: "উৎপাদন খরচের চেয়ে কম", farmer: (who: string) => `কৃষক: ${who}`, heldNow: "জমা আছে",
    practice: "আপনি শেষ না করা পর্যন্ত, বা সময় না ফুরানো পর্যন্ত, এগুলো সবার ডেমো বদলে রাখে।", nothing: "এখন কিছু চলছে না", nothingMore: "সিস্টেম কী করে, তা দেখাতে নিচের একটি চালু করুন।", cut: "বিদ্যুৎ যাওয়ার মহড়া দিন", cutMore: (store: string, n: number) => `${store}, ${num(n, "bn")}টি চেম্বারই। ৬ ঘণ্টা পর নিজে থেকেই শেষ হয়।`, flood: "বন্যার মহড়া দিন", floodMore: "তাহিরপুর, সুনামগঞ্জ। ১২ ঘণ্টা পর নিজে থেকেই শেষ হয়।",
    didMore: "প্রশ্নের উত্তর দিতে এআই যেসব ধাপ পেরিয়েছে, নতুনটি আগে।", noSteps: "এখনো কোনো ধাপ নেই", noStepsMore: "কেউ প্রশ্ন করলে ধাপগুলো এখানে দেখাবে।",
    said: (yes: string, all: string) => `${all} জনের মধ্যে ${yes} জন হ্যাঁ বলেছেন`, private: "মন্তব্য জমা রাখার আগে ফোন ও পরিচয়পত্রের নম্বর মুছে ফেলা হয়।", noSaid: "এখনো কেউ মতামত দেননি", noSaidMore: "প্রতিটি পরামর্শের পর কৃষকের কাছে মতামত চাওয়া হয়।", yes: "কাজে লেগেছে", no: "কাজে লাগেনি", visitor: "অতিথি", newest: "নতুনটি আগে",
  },
};
type Copy = (typeof COPY)["en"];
const HOME = "/admin";
const ROLES: Role[] = ["farmer", "coop", "storage", "buyer", "bank", "driver", "judge", "admin"];
const ICON: Record<Role, LucideIcon> = { farmer: User, coop: Users, storage: Warehouse, buyer: ShoppingBasket, bank: Landmark, driver: Truck, judge: Eye, admin: Settings2 };

const loadDesk = async () => {
  const [users, trucks, escrows] = await Promise.all([api.adminUsers(), api.truckPools(), api.adminEscrows()]);
  return { users, trucks, escrows };
};
type Data = Awaited<ReturnType<typeof loadDesk>>;
interface Part { c: Copy; lang: Lang; data: Data; rest: string[]; reload: () => Promise<void> }

/** The admin's pages: who may come in, every account, the trucks, the practices and what the AI has been doing. */
export function AdminPage({ section, rest }: { section: AdminSection; rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const lang = useAppState((s) => s.lang);
  const { data, failed, reload } = useDesk(loadDesk);
  const practices = usePractices();
  const at = section === "overview" ? "approvals" : section;
  const open = section !== "overview";
  const waiting = data?.users.filter((u) => u.pending_review) ?? [];
  const lines: Record<keyof Copy["menu"], string> = {
    approvals: waiting.length ? c.people(waiting.length) : c.nobody,
    accounts: data ? c.active(data.users.filter((u) => u.active).length) : "",
    pools: data ? c.filling(data.trucks.data.filter((p) => p.status === "OPEN").length) : "",
    escrows: data?.escrows.length ? c.held(data.escrows.length, money(data.escrows.reduce((sum, e) => sum + e.amount_tk, 0), lang)) : c.noneYet,
    anomalies: practices.list?.length ? c.on(practices.list.length) : c.noneOn,
    activity: c.latest, feedback: c.useful,
  };
  const icons: Record<keyof Copy["menu"], LucideIcon> = { approvals: FileCheck2, accounts: Users, pools: Truck, escrows: Lock, anomalies: Zap, activity: Clock, feedback: CircleCheck };
  const row = (id: keyof Copy["menu"]) => (
    <Row key={id} to={`${HOME}/${id}`} selected={at === id} icon={icons[id]} name={c.menu[id]} lines={lines[id] ? [lines[id]] : []} status={id === "approvals" && waiting.length > 0 && <Pill tone="warning">{c.forYou}</Pill>} />
  );
  const ids = Object.keys(c.menu) as (keyof Copy["menu"])[];
  const part = data && { c, lang, data, rest, reload };
  return (
    <Shell>
      <Page title={c.title} open={open}>
        {failed && <LoadFailed />}
        {!part ? !failed && <Loading /> : (
          <Split open={open} list={
            <>
              <div className="max-lg:hidden"><Group>{ids.map(row)}</Group></div>
              {/* A phone starts with the person who is waiting: nothing else here holds anyone up. */}
              <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:hidden">
                {waiting.length > 0 && <section className="grid gap-2.5"><h2 className="t-h3 m-0">{c.menu.approvals}</h2>{waiting.map((u) => <SignUp key={u.user_id} {...part} user={u} />)}</section>}
                <Group title={waiting.length > 0 ? c.else : undefined}>{ids.filter((id) => id !== "approvals" || waiting.length === 0).map(row)}</Group>
              </div>
            </>
          }>
            {at === "approvals" ? <Approvals {...part} waiting={waiting} />
              : at === "accounts" ? <Accounts {...part} />
              : at === "pools" ? <Trucks {...part} />
              : at === "escrows" ? <Held {...part} />
              : at === "anomalies" ? <Practices c={c} lang={lang} rest={rest} practices={practices} />
              : at === "activity" ? <Activity c={c} lang={lang} />
              : <Feedback c={c} lang={lang} />}
          </Split>
        )}
      </Page>
    </Shell>
  );
}

/** One person waiting, with everything the sign-up said about them. Identity numbers only ever show their last digits. */
function SignUp({ c, lang, user, reload }: Part & { user: AuthUser }) {
  const act = useAct();
  return (
    <section className="grid gap-4 max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-5">
      <h3 className="t-h3 m-0 wrap-anywhere">{whoName(user.name, lang)}</h3>
      <Facts rows={[
        [c.type, ROLE_NAME[lang][user.role]], user.title && [c.organisation, user.title], user.district && [c.district, placeName(user.district, lang)], [c.id, user.user_id],
        user.kyc && [c.nid, c.last4(digits(user.kyc.nid_last4, lang))], user.kyc && [c.phone, digits(user.kyc.phone_masked, lang)],
        user.kyc && [c.wallet, `${walletName(user.kyc.wallet_provider, lang)} ${digits(user.kyc.wallet_masked, lang)}`], user.kyc && [c.signed, dateOf(user.kyc.registered_at, lang)],
      ].map((r) => r || false) as ([ReactNode, ReactNode] | false)[]} />
      <Text small>{c.real}</Text>
      <ProblemNote problem={act.problem} />
      <div className="grid gap-3">
        <Main className="w-full" icon={ArrowRight} busy={act.busy === "yes"} onClick={() => void act.run("yes", () => api.adminUpdateUser(user.user_id, { active: true }), async () => {
          await reload();
          replace(`${HOME}/approvals/${user.user_id}/done`);
        })}>{c.approve}</Main>
        <Second icon={X} className="w-full" to={`${HOME}/approvals/${user.user_id}/no`}>{c.down}</Second>
      </div>
    </section>
  );
}

function Approvals({ waiting, ...part }: Part & { waiting: AuthUser[] }) {
  const { c, lang, data, rest, reload } = part;
  const act = useAct();
  const [id, step] = rest;
  const user = waiting.find((u) => u.user_id === id);
  if (step === "no" && user) {
    return (
      <Detail back={c.back} backTo={`${HOME}/approvals`} step title={c.downQ}>
        <Box title={whoName(user.name, lang)}><Facts rows={[[c.type, ROLE_NAME[lang][user.role]], user.district !== "" && [c.district, placeName(user.district, lang)]]} /></Box>
        <Text>{c.downMore}</Text>
        <ProblemNote problem={act.problem} />
        <Actions>
          <Main icon={X} onClick={() => navigate(`${HOME}/approvals`)}>{c.notYet}</Main>
          <Second icon={Trash2} danger busy={act.busy === "no"} onClick={() => void act.run("no", () => api.adminDeleteUser(user.user_id), async () => { await reload(); replace(`${HOME}/approvals`); })}>{c.downGo}</Second>
        </Actions>
      </Detail>
    );
  }
  const approved = step === "done" ? data.users.find((u) => u.user_id === id && !u.pending_review) : undefined;
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.approvals}>
      {approved && <div role="status"><Note tone="success" title={c.approved(whoName(approved.name, lang))} /></div>}
      {step === "no" && !user && <Note title={c.gone} />}
      {waiting.length === 0 ? <Note tone="success" title={c.noWaiting}>{c.noWaitingMore}</Note> : waiting.map((u) => <SignUp key={u.user_id} {...part} user={u} />)}
    </Detail>
  );
}

/** "Potato grower, Pirgachha" ends in a place we know; anything else has only a district. */
function placeOf(user: AuthUser, lang: Lang): string {
  const last = user.title.split(", ").pop() ?? "";
  const town = user.role === "farmer" && placeName(last, "bn") !== last && last !== user.district ? placeName(last, lang) : "";
  return [town, user.district && placeName(user.district, lang)].filter(Boolean).join(", ");
}

function Accounts(part: Part) {
  const { c, lang, data, rest } = part;
  const [find, setFind] = useState("");
  const [id, step] = rest;
  const { shown, hidden, showAll } = useMore(data.users, 6);
  if (id === "new") return <NewAccount {...part} />;
  if (id === "reset") return <ResetAccounts {...part} />;
  if (id) {
    const user = data.users.find((u) => u.user_id === id);
    if (!user) return <Detail back={c.allAccounts} backTo={`${HOME}/accounts`} step title={c.noAccount}>{null}</Detail>;
    return step === "delete" ? <DeleteAccount {...part} user={user} /> : <Account key={user.user_id} {...part} user={user} />;
  }
  const words = find.trim().toLowerCase();
  const list = words ? data.users.filter((u) => [u.name, whoName(u.name, "bn"), u.user_id].some((text) => text.toLowerCase().includes(words))) : shown;
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.accounts}>
      <TextField label={c.find} value={find} onChange={setFind} placeholder={c.findHint} inputMode="search" maxLength={60} />
      {list.length === 0 ? <p role="status" className="t-body m-0 text-k-muted">{c.noMatch}</p> : (
        <Group>
          {list.map((u) => (
            <Row key={u.user_id} to={`${HOME}/accounts/${u.user_id}`} icon={ICON[u.role]} name={whoName(u.name, lang)} lines={[[ROLE_NAME[lang][u.role], u.district && placeName(u.district, lang)].filter(Boolean).join(", ")]}
              status={u.pending_review ? <Pill tone="warning">{c.isWaiting}</Pill> : !u.active && <Pill tone="plain" icon={Ban}>{c.isOff}</Pill>} />
          ))}
        </Group>
      )}
      {!words && hidden && <Quiet onClick={showAll}>{c.all(data.users.length)}</Quiet>}
      <div className="grid gap-3 lg:flex lg:flex-wrap">
        <Second icon={Plus} to={`${HOME}/accounts/new`}>{c.add}</Second>
        <Second icon={RotateCw} to={`${HOME}/accounts/reset`}>{c.reset}</Second>
      </div>
    </Detail>
  );
}

function Account({ c, lang, user, reload }: Part & { user: AuthUser }) {
  const me = useAppState((s) => s.user?.user_id);
  const [role, setRole] = useState<Role>(user.role);
  const [saved, setSaved] = useState(false);
  const act = useAct();
  const own = user.user_id === me;
  const place = placeOf(user, lang);
  return (
    <Detail back={c.allAccounts} backTo={`${HOME}/accounts`} step title={whoName(user.name, lang)}>
      <Box>
        <div>{user.pending_review ? <Pill tone="warning">{c.isWaiting}</Pill> : user.active ? <Pill>{c.isActive}</Pill> : <Pill tone="plain" icon={Ban}>{c.isOff}</Pill>}</div>
        <Facts rows={[[c.id, user.user_id], place !== "" && [c.place, place]]} />
      </Box>
      <ProblemNote problem={act.problem} />
      {own ? <Text small>{c.self}</Text> : user.pending_review ? <div><Second icon={ArrowRight} to={`${HOME}/approvals`}>{c.see}</Second></div> : (
        <>
          <Box>
            <SelectField label={c.does} value={role} onChange={(value) => { setRole(value as Role); setSaved(false); }} options={ROLES.map((r) => ({ value: r, label: ROLE_NAME[lang][r] }))} />
            <Text small>{c.doesMore}</Text>
            {saved && <div role="status"><Pill>{c.saved}</Pill></div>}
            <Main icon={ArrowRight} className="lg:justify-self-start" disabled={role === user.role} busy={act.busy === "role"} onClick={() => void act.run("role", () => api.adminUpdateUser(user.user_id, { role }), async () => { await reload(); setSaved(true); })}>{c.save}</Main>
          </Box>
          <div className="grid justify-items-start gap-4">
            <Second icon={user.active ? Ban : Check} busy={act.busy === "active"} onClick={() => void act.run("active", () => api.adminUpdateUser(user.user_id, { active: !user.active }), reload)}>{user.active ? c.off : c.turnOn}</Second>
            <Quiet icon={Trash2} danger to={`${HOME}/accounts/${user.user_id}/delete`}>{c.remove}</Quiet>
          </div>
        </>
      )}
    </Detail>
  );
}

function DeleteAccount({ c, lang, user, reload }: Part & { user: AuthUser }) {
  const act = useAct();
  const me = useAppState((s) => s.user?.user_id);
  const here = `${HOME}/accounts/${user.user_id}`;
  if (user.user_id === me) return <Detail back={c.back} backTo={here} step title={whoName(user.name, lang)}><Text>{c.self}</Text></Detail>;
  return (
    <Detail back={c.back} backTo={here} step title={c.delQ(whoName(user.name, lang))}>
      <Box><Facts rows={[[c.id, user.user_id], [c.type, ROLE_NAME[lang][user.role]]]} /></Box>
      <Text strong>{c.delMore}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={X} onClick={() => navigate(here)}>{c.keepOne}</Main>
        {user.active && <Second icon={Ban} busy={act.busy === "off"} onClick={() => void act.run("off", () => api.adminUpdateUser(user.user_id, { active: false }), async () => { await reload(); replace(here); })}>{c.offInstead}</Second>}
        <Second icon={Trash2} danger busy={act.busy === "delete"} onClick={() => void act.run("delete", () => api.adminDeleteUser(user.user_id), async () => { replace(`${HOME}/accounts`); await reload(); })}>{c.delGo}</Second>
      </Actions>
    </Detail>
  );
}

function NewAccount({ c, lang, reload }: Part) {
  const [form, setForm] = useState({ name: "", role: "farmer" as Role, district: "Rangpur", title: "", password: "" });
  const [tried, setTried] = useState(false);
  const act = useAct();
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const nameBad = form.name.trim().length < 2, passwordBad = form.password !== "" && form.password.length < 8;
  const add = () => {
    setTried(true);
    if (nameBad || passwordBad) return;
    void act.run("add", () => api.adminCreateUser({ ...form, name: form.name.trim(), title: form.title.trim(), password: form.password || undefined }), async (user) => { await reload(); replace(`${HOME}/accounts/${user.user_id}`); });
  };
  return (
    <Detail back={c.allAccounts} backTo={`${HOME}/accounts`} step title={c.addTitle}>
      <form className="contents" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Box>
          <TextField label={c.name} value={form.name} onChange={(name) => set({ name })} maxLength={60} error={tried && nameBad ? c.nameBad : undefined} />
          <SelectField label={c.does} value={form.role} onChange={(role) => set({ role: role as Role })} options={ROLES.map((r) => ({ value: r, label: ROLE_NAME[lang][r] }))} />
          <SelectField label={c.district} value={form.district} onChange={(district) => set({ district })} options={[...DISTRICTS, "Dhaka"].sort().map((d) => ({ value: d, label: placeName(d, lang) })).concat({ value: "", label: c.noDistrict })} />
          <TextField label={c.about} value={form.title} onChange={(title) => set({ title })} placeholder={c.aboutHint} maxLength={80} />
          <TextField label={c.password} hint={c.passwordHint} type="password" autoComplete="new-password" value={form.password} onChange={(password) => set({ password })} maxLength={128} error={tried && passwordBad ? c.passwordBad : undefined} />
        </Box>
        <ProblemNote problem={act.problem} />
        <Actions><Main icon={Plus} type="submit" busy={act.busy === "add"}>{c.addGo}</Main></Actions>
      </form>
    </Detail>
  );
}

function ResetAccounts({ c, reload }: Part) {
  const act = useAct();
  return (
    <Detail back={c.back} backTo={`${HOME}/accounts`} step title={c.resetQ}>
      <Box><Facts rows={[[c.comes, c.comesWhat], [c.deleted, c.deletedWhat]]} /></Box>
      <Text strong>{c.resetMore}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        <Main icon={X} onClick={() => navigate(`${HOME}/accounts`)}>{c.keep}</Main>
        <Second icon={Trash2} danger busy={act.busy === "reset"} onClick={() => void act.run("reset", api.adminResetUsers, async () => { await reload(); replace(`${HOME}/accounts`); })}>{c.resetGo}</Second>
      </Actions>
    </Detail>
  );
}

function Trucks({ c, lang, data, rest, reload }: Part) {
  const act = useAct();
  const { data: pools, live } = data.trucks;
  if (rest[0] === "reset") {
    return (
      <Detail back={c.back} backTo={`${HOME}/pools`} step title={c.poolQ}>
        <Box><Facts rows={[[c.comes, c.poolBack], [c.deleted, c.poolGone]]} /></Box>
        <Text strong>{c.undo}</Text>
        <ProblemNote problem={act.problem} />
        <Actions>
          <Main icon={X} onClick={() => navigate(`${HOME}/pools`)}>{c.poolKeep}</Main>
          <Second icon={Trash2} danger disabled={!live} busy={act.busy === "reset"} onClick={() => void act.run("reset", api.resetPools, async (fresh) => { setState({ pools: fresh }); await reload(); replace(`${HOME}/pools`); })}>{c.poolGo}</Second>
        </Actions>
      </Detail>
    );
  }
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.pools}>
      <Group>
        {pools.map((p) => (
          <Row key={p.pool_id} to={`/os/coop/${p.pool_id}`} icon={Truck} name={cropName(p.crop, lang)} lines={[`${unionName(p.union, lang)}, ${placeName(p.district, lang)}`, c.lots(p.lots.length)]} value={kilos(p.loaded_kg, lang)} unit={c.fill(kilos(p.capacity_kg, lang))}
            status={p.status === "OPEN" ? <Pill tone="plain" icon={Clock}>{c.fills}</Pill> : <Pill tone="info" icon={Truck}>{c.road}</Pill>} />
        ))}
      </Group>
      <div><Second icon={RotateCw} to={`${HOME}/pools/reset`}>{c.poolReset}</Second></div>
    </Detail>
  );
}

function Held({ c, lang, data }: Part) {
  const name = (id: string) => whoName(data.users.find((u) => u.user_id === id)?.name ?? id, lang);
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.escrows}>
      {data.escrows.length === 0 ? <Note icon={Lock} title={c.noHeld}>{c.noHeldMore}</Note> : (
        <Group>
          {data.escrows.map((e) => (
            <Row key={e.escrow_id} icon={Lock} name={whoName(e.buyer_name, lang)} lines={[c.farmer(name(e.farmer_id)), kilos(e.weight_kg, lang), `${walletName(e.wallet, lang)} ${digits(e.wallet_masked, lang)}`]} value={money(e.amount_tk, lang)} unit={c.heldNow}
              status={e.below_cost_floor && <Pill tone="warning">{c.below}</Pill>} />
          ))}
        </Group>
      )}
      <Text small>{c.simulated}</Text>
    </Detail>
  );
}

function Practices({ c, lang, rest, practices: { list, reload } }: { c: Copy; lang: Lang; rest: string[]; practices: ReturnType<typeof usePractices> }) {
  const store = useStore(PRACTICE_STORE);
  const here = `${HOME}/anomalies`;
  if (rest[0] === "power" || rest[0] === "flood") return <PracticeCheck key={rest[0]} kind={rest[0]} backTo={here} onDone={reload} />;
  const running = (list ?? []).map((a) => a.anomaly_type);
  const cut = !running.includes("cold_chamber_power_cut"), flood = !running.includes("haor_flash_flood");
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.anomalies} sub={c.practice}>
      {!list ? <Loading /> : list.length > 0 ? <PracticeNotes list={list} onEnded={reload} /> : <Note icon={Zap} title={c.nothing}>{c.nothingMore}</Note>}
      {list && (cut || flood) && (
        <Box>
          {cut && <div className="grid gap-3"><Second icon={Zap} className="w-full" to={`${here}/power`}>{c.cut}</Second>{store && <Text small>{c.cutMore(storeName(store.name, lang), store.chambers)}</Text>}</div>}
          {flood && <div className="grid gap-3"><Second icon={MapPin} className="w-full" to={`${here}/flood`}>{c.flood}</Second><Text small>{c.floodMore}</Text></div>}
        </Box>
      )}
    </Detail>
  );
}

function Activity({ c, lang }: { c: Copy; lang: Lang }) {
  const load = useCallback(async () => (await api.traceHistory(150)).slice().reverse(), []);
  const { data, failed, reload } = useDesk(load);
  const { shown, hidden, showAll } = useMore(data ?? [], 12);
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.activity} sub={c.didMore}>
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading /> : data.length === 0 ? <Note icon={Clock} title={c.noSteps}>{c.noStepsMore}</Note> : (
        <>
          <Group>
            {shown.map((e) => {
              const node = PIPELINE.find((n) => n.id === nodeOf(e));
              return <Row key={`${e.session_id}#${e.seq}`} icon={Clock} name={node ? (lang === "bn" ? node.title_bn : node.title) : e.agent_name}
                lines={[clockOf(e.timestamp, lang), <span key="what" lang="en" className="wrap-anywhere">{e.payload_summary}</span>]} />;
            })}
          </Group>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {hidden && <Quiet onClick={showAll}>{c.all(data.length)}</Quiet>}
            <Quiet icon={RotateCw} onClick={() => void reload()}>{c.refresh}</Quiet>
          </div>
        </>
      )}
    </Detail>
  );
}

function Feedback({ c, lang }: { c: Copy; lang: Lang }) {
  const { data, failed } = useDesk(api.adminFeedback);
  const { shown, hidden, showAll } = useMore(data?.items ?? [], 12);
  return (
    <Detail back={c.admin} backTo={HOME} title={c.menu.feedback} sub={c.useful}>
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading /> : data.total === 0 ? <Note title={c.noSaid}>{c.noSaidMore}</Note> : (
        <>
          <Box>
            <p className="t-num m-0 tabular-nums">{percent(data.useful_pct ?? 0, lang)}</p>
            <Bar pct={data.useful_pct ?? 0} color="bg-k-good" />
            <Text>{c.said(num(data.useful, lang), num(data.total, lang))}</Text>
          </Box>
          <Group title={c.newest}>
            {shown.map((f) => (
              <Row key={f.feedback_id} icon={f.useful ? CircleCheck : UserX} name={f.useful ? c.yes : c.no}
                lines={[[f.role ? ROLE_NAME[lang][f.role as Role] ?? f.role : c.visitor, clockOf(f.at, lang)].join(", "), ...(f.comment ? [<span key="said" className="wrap-anywhere text-k-ink">“{f.comment}”</span>] : [])]} />
            ))}
          </Group>
          {hidden && <Quiet onClick={showAll}>{c.all(data.items.length)}</Quiet>}
          <Text small>{c.private}</Text>
        </>
      )}
    </Detail>
  );
}

export default AdminPage;
