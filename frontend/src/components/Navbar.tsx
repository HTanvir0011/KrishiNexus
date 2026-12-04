import { Menu } from "lucide-react";
import { useState } from "react";

import { useCopy } from "../lib/i18n";
import { cn } from "../lib/format";
import { homeOf } from "../lib/roles";
import { Link, routeOf, useLocation } from "../lib/router";
import { useAppState } from "../state/store";
import { AccountControls, Sheet, Wordmark } from "./AccountControls";
import { Button } from "./ui";

const COPY = {
  en: { guide: "User guide", docs: "Whitepaper", team: "Team", workspace: "My workspace", menu: "Menu", main: "Main" },
  bn: { guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", team: "দল", workspace: "আমার কাজের জায়গা", menu: "মেনু", main: "প্রধান" },
};

/** The public navigation: wordmark, three plain links and the account controls. Below lg the links and controls move into a Menu sheet
 *  (md would overflow with the Bangla labels). The workspace (/os, /admin) has its own shell, so App.tsx skips this for a signed-in account there. */
export function Navbar() {
  const c = useCopy(COPY);
  const route = routeOf(useLocation());
  const lang = useAppState((s) => s.lang);
  const user = useAppState((s) => s.user);
  const [menu, setMenu] = useState(false);
  const links = [
    { to: "/guide", label: c.guide, current: route.page === "guide" },
    { to: "/docs", label: c.docs, current: route.page === "docs" },
    // The team site is a separate static page, not a client route.
    { to: lang === "bn" ? "/team/bn/" : "/team/", label: c.team, current: false, plain: true },
  ];
  const linkClass = (current: boolean, sheet: boolean) => cn(
    "flex items-center rounded-xl px-3 text-sm font-medium no-underline transition-colors",
    sheet ? "min-h-11" : "min-h-10",
    current ? "bg-emerald-50 text-brand" : "text-slate-700 hover:bg-slate-100",
  );
  const nav = (sheet: boolean) => links.map((link) => link.plain
    ? <a key={link.to} href={link.to} className={linkClass(false, sheet)}>{link.label}</a>
    : <Link key={link.to} to={link.to} aria-current={link.current ? "page" : undefined} className={linkClass(link.current, sheet)}>{link.label}</Link>);
  const workspace = user && (
    <Link to={homeOf(user.role)} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-3.5 text-sm font-semibold text-white no-underline hover:bg-emerald-800 lg:min-h-10">
      {c.workspace}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-line bg-white print:hidden">
      <div className="mx-auto flex h-full max-w-[1440px] items-center gap-4 px-4 sm:px-6">
        <Wordmark />
        <nav aria-label={c.main} className="hidden items-center gap-1 lg:flex">{nav(false)}</nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <AccountControls layout="bar" />
          {workspace}
        </div>
        <Button variant="ghost" aria-haspopup="dialog" onClick={() => setMenu(true)} className="ml-auto lg:hidden"><Menu className="size-4" aria-hidden /> {c.menu}</Button>
      </div>
      <Sheet open={menu} onClose={() => setMenu(false)} title={c.menu}>
        <nav aria-label={c.main} className="grid gap-1">{nav(true)}</nav>
        {workspace}
        <AccountControls layout="sheet" />
      </Sheet>
    </header>
  );
}
