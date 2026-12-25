import { ArrowDown, ArrowRight, Download, LogOut } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { api, ApiError, type AuthUser, type Role } from "../api/client";
import { Spinner } from "../components/ui";
import site from "../data/site.json";
import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { homeOf } from "../lib/roles";
import { Link, navigate } from "../lib/router";
import { loginAs, logout, useAppState } from "../state/store";
import { LimeButton, OUTLINE, TEXT_LINK, WRAP } from "../story/parts";
import { GrassFooter, Notice, PasswordField, refusalNotice, refusalOf, TEXT_ACTION, TextField, WIDE_OUTLINE, type Refusal } from "./account";

// The judge comes first, because most visitors to the list are judges; the admin, who needs a password, comes last.
const ROLE_ORDER: Role[] = ["judge", "farmer", "buyer", "driver", "coop", "storage", "bank", "admin"];
const DEMO_PASSWORD = "krishi2026"; // backend/auth.py DEMO_PASSWORD

/** The server keeps the demo accounts' names in English; these are the same names for Bangla readers. */
const BN_ACCOUNT: Record<string, [name: string, district?: string]> = {
  "JUDGE-01": ["এআই কংগ্রেসের বিচারক"],
  "FARM-RAN-001": ["রহিম মিয়া", "রংপুর"],
  "FARM-BOG-104": ["আব্দুল করিম", "বগুড়া"],
  "FARM-SUN-007": ["জমিলা বেগম", "সুনামগঞ্জ"],
  "BUY-DHK-01": ["ঢাকা ফ্রেশ বিতরণ কেন্দ্র", "ঢাকা"],
  "BUY-BOG-02": ["বগুড়া অ্যাগ্রো ট্রেডার্স", "বগুড়া"],
  "DRIVER-BOG-01": ["জালাল উদ্দিন", "বগুড়া"],
  "COOP-BOG-01": ["শিবগঞ্জ ইউনিয়ন সমবায়", "বগুড়া"],
  "HIMAGAR-BOG-05": ["শাজাহানপুর হিমাগার", "বগুড়া"],
  "BANK-UCB-01": ["ইউসিবি অ্যাগ্রি ডেস্ক", "ঢাকা"],
  "ADMIN-01": ["প্ল্যাটফর্ম অ্যাডমিন"],
};

