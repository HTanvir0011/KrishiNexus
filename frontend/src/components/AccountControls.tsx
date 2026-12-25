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

/** The K of the logo, "field paths": a field plot on the left, then grain, leaf and water between two paths. */
const K = [
  { part: "field", at: "1.3333 1.3333", d: "M0 3.4667C0 1.1556 1.1556 0 3.4667 0L5.8667 0C6.5778 0 6.9333.3556 6.9333 1.0667L6.9333 28.2667C6.9333 28.9778 6.5778 29.3333 5.8667 29.3333L3.4667 29.3333C1.1556 29.3333 0 28.1778 0 25.8667Z" },
  { part: "grain", at: "11.9333 1.3333", d: "M0 1.0667C0 .3556.3556 0 1.0667 0L14.7333 0C15.7111 0 15.8.2822 15 .8467L.8733 10.7867C.2911 11.1956 0 11.0444 0 10.3333Z" },
  { part: "leaf", at: "13.5 4.1035", d: "M15.7533.3698C16.6956-.3013 17.1667-.059 17.1667 1.0965L17.1667 22.6965C17.1667 23.8521 16.6956 24.0943 15.7533 23.4232L.4333 12.5165C-.1444 12.1032-.1444 11.6898.4333 11.2765Z" },
  { part: "water", at: "11.9333 19.6561", d: "M0 .6772C0-.0339.2911-.185.8733.2239L15 10.1639C15.8 10.7284 15.7111 11.0106 14.7333 11.0106L1.0667 11.0106C.3556 11.0106 0 10.655 0 9.9439Z" },
] as const;
const K_FILL = {
  plain: { field: "var(--k-logo-field)", grain: "var(--k-logo-grain)", leaf: "var(--k-logo-leaf)", water: "var(--k-logo-water)" },
  deep: { field: "var(--k-logo-field-deep)", grain: "var(--k-logo-grain)", leaf: "var(--k-logo-leaf-deep)", water: "var(--k-logo-water-deep)" },
};

/** The KrishiNexus mark alone. `onGreen` is the version for dark green grounds. */
export function Mark({ onGreen = false, className = "size-8" }: { onGreen?: boolean; className?: string }) {
  const fill = K_FILL[onGreen ? "deep" : "plain"];
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} aria-hidden>
      {K.map((k) => <path key={k.part} transform={`translate(${k.at})`} d={k.d} fill={fill[k.part]} />)}
    </svg>
  );
}

/** `onGreen` is the light variant for the brand-green rail and bar. `compact` drops the name on the narrowest phones. */
export function Wordmark({ onGreen = false, compact = false }: { onGreen?: boolean; compact?: boolean }) {
  const lang = useAppState((s) => s.lang);
  const [name, os] = lang === "bn" ? ["কৃষিনেক্সাস", "ওএস"] : ["KrishiNexus", "OS"];
  return (
    <Link to="/" className={cn("flex min-h-11 shrink-0 items-center gap-2.5 no-underline", onGreen ? "text-white" : "text-k-ink")} aria-label="KrishiNexus OS, overview">
      <Mark onGreen={onGreen} />
      <span className={cn("text-xl font-bold tracking-tight whitespace-nowrap", compact && "max-[22.5rem]:hidden")}>{name} <span className={cn("font-normal max-[22.5rem]:hidden", onGreen ? "text-emerald-100" : "text-k-brand")}>{os}</span></span>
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

/** The workspace's language, Online/Offline demo switch, connection and account action: "rail" on its green rail, "sheet"
 *  stacked in a phone sheet. The public header has its own controls (Navbar.tsx). */
export function AccountControls({ layout }: { layout: "rail" | "sheet" }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const offline = useAppState((s) => s.offlineMode);
  const user = useAppState((s) => s.user);
  const rail = layout === "rail";
  // On green the grey option text vanishes: the track goes dark, the chosen chip stays white, the others turn white.
  const seg = rail ? "w-full border-white/30 bg-black/20 [&>button]:min-h-11 [&>button]:flex-1 [&>button[aria-checked=false]]:text-white"
    : "w-full [&>button]:min-h-11 [&>button]:flex-1";
  return (
    <div className={"grid gap-3"}>
      <Segmented label={c.language} value={lang} onChange={(value) => setState({ lang: value })} className={seg}
        options={[{ value: "bn", label: <span lang="bn">বাং</span> }, { value: "en", label: "EN" }]} />
      <Segmented label={c.network} value={offline ? "offline" : "online"} onChange={(value) => setState({ offlineMode: value === "offline" })}
        className={cn(seg, offline && !rail && "bg-amber-100")}
        options={[
          { value: "online", title: c.online, label: <><Wifi className="size-3.5" aria-hidden /><span>{c.online}</span></> },
          { value: "offline", title: `${c.offline}: ${c.offlineHint}`, label: <><WifiOff className="size-3.5" aria-hidden /><span>{c.offline}</span></> },
        ]} />
      <Connection onGreen={rail} />
      {user ? (
        <>
          <div className="min-w-0">
            <p className={cn("m-0 truncate text-sm font-semibold", rail ? "text-white" : "text-ink")}>{user.name}</p>
            <p className={cn("m-0 text-xs break-words", rail ? "text-emerald-50" : "text-muted")}>
              {ROLE_LABEL[lang][user.role]}{user.district ? ` · ${user.district}` : ""} · <span className="font-mono">{user.user_id}</span>
            </p>
          </div>
          <Button variant="ghost" title={user.name} onClick={() => { logout(); navigate("/"); }}
            className={cn(rail && "border-white/40 bg-transparent text-white hover:bg-white/10")}>
            <LogOut className="size-4" aria-hidden /> {c.logout}
          </Button>
        </>
      ) : (
        <Link to="/login" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-ink no-underline hover:bg-slate-50 sm:min-h-10">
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
