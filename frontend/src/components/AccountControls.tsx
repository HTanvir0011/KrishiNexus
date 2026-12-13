import { BookOpen, CircleCheck, CloudOff, Columns2, Ellipsis, FileText, Gavel, Landmark, LayoutDashboard, Loader, LogOut, Scale, ShieldCheck, Smartphone, Snowflake, Truck, Wifi, WifiOff, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { ROLE_LABEL, ROLE_VIEWS } from "../lib/roles";
import { Link, navigate, useLocation, type OsView } from "../lib/router";
import { logout, setState, useAppState } from "../state/store";
import { Button, Segmented } from "./ui";

const COPY = {
  en: {
    language: "Language",
    network: "Network",
    online: "Online",
    offline: "Offline edge",
    offlineHint: "Voice questions and speech use the local edge model and offline speech instead of online services. Login and the workspace still need the server.",
    conn: { live: "Live", connecting: "Connecting", offline: "Offline" },
    connHint: { live: "Connected to the server", connecting: "Connecting to the server", offline: "Server not answering · sample data" },
    login: "Log in",
    logout: "Log out",
    more: "More",
    close: "Close",
    views: "Workspace views",
    admin: "Admin panel",
    guide: "User guide",
    docs: "Whitepaper",
    seats: {
      judge: "Split-screen judge mode", field: "Farmer mobile companion", coop: "Co-op and cold-chain command", himagar: "Himagar OS (cold storage)",
      trade: "Direct market (lots and bids)", driver: "Truck driver", market: "B2B market and credit", bank: "Bank desk (payments and disputes)",
    },
    short: { judge: "Judge", field: "Farmer", coop: "Co-op", himagar: "Himagar", trade: "Market", driver: "Driver", market: "B2B", bank: "Bank" },
  },
  bn: {
    language: "ভাষা",
    network: "নেটওয়ার্ক",
    online: "অনলাইন",
    offline: "অফলাইন এজ",
    offlineHint: "ভয়েস প্রশ্ন ও কথা অনলাইন সেবার বদলে স্থানীয় এজ মডেল ও অফলাইন স্পিচে চলে। লগইন ও কাজের জায়গার জন্য সার্ভার লাগেই।",
    conn: { live: "লাইভ", connecting: "সংযোগ হচ্ছে", offline: "সংযোগ নেই" },
    connHint: { live: "সার্ভারের সাথে যুক্ত", connecting: "সার্ভারে সংযোগ হচ্ছে", offline: "সার্ভার সাড়া দিচ্ছে না · নমুনা তথ্য" },
    login: "লগইন",
    logout: "লগআউট",
    more: "আরও",
    close: "বন্ধ করুন",
    views: "কাজের জায়গার আসন",
    admin: "অ্যাডমিন প্যানেল",
    guide: "ব্যবহার নির্দেশিকা",
    docs: "শ্বেতপত্র",
    seats: {
      judge: "বিচারক স্প্লিট-স্ক্রিন", field: "কৃষকের মোবাইল", coop: "সমবায় ও কোল্ড চেইন", himagar: "হিমাগার ওএস",
      trade: "সরাসরি বাজার (লট ও দর)", driver: "ট্রাক চালক", market: "বাজার ও ঋণ", bank: "ব্যাংক ডেস্ক (লেনদেন ও অভিযোগ)",
    },
    short: { judge: "বিচারক", field: "কৃষক", coop: "সমবায়", himagar: "হিমাগার", trade: "বাজার", driver: "চালক", market: "পাইকারি", bank: "ব্যাংক" },
  },
};

const SEATS: Record<OsView, { to: string; icon: LucideIcon }> = {
  judge: { to: "/os", icon: Columns2 },
  field: { to: "/os/field", icon: Smartphone },
  coop: { to: "/os/coop", icon: LayoutDashboard },
  himagar: { to: "/os/himagar", icon: Snowflake },
  trade: { to: "/os/trade", icon: Gavel },
  driver: { to: "/os/driver", icon: Truck },
  market: { to: "/os/market", icon: Landmark },
  bank: { to: "/os/bank", icon: Scale },
};

/** The KrishiNexus mark alone: a rounded square holding one tall and two small tiles. */
export function Mark({ onGreen = false, className = "size-6" }: { onGreen?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="5" fill={onGreen ? "var(--color-white)" : "var(--color-brand)"} />
      <rect x="6" y="6" width="5" height="12" rx="1.2" fill={onGreen ? "var(--color-brand)" : "var(--color-white)"} />
      <rect x="13" y="6" width="5" height="5" rx="1.2" fill="var(--color-accent)" />
      <rect x="13" y="13" width="5" height="5" rx="1.2" fill="var(--color-sky-400)" />
    </svg>
  );
}

/** `onGreen` is the white variant for the brand-green rail and bar. `compact` drops the name on the narrowest phones. */
export function Wordmark({ onGreen = false, compact = false }: { onGreen?: boolean; compact?: boolean }) {
  return (
    <Link to="/" className={cn("flex shrink-0 items-center gap-2 no-underline", onGreen ? "text-white" : "text-ink")} aria-label="KrishiNexus OS, overview">
      <Mark onGreen={onGreen} />
      <span className={cn("text-base font-semibold tracking-tight", compact && "max-[22.5rem]:hidden")}>KrishiNexus <span className={onGreen ? "text-emerald-100" : "text-brand"}>OS</span></span>
    </Link>
  );
}

/** Backend connection as icon and word. `wordClass` hides the word where only the icon fits (it stays for screen readers). */
export function Connection({ onGreen = false, wordClass, className }: { onGreen?: boolean; wordClass?: string; className?: string }) {
  const c = useCopy(COPY);
  const live = useAppState((s) => s.backendLive);
  const state = live ? "live" : live === false ? "offline" : "connecting";
  const Icon = { live: CircleCheck, offline: CloudOff, connecting: Loader }[state];
  const tone = onGreen ? "text-white" : { live: "text-emerald-800", offline: "text-amber-800", connecting: "text-slate-600" }[state];
  return (
    <span role="status" title={c.connHint[state]} className={cn("inline-flex min-h-6 items-center gap-1.5 text-sm font-medium", tone, className)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={wordClass}>{c.conn[state]}</span>
    </span>
  );
}

/** Language, the Online/Offline demo switch, the connection and the account action: "bar" in the public navbar, "rail" on the
 *  workspace's green rail, "sheet" stacked in a phone sheet (44 px targets). */
export function AccountControls({ layout }: { layout: "bar" | "rail" | "sheet" }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const offline = useAppState((s) => s.offlineMode);
  const user = useAppState((s) => s.user);
  const bar = layout === "bar";
  const rail = layout === "rail";
  // On green the grey option text vanishes: the track goes dark, the chosen chip stays white, the others turn white.
  const seg = rail ? "w-full border-white/30 bg-black/20 [&>button]:min-h-11 [&>button]:flex-1 [&>button[aria-checked=false]]:text-white"
    : bar ? "" : "w-full [&>button]:min-h-11 [&>button]:flex-1";
  const word = bar ? "sr-only xl:not-sr-only" : undefined;
  return (
    <div className={cn(bar ? "flex items-center gap-3" : "grid gap-3")}>
      <Segmented label={c.language} value={lang} onChange={(value) => setState({ lang: value })} className={seg}
        options={[{ value: "bn", label: <span lang="bn">বাং</span> }, { value: "en", label: "EN" }]} />
      <Segmented label={c.network} value={offline ? "offline" : "online"} onChange={(value) => setState({ offlineMode: value === "offline" })}
        className={cn(seg, offline && !rail && "bg-amber-100")}
        options={[
          { value: "online", title: c.online, label: <><Wifi className="size-3.5" aria-hidden /><span className={word}>{c.online}</span></> },
          { value: "offline", title: `${c.offline}: ${c.offlineHint}`, label: <><WifiOff className="size-3.5" aria-hidden /><span className={word}>{c.offline}</span></> },
        ]} />
      <Connection onGreen={rail} wordClass={bar ? "max-xl:sr-only" : undefined} />
      {user ? (
        <>
          {!bar && (
            <div className="min-w-0">
              <p className={cn("m-0 truncate text-sm font-semibold", rail ? "text-white" : "text-ink")}>{user.name}</p>
              <p className={cn("m-0 text-xs break-words", rail ? "text-emerald-50" : "text-muted")}>
                {ROLE_LABEL[lang][user.role]}{user.district ? ` · ${user.district}` : ""} · <span className="font-mono">{user.user_id}</span>
              </p>
            </div>
          )}
          {bar && <span className="hidden max-w-[10rem] truncate text-sm font-medium text-slate-700 xl:inline">{user.name}</span>}
          <Button variant="ghost" title={user.name} onClick={() => { logout(); navigate("/"); }}
            className={cn(rail && "border-white/40 bg-transparent text-white hover:bg-white/10", bar && "sm:min-h-10")}>
            <LogOut className="size-4" aria-hidden /> <span className={bar ? "max-xl:sr-only" : undefined}>{c.logout}</span>
          </Button>
        </>
      ) : (
        <Link to="/login" className={cn("inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-ink no-underline hover:bg-slate-50 sm:min-h-10", !bar && "w-full")}>
          {c.login}
        </Link>
      )}
    </div>
  );
}

/** A bottom sheet on the native modal dialog: focus moves in and stays in, Escape and a tap outside close it, focus returns to the opener. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const c = useCopy(COPY);
  const ref = useRef<HTMLDialogElement>(null);
  const where = useLocation();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);
  // A tap on a link inside moves to another page; the sheet must not stay over it.
  useEffect(() => {
    if (ref.current?.open) ref.current.close();
  }, [where]);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-white p-0 text-ink shadow-[0_-8px_24px_rgb(0_0_0/0.18)] backdrop:bg-black/40">
      <div className="grid gap-4 p-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={c.close} className="grid size-11 place-items-center rounded-xl text-slate-700 hover:bg-slate-100"><X className="size-5" aria-hidden /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

type Item = { key: string; to: string; icon: LucideIcon; label: string; current?: boolean };

function NavItem({ item, rail }: { item: Item; rail: boolean }) {
  return (
    <li>
      <Link to={item.to} aria-current={item.current ? "page" : undefined}
        className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium no-underline transition-colors",
          rail ? (item.current ? "bg-white text-brand" : "text-white hover:bg-white/10") : (item.current ? "bg-emerald-50 text-brand" : "text-ink hover:bg-slate-50"))}>
        <item.icon className="size-5 shrink-0" aria-hidden /> <span className="min-w-0">{item.label}</span>
      </Link>
    </li>
  );
}

const barItem = "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-xs leading-tight font-medium no-underline";
const pill = (on: boolean) => cn("grid h-7 w-12 place-items-center rounded-full transition-colors", on && "bg-emerald-50");

/**
 * The workspace chrome for /os and /admin. From 1024px a 256px green rail (seats, admin, guide, whitepaper, account). Below it a green top
 * bar plus a bottom bar for roles with 2+ seats: 2 seats show both, more than 3 show the first three, then "More" (a sheet with the rest).
 * One-seat roles have no bottom bar; their "More" sits in the top bar. `current` is the seat on screen, or "admin".
 */
export function WorkspaceShell({ current, children }: { current: OsView | "admin"; children: ReactNode }) {
  const c = useCopy(COPY);
  const user = useAppState((s) => s.user);
  const [more, setMore] = useState(false);
  if (!user) return <>{children}</>;
  const views = ROLE_VIEWS[user.role];
  const bottomBar = views.length > 1;
  const shown = views.length > 3 ? views.slice(0, 3) : views;
  const item = (v: OsView): Item => ({ key: v, to: SEATS[v].to, icon: SEATS[v].icon, label: c.seats[v], current: current === v });
  const admin: Item[] = user.role === "admin" ? [{ key: "admin", to: "/admin", icon: ShieldCheck, label: c.admin, current: current === "admin" }] : [];
  const extras: Item[] = [{ key: "guide", to: "/guide", icon: BookOpen, label: c.guide }, { key: "docs", to: "/docs", icon: FileText, label: c.docs }];
  const list = (items: Item[], rail: boolean) => <ul className="m-0 grid list-none gap-1 p-0">{items.map((i) => <NavItem key={i.key} item={i} rail={rail} />)}</ul>;
  const moreButton = (
    <button type="button" aria-haspopup="dialog" onClick={() => setMore(true)}
      className={bottomBar ? cn(barItem, "text-slate-600") : "inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/40 px-3 text-sm font-semibold text-white hover:bg-white/10"}>
      {bottomBar ? <span className={pill(false)}><Ellipsis className="size-5" aria-hidden /></span> : <Ellipsis className="size-5" aria-hidden />}
      <span>{c.more}</span>
    </button>
  );
  return (
    <div className={cn("lg:grid lg:grid-cols-[256px_minmax(0,1fr)]", bottomBar && "max-lg:pb-[calc(3.5rem_+_env(safe-area-inset-bottom))]")}>
      <aside className="on-brand sticky top-0 hidden h-screen flex-col bg-brand text-white lg:flex print:hidden">
        <div className="p-5"><Wordmark onGreen /></div>
        <div className="scroll-thin flex-1 overflow-y-auto px-3 pb-3">
          <nav aria-label={c.views}>{list([...views.map(item), ...admin], true)}</nav>
          <div className="mt-3 border-t border-white/25 pt-3">{list(extras, true)}</div>
        </div>
        <div className="border-t border-white/25 p-4"><AccountControls layout="rail" /></div>
      </aside>
      <div className="min-w-0">
        <header className="on-brand sticky top-0 z-40 flex h-14 items-center gap-2 bg-brand px-3 text-white lg:hidden print:hidden">
          <Wordmark onGreen compact />
          <Connection onGreen wordClass="sr-only" className="ml-auto" />
          {!bottomBar && moreButton}
        </header>
        {children}
      </div>
      {bottomBar && (
        <nav aria-label={c.views} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
          <ul className="m-0 flex list-none p-0 px-[env(safe-area-inset-left)]">
            {shown.map((v) => {
              const Icon = SEATS[v].icon;
              return (
                <li key={v} className="min-w-0 flex-1">
                  <Link to={SEATS[v].to} aria-current={current === v ? "page" : undefined} className={cn(barItem, current === v ? "text-brand" : "text-slate-600")}>
                    <span className={pill(current === v)}><Icon className="size-5" aria-hidden /></span>
                    <span className="max-w-full truncate">{c.short[v]}</span>
                  </Link>
                </li>
              );
            })}
            <li className="min-w-0 flex-1">{moreButton}</li>
          </ul>
        </nav>
      )}
      <Sheet open={more} onClose={() => setMore(false)} title={c.more}>
        <nav aria-label={c.more}>{list([...views.slice(shown.length).map(item), ...admin, ...extras], false)}</nav>
        <AccountControls layout="sheet" />
      </Sheet>
    </div>
  );
}
