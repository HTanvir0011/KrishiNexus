import { LogOut, Menu } from "lucide-react";
import { useState } from "react";

import { useCopy } from "../lib/i18n";
import { cn } from "../lib/format";
import { homeOf } from "../lib/roles";
import { Link, navigate, routeOf, useLocation } from "../lib/router";
import { logout, setState, useAppState, type Lang } from "../state/store";
import { WRAP } from "../story/parts";
import { Sheet, Wordmark } from "./AccountControls";
import { ITEM, LANGS, LangSwitch, PrefsPickers, ThemeMenu } from "./Prefs";

const COPY = {
  en: {
    guide: "User guide", docs: "Whitepaper", team: "Team", workspace: "My workspace", menu: "Menu", main: "Main", login: "Log in", create: "Create an account", logout: "Log out",
  },
  bn: {
    guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", team: "দল", workspace: "আমার কাজের জায়গা", menu: "মেনু", main: "প্রধান", login: "লগইন", create: "অ্যাকাউন্ট খুলুন", logout: "লগআউট",
  },
};
const PILL = "t-small inline-flex min-h-12 items-center justify-center rounded-full border border-k-control px-6 font-semibold whitespace-nowrap text-k-ink no-underline transition-colors hover:bg-k-soft";

/** The public header: the logo, three pages, language, theme and the account action. Below 70rem they move into a Menu
 *  sheet, with the other language kept one tap away. The workspace (/os, /admin) has its own shell, so App.tsx skips
 *  this for a signed-in account there. */
export function Navbar() {
  const c = useCopy(COPY);
  const route = routeOf(useLocation());
  const lang = useAppState((s) => s.lang);
  const user = useAppState((s) => s.user);
  const [menu, setMenu] = useState(false);
  const other: Lang = lang === "bn" ? "en" : "bn";
  // The bar shows on /os and /admin only while the login page stands in for them.
  const onLogin = route.page === "login" || route.page === "os" || route.page === "admin";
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
          <LangSwitch className="mx-3" />
          <ThemeMenu />
          <div className="ml-2 flex items-center gap-1">{account}</div>
        </div>
        <button type="button" lang={other} onClick={() => setState({ lang: other })} className={cn(ITEM, "ml-auto min-[70rem]:hidden")}>{LANGS.find((l) => l.value === other)?.label}</button>
        <button type="button" aria-haspopup="dialog" onClick={() => setMenu(true)} className={cn(ITEM, "-mr-3 max-[22.5rem]:-mr-1.5 min-[70rem]:hidden")}>{c.menu} <Menu className="size-5" aria-hidden /></button>
      </div>
      <Sheet open={menu} onClose={() => setMenu(false)} title={c.menu}>
        <nav aria-label={c.main} className="grid gap-1">{links(cn(ITEM, "px-0"))}</nav>
        <PrefsPickers />
        <div className="grid gap-2">{account}</div>
      </Sheet>
    </header>
  );
}
