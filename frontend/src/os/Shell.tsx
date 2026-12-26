import { BookOpen, ChevronDown, Eye, FileText, LogOut, Settings2, User } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Wordmark } from "../components/AccountControls";
import { LANGS, LangSwitch, ThemeMenu, useDismiss, useThemes } from "../components/Prefs";
import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { ROLE_LABEL } from "../lib/roles";
import { Link, navigate } from "../lib/router";
import { logout, setState, useAppState, type Lang } from "../state/store";
import { Doodle } from "../story/Doodles";
import { Picker, WRAP } from "../story/parts";
import { placeName, whoName } from "../story/words";
import { useOnline } from "./desk";
import { BackLink, Note } from "./kit";

const COPY = {
  en: { pages: "Pages", account: "Account", theme: "Theme", guide: "User guide", docs: "Whitepaper", admin: "Run the demo", judge: "See every role", logout: "Log out",
        network: "Answer questions", online: "Online", offline: "Offline", offlineNote: "Offline, questions use the union kiosk's own model. Logging in and selling still need the server.",
        demo: "This is a demonstration. Payments are simulated and no real money moves.", roles: "All roles",
        look: (name: string) => `This is what ${name} sees. You can look, but only they can sell, buy, take jobs or decide.`,
        sample: "These are sample figures", sampleMore: "The server is not answering. Do not buy or sell on these.",
        noNet: "No internet connection", noNetMore: "This is the last list we could get. Prices may have changed." },
  bn: { pages: "পাতা", account: "অ্যাকাউন্ট", theme: "থিম", guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", admin: "ডেমো পরিচালনা", judge: "সব ভূমিকা দেখুন", logout: "লগআউট",
        network: "প্রশ্নের উত্তর", online: "অনলাইন", offline: "অফলাইন", offlineNote: "অফলাইনে ইউনিয়ন কিয়স্কের নিজের মডেল উত্তর দেয়। লগইন ও বেচাকেনায় সার্ভার লাগেই।",
        demo: "এটি ডেমো। টাকার লেনদেন শুধু দেখানোর জন্য, আসল টাকা লেনদেন হয় না।", roles: "সব ভূমিকা",
        look: (name: string) => `${name} যা দেখেন, এটি সেই পাতা। আপনি শুধু দেখতে পারেন; বেচাকেনা, কাজ নেওয়া বা সিদ্ধান্ত দেওয়া তাঁদের কাজ।`,
        sample: "এগুলো নমুনা হিসাব", sampleMore: "সার্ভার সাড়া দিচ্ছে না। এগুলো দেখে বেচাকেনা করবেন না।",
        noNet: "ইন্টারনেট সংযোগ নেই", noNetMore: "সবশেষ যে তালিকা পাওয়া গেছে, সেটি দেখাচ্ছি। দাম বদলে থাকতে পারে।" },
};

const MENU_ITEM = "t-body flex min-h-11 w-full items-center gap-3 rounded-[0.625rem] px-3 text-left text-k-ink no-underline hover:bg-k-soft";

