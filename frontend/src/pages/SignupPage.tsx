import { ArrowLeft, ArrowRight, Check, CircleCheck, Copy, Hourglass, IdCard, LogOut, Smartphone, WalletMinimal } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type Ref } from "react";

import { api, ApiError, WALLET_PROVIDERS, type AuthUser, type FieldError, type RegisterBody, type SignupRole, type Wallet } from "../api/client";
import { cn, latinDigits, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { homeOf } from "../lib/roles";
import { Link, navigate } from "../lib/router";
import { logout, startSession, useAppState } from "../state/store";
import { Doodle } from "../story/Doodles";
import { LimeButton, OUTLINE, WRAP } from "../story/parts";
import { FieldError as ErrorLine, GrassFooter, Notice, PasswordField, refusalNotice, refusalOf, TEXT_ACTION, TextField, TickBox, WIDE_OUTLINE, type Refusal } from "./account";

// Farmers, buyers and drivers start at once; co-ops, cold stores and banks act for many people, so an admin approves them.
const ROLES = [
  { role: "farmer", sketch: "plants", review: false },
  { role: "buyer", sketch: "market", review: false },
  { role: "driver", sketch: "truck", review: false },
  { role: "coop", sketch: "harvest", review: true },
  { role: "storage", sketch: "store", review: true },
  { role: "bank", sketch: "desk", review: true },
] as const satisfies readonly { role: SignupRole; sketch: string; review: boolean }[];
const MOBILE = /^01[3-9]\d{8}$/;
const LAST = 3;

type FieldKey = "role" | "name" | "district" | "upazila" | "organization" | "phone" | "nid" | "wallet_number" | "password" | "confirm" | "consent";
/** The step each answer is on. The order is also the order errors are visited in. */
const STEP_OF: Record<FieldKey, number> = { role: 0, name: 1, district: 1, upazila: 1, organization: 1, phone: 2, nid: 2, wallet_number: 2, password: 3, confirm: 3, consent: 3 };
const FIELDS = Object.keys(STEP_OF) as FieldKey[];

const COPY = {
  en: {
    title: "Create an account", step: (n: string, of: string) => `Step ${n} of ${of}`, back: "Back", next: "Continue",
    heads: [
      ["Who are you?", "Choose one. It decides what you see after you log in."],
      ["About you", ""],
      ["Phone, ID and wallet", "These keep one account per person and send payouts to the right wallet."],
      ["Check and finish", "Check the numbers. You cannot change the wallet after you create the account."],
    ],
    readyLine: "Have your phone, ID card and wallet number ready.",
    ready: "Have these ready", readyList: ["Your mobile number", "Your national ID card", "Your bKash, Nagad, Rocket or Upay number"],
    instant: "You can start at once", review: "An admin approves these first",
    role: { farmer: "Farmer", buyer: "Buyer or trader", driver: "Truck driver", coop: "Co-op", storage: "Cold store", bank: "Bank" } satisfies Record<SignupRole, string>,
    roleHint: {
      farmer: "Ask, grade your crop, sell directly and get paid on delivery.",
      buyer: "Bid on graded lots. Your payment is held until delivery.",
      driver: "Take delivery jobs. The farmer is paid when you deliver.",
      coop: "Pool members’ harvests into full trucks.",
      storage: "Run your store’s chambers, quota and bookings.",
      bank: "Hold payments, settle disputes and give credit.",
    } satisfies Record<SignupRole, string>,
    have: "Already have an account?", login: "Log in",
    name: "Full name", district: "District", upazila: "Upazila (optional)", organization: "Organisation", orgHint: "The co-op, cold store or bank you act for.",
    phone: "Mobile number", phoneHint: "11 digits, starting 01. Bangla digits are fine.",
    nid: "National ID (NID) number", nidHint: "10, 13 or 17 digits. After sign-up only the last 4 are shown.",
    payout: "Where should payouts go?", wallet: { bKash: "bKash", Nagad: "Nagad", Rocket: "Rocket", Upay: "Upay" } satisfies Record<Wallet, string>,
    same: "Same as my mobile number", goesTo: (wallet: string, number: string) => `Payouts go to ${wallet} ${number}.`,
    walletNo: "Wallet number", walletHint: "Payouts go to this wallet.",
    demo: "This is a demonstration. No real money moves, and accounts are erased when the site restarts.",
    rows: { you: "You", organization: "Organisation", place: "Place", phone: "Mobile", nid: "National ID", wallet: "Wallet" }, change: "Change",
    who: (name: string, role: string) => `${name}, ${role.toLowerCase()}`,
    choose: "Choose a password", password: "Password", passwordHint: "At least 8 characters. Not 12345678, and not your phone, ID or wallet number.", confirm: "Type the password again",
    consent: "I agree that KrishiNexus keeps my national ID, phone and wallet numbers only as a one-way code and in a partly hidden form, such as bKash 017••••5678 and NID …1234. They stop duplicate accounts and send payouts to my wallet. Nobody sees the full numbers again, not even an admin.",
    submit: "Create account", sending: "Creating your account",
    err: {
      role: "Choose who you are.",
      name: "Write your name (2 to 60 letters).",
      district: "Write your district (2 to 40 letters).",
      upazila: "Keep the upazila under 40 letters.",
      organization: "Write the organisation’s name.",
      phone: "Write an 11-digit mobile number starting 013 to 019.",
      nid: "A national ID has 10, 13 or 17 digits.",
      wallet_number: "Write the wallet’s 11-digit number, starting 013 to 019.",
      password: "Use 8 to 128 characters.",
      confirm: "The two passwords do not match.",
      consent: "Tick the box to agree. The account cannot be made without it.",
    } satisfies Record<FieldKey, string>,
    weak: "This password is too easy to guess. Choose another.",
    fix: (n: number) => n === 1 ? "One answer needs a look" : `${n === 2 ? "Two" : n === 3 ? "Three" : n} answers need a look`,
    fixText: (n: number) => n === 1 ? "It is marked below." : "They are marked below.",
    down: "We could not reach the server", downText: "Your answers are still here. Check your connection and try again.",
    created: "Your account is ready", id: "Your account ID",
    keep: "Write it down or take a screenshot. You need it and your password every time you log in.",
    copy: "Copy the ID", copied: "Copied", copyFailed: "Could not copy. Please write it down.",
    nidEnds: (last: string) => `Your national ID ends in ${last}.`,
    erased: "This is a demonstration. Accounts are erased when the site restarts. If this ID stops working, create the account again.",
    workspace: "Go to my workspace",
    pending: "Waiting for approval",
    pendingText: { coop: "An admin checks co-op accounts before first use.", storage: "An admin checks cold store accounts before first use.", bank: "An admin checks bank accounts before first use." } as Partial<Record<string, string>>,
    pendingNext: "You can log in as soon as yours is approved.", home: "Back to the overview",
    signedIn: (name: string) => `You are logged in as ${name}`, signedInText: "Log out first to create another account.", logout: "Log out",
  },
  bn: {
    title: "অ্যাকাউন্ট খুলুন", step: (n: string, of: string) => `ধাপ ${n}/${of}`, back: "পেছনে যান", next: "এগিয়ে যান",
    heads: [
      ["আপনি কে?", "একটি বেছে নিন। লগইনের পর কী দেখবেন, তা এর ওপর নির্ভর করে।"],
      ["আপনার পরিচয়", ""],
      ["মোবাইল, এনআইডি ও ওয়ালেট", "এতে একজনের একটিই অ্যাকাউন্ট হয়, আর টাকা ঠিক ওয়ালেটে আসে।"],
      ["দেখে নিয়ে শেষ করুন", "নম্বরগুলো দেখে নিন। অ্যাকাউন্ট খোলার পর ওয়ালেট বদলানো যায় না।"],
    ],
    readyLine: "মোবাইল, জাতীয় পরিচয়পত্র আর ওয়ালেট নম্বর হাতের কাছে রাখুন।",
    ready: "এগুলো হাতের কাছে রাখুন", readyList: ["আপনার মোবাইল নম্বর", "আপনার জাতীয় পরিচয়পত্র", "আপনার বিকাশ, নগদ, রকেট বা উপায় নম্বর"],
    instant: "সঙ্গে সঙ্গে শুরু করতে পারবেন", review: "এগুলোতে আগে অ্যাডমিনের অনুমোদন লাগে",
    role: { farmer: "কৃষক", buyer: "ক্রেতা বা ব্যবসায়ী", driver: "ট্রাকচালক", coop: "সমবায়", storage: "হিমাগার", bank: "ব্যাংক" } satisfies Record<SignupRole, string>,
    roleHint: {
      farmer: "প্রশ্ন করুন, ফসলের মান যাচাই করুন, সরাসরি বেচুন, ডেলিভারির পর টাকা পান।",
      buyer: "মান যাচাই করা ফসলের দর দিন। ডেলিভারি পর্যন্ত টাকা জমা থাকে।",
      driver: "ডেলিভারির কাজ নিন। আপনি পৌঁছে দিলে কৃষক টাকা পান।",
      coop: "সদস্যদের ফসল একসঙ্গে করে পুরো ট্রাক ভরে পাঠান।",
      storage: "হিমাগারের চেম্বার, কোটা ও বুকিং সামলান।",
      bank: "ক্রেতার টাকা জমা রাখুন, অভিযোগ মেটান, ঋণ দিন।",
    } satisfies Record<SignupRole, string>,
    have: "আগেই অ্যাকাউন্ট আছে?", login: "লগইন",
    name: "পুরো নাম", district: "জেলা", upazila: "উপজেলা (না দিলেও চলবে)", organization: "প্রতিষ্ঠান", orgHint: "যে সমবায়, হিমাগার বা ব্যাংকের হয়ে কাজ করেন।",
    phone: "মোবাইল নম্বর", phoneHint: "০১ দিয়ে শুরু, ১১ অঙ্ক। বাংলা অঙ্কেও লেখা যায়।",
    nid: "জাতীয় পরিচয়পত্র (এনআইডি) নম্বর", nidHint: "১০, ১৩ বা ১৭ অঙ্ক। অ্যাকাউন্ট খোলার পর শুধু শেষ ৪ অঙ্ক দেখা যায়।",
    payout: "টাকা কোথায় পাবেন?", wallet: { bKash: "বিকাশ", Nagad: "নগদ", Rocket: "রকেট", Upay: "উপায়" } satisfies Record<Wallet, string>,
    same: "ওয়ালেট নম্বর আর মোবাইল নম্বর একই", goesTo: (wallet: string, number: string) => `টাকা পাবেন ${wallet} ${number} নম্বরে।`,
    walletNo: "ওয়ালেট নম্বর", walletHint: "আপনার টাকা এই ওয়ালেটে আসবে।",
    demo: "এটি ডেমো। আসল টাকার লেনদেন হয় না। সাইট আবার চালু হলে অ্যাকাউন্ট মুছে যায়।",
    rows: { you: "আপনি", organization: "প্রতিষ্ঠান", place: "ঠিকানা", phone: "মোবাইল", nid: "পরিচয়পত্র", wallet: "ওয়ালেট" }, change: "বদলান",
    who: (name: string, role: string) => `${name}, ${role}`,
    choose: "একটি পাসওয়ার্ড ঠিক করুন", password: "পাসওয়ার্ড", passwordHint: "অন্তত ৮ অক্ষর। 12345678 দেবেন না। মোবাইল, পরিচয়পত্র বা ওয়ালেট নম্বরও দেবেন না।", confirm: "পাসওয়ার্ডটি আবার লিখুন",
    consent: "আমি রাজি। কৃষিনেক্সাস আমার জাতীয় পরিচয়পত্র, মোবাইল ও ওয়ালেটের পুরো নম্বর জমা রাখবে না। রাখবে শুধু একটি গোপন কোড, যা থেকে নম্বর বের করা যায় না, আর নম্বরের কয়েকটি অঙ্ক (যেমন বিকাশ 017••••5678, এনআইডি …1234)। এতে একজন দুটি অ্যাকাউন্ট খুলতে পারে না, আর আমার টাকা আমার ওয়ালেটে আসে। পুরো নম্বর পরে কাউকে দেখানো হয় না, অ্যাডমিনকেও না।",
    submit: "অ্যাকাউন্ট খুলুন", sending: "অ্যাকাউন্ট খোলা হচ্ছে",
    err: {
      role: "আপনি কে, বেছে নিন।",
      name: "আপনার নাম লিখুন (২ থেকে ৬০ অক্ষর)।",
      district: "জেলার নাম লিখুন (২ থেকে ৪০ অক্ষর)।",
      upazila: "উপজেলা ৪০ অক্ষরের মধ্যে লিখুন।",
      organization: "প্রতিষ্ঠানের নাম লিখুন।",
      phone: "০১৩ থেকে ০১৯ দিয়ে শুরু ১১ অঙ্কের মোবাইল নম্বর লিখুন।",
      nid: "জাতীয় পরিচয়পত্রে ১০, ১৩ বা ১৭ অঙ্ক থাকে।",
      wallet_number: "ওয়ালেটের ১১ অঙ্কের নম্বর লিখুন, ০১৩ থেকে ০১৯ দিয়ে শুরু।",
      password: "৮ থেকে ১২৮ অক্ষর দিন।",
      confirm: "দুটি পাসওয়ার্ড মেলেনি।",
      consent: "রাজি থাকলে টিক দিন। না দিলে অ্যাকাউন্ট খোলা যাবে না।",
    } satisfies Record<FieldKey, string>,
    weak: "এই পাসওয়ার্ড সহজেই আন্দাজ করা যায়। অন্য একটি দিন।",
    fix: (n: number) => `${n === 1 ? "একটি" : n === 2 ? "দুটি" : `${num(n, "bn")}টি`} উত্তর ঠিক করতে হবে`,
    fixText: (_n: number) => "নিচে চিহ্নিত করা আছে।",
    down: "সার্ভারে পৌঁছানো গেল না", downText: "আপনার লেখা সব আছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।",
    created: "অ্যাকাউন্ট খোলা হয়েছে", id: "আপনার অ্যাকাউন্ট আইডি",
    keep: "লিখে রাখুন বা স্ক্রিনশট নিন। প্রতিবার লগইনে এই আইডি আর পাসওয়ার্ড লাগবে।",
    copy: "আইডি কপি করুন", copied: "কপি হয়েছে", copyFailed: "কপি হয়নি। আইডিটি লিখে রাখুন।",
    nidEnds: (last: string) => `পরিচয়পত্রের শেষ ৪ অঙ্ক: ${last}`,
    erased: "এটি ডেমো। সাইট আবার চালু হলে অ্যাকাউন্ট মুছে যায়। তখন আবার অ্যাকাউন্ট খুলুন।",
    workspace: "আমার কাজের পাতায় যান",
    pending: "অনুমোদনের অপেক্ষায়",
    pendingText: { coop: "প্রথম ব্যবহারের আগে একজন অ্যাডমিন সমবায়ের অ্যাকাউন্ট যাচাই করেন।", storage: "প্রথম ব্যবহারের আগে একজন অ্যাডমিন হিমাগারের অ্যাকাউন্ট যাচাই করেন।", bank: "প্রথম ব্যবহারের আগে একজন অ্যাডমিন ব্যাংকের অ্যাকাউন্ট যাচাই করেন।" } as Partial<Record<string, string>>,
    pendingNext: "অনুমোদন হলেই লগইন করতে পারবেন।", home: "প্রথম পাতায় ফিরুন",
    signedIn: (name: string) => `আপনি ${name} হিসেবে লগইন করে আছেন`, signedInText: "আরেকটি অ্যাকাউন্ট খুলতে আগে লগআউট করুন।", logout: "লগআউট",
  },
};

/** Digits only: Bangla digits become 0-9, spaces and dashes go, and a +88 country code before 01 is dropped. */
const digits = (value: string) => latinDigits(value).replace(/[\s-]/g, "").replace(/^\+?88(?=01)/, "");
const within = (value: string, min: number, max: number) => value.trim().length >= min && value.trim().length <= max;

const EMPTY = { name: "", district: "", upazila: "", organization: "", phone: "", nid: "", wallet_number: "", password: "", confirm: "" };
type TextKey = keyof typeof EMPTY;

/** Self sign-up (POST /auth/register) in four short steps. The national ID, phone and wallet number live only in this
 *  form's memory. Each step is a browser history entry, so a phone's Back button goes back one step and keeps the answers. */
export function SignupPage() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const user = useAppState((s) => s.user);
  const [step, setStep] = useState(0);
  const [reviewed, setReviewed] = useState(false);
  const [role, setRole] = useState<SignupRole | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [provider, setProvider] = useState<Wallet>("bKash");
  const [sameNumber, setSameNumber] = useState(true);
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState<number | null>(null);
  const [serverErrors, setServerErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [refused, setRefused] = useState<{ why: Refusal; waitS?: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ account: AuthUser; pending: boolean } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const focusNext = useRef<FieldKey | null>(null);

  const show = (to: number) => {
    moved.current = true;
    setTried(null);
    setRefused(null);
    setStep(to);
    if (to === LAST) setReviewed(true);
  };
  const go = (to: number) => {
    history.pushState({ signupStep: to }, "");
    show(to);
  };
  useEffect(() => {
    const onPop = (event: PopStateEvent) => show(Number((event.state as { signupStep?: number } | null)?.signupStep ?? 0));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // A new step starts at its top with its heading read out, or at the answer that needs fixing.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    const field = focusNext.current;
    focusNext.current = null;
    if (field) document.getElementById(`signup-${field}`)?.focus();
    else heading.current?.focus({ preventScroll: true });
  }, [step, done]);

  const needsOrg = role === "coop" || role === "storage" || role === "bank";
  const walletNumber = digits(sameNumber ? form.phone : form.wallet_number);
  const set = (field: TextKey, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setServerErrors((e) => ({ ...e, [field]: undefined }));
  };

  const local: Partial<Record<FieldKey, string>> = {};
  if (!role) local.role = c.err.role;
  if (!within(form.name, 2, 60)) local.name = c.err.name;
  if (!within(form.district, 2, 40)) local.district = c.err.district;
  if (!within(form.upazila, 0, 40)) local.upazila = c.err.upazila;
  if (needsOrg && !within(form.organization, 2, 80)) local.organization = c.err.organization;
  if (!MOBILE.test(digits(form.phone))) local.phone = c.err.phone;
  if (!/^(\d{10}|\d{13}|\d{17})$/.test(digits(form.nid))) local.nid = c.err.nid;
  if (!sameNumber && !MOBILE.test(walletNumber)) local.wallet_number = c.err.wallet_number;
  if (form.password.length < 8 || form.password.length > 128) local.password = c.err.password;
  if (!form.confirm || form.confirm !== form.password) local.confirm = c.err.confirm;
  if (!consent) local.consent = c.err.consent;
  const errorOf = (field: FieldKey) => serverErrors[field] ?? (tried === STEP_OF[field] ? local[field] : undefined);
  const shown = FIELDS.filter((f) => STEP_OF[f] === step && errorOf(f));

  const create = async (as: SignupRole) => {
    const body: RegisterBody = {
      name: form.name.trim(), role: as, district: form.district.trim(), upazila: form.upazila.trim() || undefined,
      organization: needsOrg ? form.organization.trim() : undefined,
      phone: digits(form.phone), nid: digits(form.nid), wallet_provider: provider, wallet_number: walletNumber,
      password: form.password, consent: true,
    };
    setBusy(true);
    setRefused(null);
    try {
      const result = await api.register(body);
      setForm(EMPTY);   // the numbers leave this page's memory as soon as the node has them
      moved.current = true;
      setDone({ account: result.user, pending: !result.session });
      if (result.session) startSession(result.session);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 422 && Array.isArray(failure.detail)) {
        // Our own words for each field the node rejected; its message (and the value it echoes) is never shown.
        const named = new Set((failure.detail as FieldError[]).map((e) => String(e.loc.at(-1))));
        if (sameNumber && named.has("wallet_number")) named.add("phone");
        const known = FIELDS.filter((f) => named.has(f) && !(sameNumber && f === "wallet_number"));
        if (known.length) {
          setServerErrors(Object.fromEntries(known.map((f) => [f, f === "password" ? c.weak : c.err[f]])));
          if (STEP_OF[known[0]] === step) document.getElementById(`signup-${known[0]}`)?.focus();
          else {
            focusNext.current = known[0];
            go(STEP_OF[known[0]]);
          }
          return;
        }
      }
      const why = refusalOf(failure, true);
      setRefused({ why: why === "wrong" ? "down" : why, waitS: failure instanceof ApiError ? failure.retryAfterS : undefined });
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const wrong = FIELDS.filter((f) => local[f]);
    const here = wrong.find((f) => STEP_OF[f] === step);
    if (here || !role) {
      setTried(step);
      document.getElementById(`signup-${here ?? "role"}`)?.focus();
      return;
    }
    const earlier = wrong.find((f) => STEP_OF[f] < LAST);
    if (step < LAST) return go(reviewed ? (earlier ? STEP_OF[earlier] : LAST) : step + 1);
    if (earlier) return go(STEP_OF[earlier]);
    void create(role);
  };

  if (done) return <Finished account={done.account} pending={done.pending} heading={heading} />;
  if (user) {
    return (
      <Shell>
        <h1 className="t-h2 m-0">{c.title}</h1>
        <Notice tone="info" icon="check" title={c.signedIn(user.name)} text={c.signedInText} className="mt-6" />
        <LimeButton icon={ArrowRight} className="mt-6 w-full" onClick={() => navigate(homeOf(user.role))}>{c.workspace}</LimeButton>
        <button type="button" onClick={logout} className={cn(WIDE_OUTLINE, "mt-3")}>{c.logout} <LogOut className="size-5" aria-hidden /></button>
      </Shell>
    );
  }

  const text = (field: TextKey, label: string, input: InputHTMLAttributes<HTMLInputElement>, hint?: string, number = false) => (
    <TextField id={`signup-${field}`} label={label} hint={hint} error={errorOf(field)} value={form[field]}
      onChange={(e) => set(field, number ? latinDigits(e.target.value) : e.target.value)} {...input} />
  );
  const [head, lede] = c.heads[step];
  const refusal = refused && (refused.why === "down" ? { tone: "warning", icon: "offline", title: c.down, text: c.downText } as const : refusalNotice(refused.why, refused.waitS, lang));
  const rows: [string, string, number][] = role ? [
    [c.rows.you, c.who(form.name.trim(), c.role[role]), 0],
    ...(needsOrg ? [[c.rows.organization, form.organization.trim(), 1] as [string, string, number]] : []),
    [c.rows.place, [form.upazila.trim(), form.district.trim()].filter(Boolean).join(", "), 1],
    [c.rows.phone, digits(form.phone), 2],
    [c.rows.nid, digits(form.nid), 2],
    [c.rows.wallet, `${c.wallet[provider]} ${walletNumber}`, 2],
  ] : [];

  return (
    <Shell aside={step < LAST && (
      <>
        <h2 className="t-h3 m-0 mt-8">{c.ready}</h2>
        <ul className="t-body m-0 mt-3 grid list-none gap-3 p-0">
          {[Smartphone, IdCard, WalletMinimal].map((Icon, i) => (
            <li key={c.readyList[i]} className="flex items-start gap-3"><Icon className="mt-0.5 size-5.5 shrink-0" aria-hidden /> {c.readyList[i]}</li>
          ))}
        </ul>
      </>
    )}>
      {step > 0 && <button type="button" onClick={() => go(step - 1)} className={cn(TEXT_ACTION, "mb-1 -ml-1 px-1")}><ArrowLeft className="size-5" aria-hidden /> {c.back}</button>}
      <p className="t-body m-0 text-k-muted">{c.title}</p>
      <p className="t-small m-0 mt-2 font-semibold tabular-nums">{c.step(num(step + 1, lang), num(LAST + 1, lang))}</p>
      <div aria-hidden className="mt-2 grid grid-cols-4 gap-2">
        {c.heads.map(([name], i) => <span key={name} className={cn("h-2 rounded-full border", i <= step ? "border-k-brand bg-k-brand" : "border-k-control")} />)}
      </div>
      <h1 ref={heading} tabIndex={-1} className="t-h2 m-0 mt-6 text-balance outline-hidden">{head}</h1>
      {lede && <p className="t-body m-0 mt-2 text-pretty text-k-muted">{lede}</p>}
      {step === 0 && <p className="t-body m-0 mt-2 text-k-muted lg:hidden">{c.readyLine}</p>}
      {shown.length > 0 && step > 0 && <Notice tone="danger" icon="alert" title={c.fix(shown.length)} text={c.fixText(shown.length)} className="mt-6" />}

      <form method="post" noValidate onSubmit={submit} className="mt-6 grid gap-6">
        {step === 0 && (
          <div role="radiogroup" aria-label={head} aria-describedby={errorOf("role") ? "signup-role-error" : undefined} className="grid gap-6">
            {errorOf("role") && <ErrorLine id="signup-role-error">{errorOf("role")}</ErrorLine>}
            {[false, true].map((review) => (
              <div key={String(review)}>
                <p className="t-small m-0 font-semibold">{review ? c.review : c.instant}</p>
                <div className="mt-3 grid gap-2.5">
                  {ROLES.filter((r) => r.review === review).map(({ role: r, sketch }) => (
                    <label key={r} className={cn("grid min-h-20 cursor-pointer grid-cols-[1.5rem_minmax(0,1fr)_5.5rem] items-center gap-4 rounded-[0.875rem] border px-4 py-3 transition-colors",
                      "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-k-ink",
                      role === r ? "border-k-brand bg-k-success-bg ring-1 ring-k-brand" : errorOf("role") ? "border-k-bad bg-k-card" : "border-k-control bg-k-card hover:bg-k-soft")}>
                      <input type="radio" name="role" value={r} checked={role === r} id={r === "farmer" ? "signup-role" : undefined} className="peer sr-only"
                        onChange={() => { setRole(r); setServerErrors((e) => ({ ...e, role: undefined })); }} />
                      <span aria-hidden className={cn("grid size-6 place-items-center rounded-full border-2", role === r ? "border-k-brand" : "border-k-control")}>
                        {role === r && <span className="size-3 rounded-full bg-k-brand" />}
                      </span>
                      <span>
                        <span className="t-body block font-semibold">{c.role[r]}</span>
                        <span className="t-small block text-pretty text-k-muted">{c.roleHint[r]}</span>
                      </span>
                      <span className="grid h-14 place-items-center overflow-hidden"><Doodle name={sketch} className={cn("text-k-ink/75", sketch === "market" || sketch === "harvest" ? "w-[220%]" : sketch === "store" ? "w-3/4" : "w-full")} /></span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 1 && (
          <>
            {text("name", c.name, { required: true, autoComplete: "name", maxLength: 60 })}
            {text("district", c.district, { required: true, autoComplete: "address-level2", maxLength: 40 })}
            {text("upazila", c.upazila, { autoComplete: "address-level3", maxLength: 40 })}
            {needsOrg && text("organization", c.organization, { required: true, autoComplete: "organization", maxLength: 80 }, c.orgHint)}
          </>
        )}

        {step === 2 && (
          <>
            {text("phone", c.phone, { required: true, type: "tel", inputMode: "numeric", autoComplete: "tel", maxLength: 20 }, c.phoneHint, true)}
            {/* autocomplete off: the browser must not offer this number to anyone who uses the device later. */}
            {text("nid", c.nid, { required: true, inputMode: "numeric", autoComplete: "off", spellCheck: false, maxLength: 24 }, c.nidHint, true)}
            <fieldset className="m-0 min-w-0 border-0 p-0">
              <legend className="t-small mb-3 p-0 font-semibold">{c.payout}</legend>
              <div className="flex flex-wrap gap-2">
                {WALLET_PROVIDERS.map((w) => (
                  <label key={w} className={cn("t-small inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4.5 font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-k-ink",
                    provider === w ? "border-k-brand bg-k-brand text-k-page" : "border-k-control bg-k-card hover:bg-k-soft")}>
                    <input type="radio" name="wallet" value={w} checked={provider === w} onChange={() => setProvider(w)} className="sr-only" />
                    {provider === w && <CircleCheck className="size-4" aria-hidden />} {c.wallet[w]}
                  </label>
                ))}
              </div>
              <div className="mt-4"><TickBox id="signup-same" checked={sameNumber} onChange={setSameNumber}>{c.same}</TickBox></div>
              {sameNumber
                ? !local.phone && <p className="t-body m-0 mt-2 text-k-muted tabular-nums" role="status">{c.goesTo(c.wallet[provider], walletNumber)}</p>
                : <div className="mt-4">{text("wallet_number", c.walletNo, { required: true, inputMode: "numeric", autoComplete: "off", maxLength: 20 }, c.walletHint, true)}</div>}
            </fieldset>
            <p className="t-small m-0 text-k-muted">{c.demo}</p>
          </>
        )}

        {step === LAST && (
          <>
            <dl className="m-0 rounded-[1.125rem] bg-k-card px-4 sm:px-5">
              {rows.map(([label, value, to]) => (
                <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-k-line py-2 not-first:border-t sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
                  <dt className="t-small text-k-muted max-sm:col-start-1">{label}</dt>
                  <dd className="t-body m-0 font-semibold break-words tabular-nums max-sm:col-start-1">{value}</dd>
                  <dd className="m-0 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
                    <button type="button" onClick={() => go(to)} aria-label={`${c.change}: ${label}`} className={cn(TEXT_ACTION, "t-small min-w-11 justify-end")}>{c.change}</button>
                  </dd>
                </div>
              ))}
            </dl>
            <h2 className="t-h3 m-0">{c.choose}</h2>
            <PasswordField id="signup-password" label={c.password} hint={c.passwordHint} error={errorOf("password")} required autoComplete="new-password" maxLength={128}
              value={form.password} onChange={(e) => set("password", e.target.value)} />
            <PasswordField id="signup-confirm" label={c.confirm} error={errorOf("confirm")} required autoComplete="new-password" maxLength={128}
              value={form.confirm} onChange={(e) => set("confirm", e.target.value)} />
            <TickBox id="signup-consent" checked={consent} onChange={setConsent} error={errorOf("consent")}>{c.consent}</TickBox>
          </>
        )}

        {refusal && (
          <div className="grid gap-3">
            <Notice {...refusal} />
            {refused?.why === "duplicate" && <Link to="/login" className={WIDE_OUTLINE}>{c.login} <ArrowRight className="size-5" aria-hidden /></Link>}
          </div>
        )}
        <LimeButton type="submit" icon={ArrowRight} busy={busy} className="w-full">{busy ? c.sending : step === LAST ? c.submit : c.next}</LimeButton>
      </form>
      {step === 0 && <p className="t-body m-0 mt-5 text-k-muted">{c.have} <Link to="/login" className={cn(TEXT_ACTION, "ml-1")}>{c.login}</Link></p>}
    </Shell>
  );
}

/** The account ID to write down, and where to go next: the workspace, or the overview while an admin checks the account. */
function Finished({ account, pending, heading }: { account: AuthUser; pending: boolean; heading: Ref<HTMLHeadingElement> }) {
  const c = useCopy(COPY);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const kyc = account.kyc;
  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(account.user_id);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };
  return (
    <Shell>
      {pending ? <Hourglass className="mb-4 size-10 text-k-brand" aria-hidden /> : <Doodle name="sunrise" className="mb-5 w-56 text-k-ink/70 lg:hidden" />}
      <h1 ref={heading} tabIndex={-1} className="t-h2 m-0 outline-hidden">{pending ? c.pending : c.created}</h1>
      {pending && <p className="t-body m-0 mt-2 text-pretty text-k-muted">{c.pendingText[account.role]} {c.pendingNext}</p>}
      <section aria-labelledby="account-id" className="mt-6 rounded-[1.125rem] bg-k-card p-5 sm:p-6">
        <h2 id="account-id" className="t-small m-0 font-semibold">{c.id}</h2>
        <p className="t-h2 m-0 mt-1 break-words tabular-nums">{account.user_id}</p>
        <p className="t-body m-0 mt-2 text-pretty">{c.keep}</p>
        <button type="button" onClick={() => void copyId()} className={cn(TEXT_ACTION, "mt-2")}>
          {copy === "copied" ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
          <span role="status">{copy === "copied" ? c.copied : copy === "failed" ? c.copyFailed : c.copy}</span>
        </button>
      </section>
      {kyc && (
        <div className="t-body mt-6 text-k-muted tabular-nums">
          <p className="m-0">{c.goesTo(c.wallet[kyc.wallet_provider as Wallet] ?? kyc.wallet_provider, kyc.wallet_masked)}</p>
          <p className="m-0">{c.nidEnds(kyc.nid_last4)}</p>
        </div>
      )}
      <p className="t-body m-0 mt-5 text-pretty text-k-muted">{c.erased}</p>
      {pending ? (
        <>
          <LimeButton icon={ArrowRight} className="mt-6 w-full" onClick={() => navigate("/")}>{c.home}</LimeButton>
          <Link to="/login" className={cn(OUTLINE, "mt-3 w-full justify-between")}>{c.login} <ArrowRight className="size-5" aria-hidden /></Link>
        </>
      ) : <LimeButton icon={ArrowRight} className="mt-6 w-full" onClick={() => navigate(homeOf(account.role))}>{c.workspace}</LimeButton>}
    </Shell>
  );
}

/** The answers on the left; on wide screens a photo, and what to have at hand, on the right. */
function Shell({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  return (
    <main id="main" className="story flex min-h-[calc(100svh-var(--nav-h))] flex-col overflow-x-clip">
      <div className={cn(WRAP, "grid gap-12 pt-6 lg:grid-cols-[minmax(0,37.5rem)_minmax(0,1fr)] lg:pt-12 wide:gap-[7.5rem]")}>
        <div className="min-w-0 max-lg:mx-auto max-lg:w-full max-lg:max-w-[37.5rem]">{children}</div>
        <aside className="max-lg:hidden">
          <img src="/photos/potato-grading.webp" alt="" draggable={false} className="k-photo block aspect-4/3 w-full rounded-[1.125rem] object-cover" />
          {aside}
        </aside>
      </div>
      <GrassFooter />
    </main>
  );
}

export default SignupPage;