const COPY = {
  en: {
    title: "Log in", lede: "Use your account ID and password.",
    id: "Account ID", idHint: "Looks like FARM-RAN-001. Small letters work too.", idMissing: "Write your account ID.",
    password: "Password", passwordMissing: "Write your password.",
    lost: "Lost your ID or password? Ask an admin.",
    login: "Log in", sending: "Logging in", create: "Create an account",
    visitor: "Judge or visitor?", demo: "Try a demo account",
    demoLede: "For the demonstration. One click opens the account, no password needed.",
    enterPassword: "Enter password",
    role: { judge: "Judge, sees every desk side by side", farmer: "Farmer", buyer: "Buyer", driver: "Truck driver", coop: "Co-op", storage: "Cold store", bank: "Bank", admin: "Admin, needs its own password" } satisfies Record<Role, string>,
    byHand: (pw: string) => `To log in by hand, use the account ID and the password ${pw}. The admin account has its own password.`,
    loading: "Loading the demo accounts",
    waking: "The server is waking up", wakingText: "This can take up to a minute.",
    down: "The server did not answer", downText: "It may still be waking up.", retry: "Try again",
    signedIn: (name: string) => `You are logged in as ${name}`, signedInText: "Log out first to use another account.",
    workspace: "Go to my workspace", logout: "Log out",
    app: "On an Android phone?", appLede: "The app uses the same account, with voice in Bangla and the phone’s camera.",
    get: "Get the Android app", meta: (mb: string, android: string) => `About ${mb} MB, Android ${android} or newer`, older: "For older phones (32-bit)",
  },
  bn: {
    title: "লগইন", lede: "আপনার অ্যাকাউন্ট আইডি আর পাসওয়ার্ড দিন।",
    id: "অ্যাকাউন্ট আইডি", idHint: "FARM-RAN-001 এর মতো। ছোট হাতের অক্ষরেও হবে।", idMissing: "আপনার অ্যাকাউন্ট আইডি লিখুন।",
    password: "পাসওয়ার্ড", passwordMissing: "আপনার পাসওয়ার্ড লিখুন।",
    lost: "আইডি বা পাসওয়ার্ড হারালে অ্যাডমিনকে জানান।",
    login: "লগইন", sending: "লগইন হচ্ছে", create: "অ্যাকাউন্ট খুলুন",
    visitor: "বিচারক বা অতিথি?", demo: "ডেমো অ্যাকাউন্ট দেখুন",
    demoLede: "শুধু ডেমোর জন্য। এক চাপেই লগইন হয়, পাসওয়ার্ড লাগে না।",
    enterPassword: "পাসওয়ার্ড দিন",
    role: { judge: "সব ডেস্ক পাশাপাশি দেখেন", farmer: "কৃষক", buyer: "ক্রেতা", driver: "ট্রাকচালক", coop: "সমবায়", storage: "হিমাগার", bank: "ব্যাংক", admin: "আলাদা পাসওয়ার্ড লাগে" } satisfies Record<Role, string>,
    byHand: (pw: string) => `নিজে লিখে লগইন করতে চাইলে অ্যাকাউন্ট আইডি আর ${pw} পাসওয়ার্ড দিন। অ্যাডমিন অ্যাকাউন্টের পাসওয়ার্ড আলাদা।`,
    loading: "ডেমো অ্যাকাউন্ট আনা হচ্ছে",
    waking: "সার্ভার চালু হচ্ছে", wakingText: "এক মিনিট পর্যন্ত লাগতে পারে।",
    down: "সার্ভার সাড়া দেয়নি", downText: "হয়তো এখনও চালু হচ্ছে।", retry: "আবার চেষ্টা করুন",
    signedIn: (name: string) => `আপনি ${name} হিসেবে লগইন করে আছেন`, signedInText: "অন্য অ্যাকাউন্টে ঢুকতে আগে লগআউট করুন।",
    workspace: "আমার কাজের পাতায় যান", logout: "লগআউট",
    app: "অ্যান্ড্রয়েড ফোন আছে?", appLede: "অ্যাপে একই অ্যাকাউন্ট চলে। বাংলায় কথা বলা যায়, ফোনের ক্যামেরাও কাজে লাগে।",
    get: "অ্যান্ড্রয়েড অ্যাপ নিন", meta: (mb: string, android: string) => `প্রায় ${mb} এমবি, অ্যান্ড্রয়েড ${android} বা নতুন`, older: "পুরোনো ফোনের জন্য (৩২-বিট)",
  },
};

/** The demo accounts, or how far getting them is. The free host sleeps and takes about a minute to wake, so this asks
 *  again every 4 s for 90 s before it gives up. */
function useDemoAccounts() {
  const [accounts, setAccounts] = useState<AuthUser[] | null>(null);
  const [state, setState] = useState<"loading" | "waking" | "down">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    const deadline = Date.now() + 90_000;
    const load = () => {
      api.demoUsers().then((list) => {
        if (live) setAccounts(list);
      }).catch(() => {
        if (!live) return;
        const over = Date.now() >= deadline;
        setState(over ? "down" : "waking");
        if (!over) timer = window.setTimeout(load, 4_000);
      });
    };
    load();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [attempt]);
  return { accounts, state, retry: () => { setState("waking"); setAttempt((n) => n + 1); } };
}

