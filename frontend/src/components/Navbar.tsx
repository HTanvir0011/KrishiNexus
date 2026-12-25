import { LogOut, Menu, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useCopy } from "../lib/i18n";
import { cn } from "../lib/format";
import { homeOf } from "../lib/roles";
import { Link, navigate, routeOf, useLocation } from "../lib/router";
import { useDark } from "../lib/theme";
import { logout, setState, useAppState, type Lang, type Theme } from "../state/store";
import { Picker, WRAP } from "../story/parts";
import { Sheet, Wordmark } from "./AccountControls";

const COPY = {
  en: {
    guide: "User guide", docs: "Whitepaper", team: "Team", workspace: "My workspace", menu: "Menu", main: "Main", login: "Log in", create: "Create an account", logout: "Log out",
    language: "Language", theme: "Theme", light: "Light", dark: "Dark", device: "Same as device",
  },
  bn: {
    guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", team: "দল", workspace: "আমার কাজের জায়গা", menu: "মেনু", main: "প্রধান", login: "লগইন", create: "অ্যাকাউন্ট খুলুন", logout: "লগআউট",
    language: "ভাষা", theme: "থিম", light: "হালকা", dark: "গাঢ়", device: "ডিভাইস অনুযায়ী",
  },
};
const LANGS: { value: Lang; label: string }[] = [{ value: "bn", label: "বাংলা" }, { value: "en", label: "English" }];
const ITEM = "t-small inline-flex min-h-11 items-center gap-2 rounded-full px-3 max-[22.5rem]:gap-1 max-[22.5rem]:px-1.5 font-semibold whitespace-nowrap text-k-ink no-underline underline-offset-4 hover:underline";
const PILL = "t-small inline-flex min-h-12 items-center justify-center rounded-full border border-k-control px-6 font-semibold whitespace-nowrap text-k-ink no-underline transition-colors hover:bg-k-soft";

/** Light, dark or the device's own setting, behind one button. Closes on a choice, a click outside and Escape. */
function ThemeMenu({ label, options }: { label: string; options: { value: Theme; label: string }[] }) {
  const theme = useAppState((s) => s.theme);
  const dark = useDark();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls={open ? "theme-menu" : undefined} onClick={() => setOpen((v) => !v)} className={ITEM}>
        {dark ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />} {label}
      </button>
      {open && (
        <div id="theme-menu" role="group" aria-label={label} className="absolute top-full right-0 z-50 mt-2 grid min-w-44 gap-1 rounded-[0.875rem] border border-k-line bg-k-card p-1.5 shadow-lg">
          {options.map((o) => (
            <button key={o.value} type="button" aria-pressed={theme === o.value} onClick={() => { setState({ theme: o.value }); setOpen(false); button.current?.focus(); }}
              className={cn("t-small min-h-11 rounded-[0.625rem] px-3 text-left whitespace-nowrap text-k-ink", theme === o.value ? "bg-k-track font-semibold" : "hover:bg-k-soft")}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The public header: the logo, three pages, language, theme and the account action. Below 70rem they move into a Menu
 *  sheet, with the other language kept one tap away. The workspace (/os, /admin) has its own shell, so App.tsx skips
 *  this for a signed-in account there. */
export function Navbar() {
  const c = useCopy(COPY);
  const route = routeOf(useLocation());
  const lang = useAppState((s) => s.lang);
  const theme = useAppState((s) => s.theme);
  const user = useAppState((s) => s.user);
  const [menu, setMenu] = useState(false);
  const other: Lang = lang === "bn" ? "en" : "bn";
  const themes: { value: Theme; label: string }[] = [{ value: "light", label: c.light }, { value: "dark", label: c.dark }, { value: "device", label: c.device }];
  // The bar shows on /os and /admin only while the login page stands in for them.
  const onLogin = route.page === "login" || route.page === "os" || route.page === "admin";
  // The dark palette covers the overview, login and sign-up, so the choice is offered only where it does something.
  const themed = route.page === "story" || route.page === "signup" || onLogin;
  const links = (item: string) => (
    <>
      <Link to="/guide" aria-current={route.page === "guide" ? "page" : undefined} className={cn(item, route.page === "guide" && "text-k-brand underline")}>{c.guide}</Link>
      <Link to="/docs" aria-current={route.page === "docs" ? "page" : undefined} className={cn(item, route.page === "docs" && "text-k-brand underline")}>{c.docs}</Link>
      {/* The team site is a separate static page, not a client route. */}
      <a href={lang === "bn" ? "/team/bn/" : "/team/"} className={item}>{c.team}</a>
    </>
  );
  const account = user
    ? <>
        <Link to={homeOf(user.role)} className={PILL}>{c.workspace}</Link>
        <button type="button" title={user.name} onClick={() => { logout(); navigate("/"); }} className={ITEM}><LogOut className="size-5" aria-hidden /> {c.logout}</button>
      </>
    : onLogin ? <Link to="/signup" className={PILL}>{c.create}</Link> : <Link to="/login" className={PILL}>{c.login}</Link>;

  return (
    <header className="public-bar sticky top-0 z-40 h-[var(--nav-h)] bg-k-page text-k-ink print:hidden">
      <div className={cn(WRAP, "flex h-full items-center gap-1")}>
        <Wordmark />
        <div className="ml-auto hidden items-center gap-1 min-[70rem]:flex">
          <nav aria-label={c.main} className="flex items-center gap-1">{links(ITEM)}</nav>
          <div role="group" aria-label={c.language} className="mx-3 flex gap-1 rounded-full bg-k-track p-1">
            {LANGS.map((l) => (
              <button key={l.value} type="button" lang={l.value} aria-pressed={lang === l.value} onClick={() => setState({ lang: l.value })}
                className={cn("t-small min-h-10 rounded-full px-4 text-k-ink", lang === l.value ? "bg-k-card font-semibold" : "hover:underline")}>{l.label}</button>
            ))}
          </div>
          {themed && <ThemeMenu label={c.theme} options={themes} />}
          <div className="ml-2 flex items-center gap-1">{account}</div>
        </div>
        <button type="button" lang={other} onClick={() => setState({ lang: other })} className={cn(ITEM, "ml-auto min-[70rem]:hidden")}>{LANGS.find((l) => l.value === other)?.label}</button>
        <button type="button" aria-haspopup="dialog" onClick={() => setMenu(true)} className={cn(ITEM, "-mr-3 max-[22.5rem]:-mr-1.5 min-[70rem]:hidden")}>{c.menu} <Menu className="size-5" aria-hidden /></button>
      </div>
      <Sheet open={menu} onClose={() => setMenu(false)} title={c.menu}>
        <nav aria-label={c.main} className="grid gap-1">{links(cn(ITEM, "px-0"))}</nav>
        <Picker label={c.language} value={lang} onChange={(value) => setState({ lang: value })} options={LANGS} />
        {themed && <div><p className="t-small m-0 mb-2 font-semibold">{c.theme}</p><Picker label={c.theme} value={theme} onChange={(value) => setState({ theme: value })} options={themes} /></div>}
        <div className="grid gap-2">{account}</div>
      </Sheet>
    </header>
  );
}