/** Who is logged in; behind it the guide, the whitepaper, the online or offline choice, on a phone the theme, and the way out. */
function AccountMenu() {
  const c = useCopy(COPY);
  const user = useAppState((s) => s.user);
  const lang = useAppState((s) => s.lang);
  const theme = useAppState((s) => s.theme);
  const offline = useAppState((s) => s.offlineMode);
  const themes = useThemes();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), root, button);
  if (!user) return null;
  const close = () => setOpen(false);
  return (
    <div ref={root} className="relative min-w-0">
      <button ref={button} type="button" aria-expanded={open} aria-controls={open ? "account-menu" : undefined} onClick={() => setOpen((v) => !v)}
        className="t-small flex min-h-11 max-w-full items-center gap-2 rounded-full border border-k-control px-3 font-semibold text-k-ink hover:bg-k-soft">
        <User className="size-5 shrink-0" aria-hidden /><span className="min-w-0 truncate">{whoName(user.name, lang)}</span><ChevronDown className="size-4 shrink-0" aria-hidden />
      </button>
      {open && (
        <div id="account-menu" role="group" aria-label={c.account} className="absolute top-full right-0 z-50 mt-2 grid max-h-[calc(100dvh_-_6rem)] w-[min(20rem,calc(100vw_-_2.5rem))] gap-3 overflow-y-auto rounded-[1.125rem] border border-k-line bg-k-card p-3 shadow-lg">
          <div className="px-3 pt-1">
            <p className="t-body m-0 font-semibold wrap-anywhere">{whoName(user.name, lang)}</p>
            <p className="t-small m-0 text-k-muted">{ROLE_LABEL[lang][user.role]}{user.district ? `, ${placeName(user.district, lang)}` : ""}<br />{user.user_id}</p>
          </div>
          <div className="border-t border-k-line pt-2">
            {user.role === "admin" && <Link to="/admin" onClick={close} className={MENU_ITEM}><Settings2 className="size-5" aria-hidden />{c.admin}</Link>}
            {(user.role === "admin" || user.role === "judge") && <Link to="/os" onClick={close} className={MENU_ITEM}><Eye className="size-5" aria-hidden />{c.judge}</Link>}
            <Link to={lang === "bn" ? "/guide/bn" : "/guide"} className={MENU_ITEM}><BookOpen className="size-5" aria-hidden />{c.guide}</Link>
            <Link to="/docs" className={MENU_ITEM}><FileText className="size-5" aria-hidden />{c.docs}</Link>
          </div>
          <div className="grid gap-2 border-t border-k-line px-1 pt-3">
            <p className="t-small m-0 font-semibold">{c.network}</p>
            <Picker label={c.network} value={offline ? "offline" : "online"} onChange={(value) => setState({ offlineMode: value === "offline" })} options={[{ value: "online", label: c.online }, { value: "offline", label: c.offline }]} />
            <p className="t-small m-0 text-k-muted">{c.offlineNote}</p>
          </div>
          <div className="grid gap-2 border-t border-k-line px-1 pt-3 lg:hidden">
            <p className="t-small m-0 font-semibold">{c.theme}</p>
            <Picker label={c.theme} value={theme} onChange={(value) => setState({ theme: value })} options={themes} />
          </div>
          <div className="border-t border-k-line pt-2">
            <button type="button" onClick={() => { logout(); navigate("/"); }} className={MENU_ITEM}><LogOut className="size-5" aria-hidden />{c.logout}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export interface Tab { to: string; label: string }

/** The workspace's top bar: the logo, the role's pages, the language, the theme and the account. `current` is the tab's address. */
export function Shell({ tabs = [], current, children }: { tabs?: Tab[]; current?: string; children: ReactNode }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const other: Lang = lang === "bn" ? "en" : "bn";
  const nav = (className: string) => (
    <nav aria-label={c.pages} className={className}>
      {tabs.map((t) => (
        <Link key={t.to} to={t.to} aria-current={t.to === current ? "page" : undefined}
          className={cn("t-body relative flex min-h-12 items-center px-3.5 whitespace-nowrap no-underline", t.to === current ? "font-semibold text-k-brand after:absolute after:inset-x-3.5 after:bottom-0 after:h-0.75 after:rounded-full after:bg-k-brand" : "text-k-ink hover:underline")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="workspace flex min-h-dvh flex-col bg-k-page text-k-ink">
      <header className="sticky top-0 z-40 border-b border-k-line bg-k-card print:hidden">
        <div className={cn(WRAP, "flex min-h-16 items-center gap-2 lg:min-h-19 lg:gap-5")}>
          <Wordmark markOnly />
          {tabs.length > 0 && nav("ml-4 hidden items-center gap-1 self-end pb-3.5 xl:flex")}
          <div className="ml-auto flex min-w-0 items-center gap-2 lg:gap-3">
            <LangSwitch className="max-lg:hidden" />
            <button type="button" lang={other} onClick={() => setState({ lang: other })} className="t-small min-h-11 shrink-0 rounded-full px-3 font-semibold text-k-ink hover:underline lg:hidden">{LANGS.find((l) => l.value === other)?.label}</button>
            <ThemeMenu className="max-lg:hidden" />
            <AccountMenu />
          </div>
        </div>
        {tabs.length > 0 && nav(cn(WRAP, "flex gap-1 overflow-x-auto px-0 xl:hidden [&>a:first-child]:-ml-3.5"))}
      </header>
      {children}
    </div>
  );
}

/** The notes any page may need: sample figures while the server is silent, and a lost connection. */
export function StateNotes() {
  const c = useCopy(COPY);
  const silent = useAppState((s) => s.backendLive === false);
  const online = useOnline();
  if (!online) return <Note tone="warning" title={c.noNet}>{c.noNetMore}</Note>;
  return silent ? <Note tone="warning" title={c.sample}>{c.sampleMore}</Note> : null;
}

/**
 * One page of the workspace: its title, its content, the demo line and the grass. `open` is true while an item or a step
 * is on screen: a phone then hides the page's title and foot, because the item is its own page there. `bare` is for a page
 * whose own first card carries the title. `looking` names the person whose page a judge is looking at.
 */
export function Page({ title, open = false, bare = false, looking, children }: { title: string; open?: boolean; bare?: boolean; looking?: string | false; children: ReactNode }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  return (
    <>
      <main id="main" className={cn(WRAP, "flex flex-1 flex-col gap-5 pt-5 max-lg:[&:not(:has([data-bar]))]:pb-7 lg:gap-7 lg:pt-10 lg:pb-12")}>
        {looking && (
          <div className={cn("grid justify-items-start gap-1", open && "max-lg:hidden")}>
            <BackLink to="/os" always>{c.roles}</BackLink>
            <p className="t-small m-0 text-k-muted">{c.look(whoName(looking, lang))}</p>
          </div>
        )}
        <h1 className={cn("t-h2 m-0 text-balance", bare ? "sr-only" : open && "max-lg:sr-only")}>{title}</h1>
        <StateNotes />
        {children}
      </main>
      <footer className={cn("pt-6", open && "max-lg:hidden")}>
        <div className={cn(WRAP, "mb-3 grid justify-items-center")}><p className="t-small m-0 text-center text-k-muted">{c.demo}</p></div>
        <Doodle name="grass" className="w-full text-k-grass max-sm:aspect-auto! max-sm:h-15 max-sm:[-webkit-mask-size:cover] max-sm:[mask-size:cover]" />
      </footer>
    </>
  );
}