/** The account form beside the field photo, then the demo accounts for judges and visitors, then the Android app. */
export function LoginPage() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const user = useAppState((s) => s.user);
  const { accounts, state, retry } = useDemoAccounts();
  const [busy, setBusy] = useState<string | null>(null);
  const [accountId, setAccountId] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState(false);
  const [refused, setRefused] = useState<{ at: "form" | "list"; why: Refusal; waitS?: number } | null>(null);
  const idField = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const focusPassword = () => form.current?.querySelector<HTMLInputElement>("#login-password")?.focus();
  /** Fills the ID in the form and asks for its password. */
  const askPassword = (userId: string) => {
    setAccountId(userId);
    setPassword("");
    setMissing(false);
    setRefused({ at: "form", why: "needsPassword" });
    focusPassword();
    form.current?.scrollIntoView({ block: "center" });
  };

  const enter = async (at: "form" | "list", userId: string, pw?: string) => {
    setBusy(at === "form" ? "form" : userId);
    setRefused(null);
    try {
      navigate(homeOf((await loginAs(userId, pw)).role));
    } catch (failure) {
      const why = refusalOf(failure, pw !== undefined);
      if (why === "needsPassword") return askPassword(userId);
      setRefused({ at, why, waitS: failure instanceof ApiError ? failure.retryAfterS : undefined });
      if (why === "wrong") {
        setPassword("");
        focusPassword();
      }
    } finally {
      setBusy(null);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const id = accountId.trim();
    setMissing(!id || !password);
    if (!id) return idField.current?.focus();
    if (!password) return focusPassword();
    void enter("form", id, password);
  };

  const notice = (at: "form" | "list") => refused?.at === at && <Notice {...refusalNotice(refused.why, refused.waitS, lang)} className="mt-6" />;
  const nameOf = (account: AuthUser) => (lang === "bn" && BN_ACCOUNT[account.user_id]?.[0]) || account.name;
  const lineOf = (account: AuthUser) => {
    const district = (lang === "bn" && BN_ACCOUNT[account.user_id]?.[1]) || account.district;
    return district ? `${c.role[account.role]}, ${district}` : c.role[account.role];
  };

  const listed = ROLE_ORDER.flatMap((role) => (accounts ?? []).filter((a) => a.role === role));
  const half = Math.ceil(listed.length / 2);

  return (
    <main id="main" className="story flex min-h-[calc(100svh-var(--nav-h))] flex-col overflow-x-clip">
      <section aria-labelledby="login-title" className="relative lg:min-h-[44.375rem]">
        <div className={cn(WRAP, "py-8 lg:py-14")}>
          <div className="lg:w-[27.5rem]">
            <h1 id="login-title" className="t-h2 m-0">{c.title}</h1>
            {user ? (
              <>
                <Notice tone="info" icon="check" title={c.signedIn(nameOf(user))} text={c.signedInText} className="mt-6" />
                <LimeButton icon={ArrowRight} className="mt-6 w-full" onClick={() => navigate(homeOf(user.role))}>{c.workspace}</LimeButton>
                <button type="button" onClick={logout} className={cn(WIDE_OUTLINE, "mt-3")}>{c.logout} <LogOut className="size-5" aria-hidden /></button>
              </>
            ) : (
              <>
                <p className="t-body m-0 mt-2 text-k-muted">{c.lede}</p>
                {notice("form")}
                <form ref={form} method="post" noValidate onSubmit={submit} className="mt-6 grid gap-6">
                  <TextField ref={idField} id="login-account" name="username" label={c.id} hint={c.idHint} error={missing && !accountId.trim() ? c.idMissing : undefined}
                    autoComplete="username" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={40} value={accountId} onChange={(e) => setAccountId(e.target.value)} />
                  <PasswordField id="login-password" name="password" label={c.password} error={missing && !password ? c.passwordMissing : undefined}
                    autoComplete="current-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
                  <p className="t-body m-0 text-k-muted">{c.lost}</p>
                  <div className="grid gap-3">
                    <LimeButton type="submit" icon={ArrowRight} busy={busy === "form"} disabled={busy !== null} className="w-full">{busy === "form" ? c.sending : c.login}</LimeButton>
                    <Link to="/signup" className={WIDE_OUTLINE}>{c.create} <ArrowRight className="size-5" aria-hidden /></Link>
                  </div>
                </form>
              </>
            )}
            <p className="t-body m-0 mt-6 flex flex-wrap items-center gap-x-2.5 text-k-muted">
              {c.visitor} <a href="#demo-title" className={TEXT_ACTION}>{c.demo} <ArrowDown className="size-5" aria-hidden /></a>
            </p>
          </div>
        </div>
        <img src="/photos/paddy-village.webp" alt="" draggable={false}
          className="k-photo block h-50 w-full object-cover object-[74%_60%] sm:h-72 lg:absolute lg:inset-y-0 lg:right-0 lg:left-[max(50%-3.75rem,32.5rem)] lg:h-full lg:w-[calc(100%-max(50%-3.75rem,32.5rem))] lg:object-[74%_50%]" />
      </section>

      <section aria-labelledby="demo-title" className="bg-k-card">
        <div className={cn(WRAP, "py-12 lg:py-16")}>
          <h2 id="demo-title" className="t-h2 m-0">{c.demo}</h2>
          <p className="t-body m-0 mt-2 text-k-muted">{c.demoLede}</p>
          {notice("list")}
          {!accounts && (state === "down" ? (
            <div className="mt-8 max-w-[27.5rem]">
              <Notice tone="warning" icon="offline" title={c.down} text={c.downText} />
              <button type="button" onClick={retry} className={cn(WIDE_OUTLINE, "mt-4")}>{c.retry} <ArrowRight className="size-5" aria-hidden /></button>
            </div>
          ) : state === "waking" ? (
            <Notice tone="info" icon="busy" title={c.waking} text={c.wakingText} className="mt-8 max-w-[27.5rem]" />
          ) : (
            <p className="t-body m-0 mt-8 flex items-center gap-3 text-k-muted" role="status"><Spinner /> {c.loading}</p>
          ))}
          {accounts && (
            <>
              <div className="mt-8 grid lg:grid-cols-2 lg:gap-x-12">
                {[listed.slice(0, half), listed.slice(half)].map((column, i) => (
                  <ul key={i} className="m-0 list-none p-0">
                    {column.map((account) => {
                      const locked = account.role === "admin";
                      return (
                        <li key={account.user_id} className="flex items-center gap-4 border-t border-k-line py-3.5">
                          <div className="min-w-0 flex-1">
                            <p className="t-body m-0 font-semibold break-words">{nameOf(account)}</p>
                            <p className="t-small m-0 text-k-muted">{lineOf(account)}</p>
                            <p className="t-small m-0 text-k-muted sm:hidden">{account.user_id}</p>
                          </div>
                          <div className="flex shrink-0 items-center justify-between gap-3 sm:min-w-[14.6875rem]">
                            <span className="t-small text-k-muted max-sm:hidden">{account.user_id}</span>
                            <button type="button" disabled={busy !== null} aria-label={`${locked ? c.enterPassword : c.login}: ${nameOf(account)}`}
                              onClick={() => (locked ? askPassword(account.user_id) : void enter("list", account.user_id))}
                              className={cn(OUTLINE, "px-5 text-base")}>
                              {busy === account.user_id && <Spinner />} {locked ? c.enterPassword : c.login}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ))}
              </div>
              <p className="t-small m-0 mt-8 text-k-muted">{c.byHand(DEMO_PASSWORD)}</p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="login-app-title" className={cn(WRAP, "flex flex-wrap items-center justify-between gap-x-12 gap-y-5 pt-12")}>
        <div className="min-w-0">
          <h2 id="login-app-title" className="t-h3 m-0">{c.app}</h2>
          <p className="t-body m-0 mt-1 text-pretty text-k-muted">{c.appLede}</p>
        </div>
        <div className="flex flex-col max-sm:w-full sm:items-end">
          <a href={site.apk} className={cn(OUTLINE, "max-sm:justify-between")}>{c.get} <Download className="size-5" aria-hidden /></a>
          <p className="t-small m-0 mt-1 text-k-muted">{c.meta(num(site.apk_size_mb, lang), num(Number(site.android_min), lang))}</p>
          <a href={site.apk_armv7} className={cn(TEXT_LINK, "mt-1 text-base")}>{c.older} <Download className="size-5" aria-hidden /></a>
        </div>
      </section>
      <GrassFooter />
    </main>
  );
}

export default LoginPage;
