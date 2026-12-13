import { ChevronDown, Download, Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import site from "../data/site.json";
import { useCopy } from "../lib/i18n";
import { cn } from "../lib/format";
import { homeOf } from "../lib/roles";
import { Link, routeOf, useLocation } from "../lib/router";
import { useAppState } from "../state/store";
import { AccountControls, Sheet, Wordmark } from "./AccountControls";
import { Button } from "./ui";

const COPY = {
  en: {
    guide: "User guide", docs: "Whitepaper", team: "Team", pages: "Explore", workspace: "My workspace", menu: "Menu", main: "Main",
    quick: "Quick links", live: "Live workspace", app: "Android app", latest: "Latest",
    news: "Showcase on 26 December 2026 at Daffodil International University",
  },
  bn: {
    guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", team: "দল", pages: "ঘুরে দেখুন", workspace: "আমার কাজের জায়গা", menu: "মেনু", main: "প্রধান",
    quick: "দ্রুত লিংক", live: "লাইভ ওয়ার্কস্পেস", app: "অ্যান্ড্রয়েড অ্যাপ", latest: "সর্বশেষ",
    news: "প্রদর্শনী ২৬ ডিসেম্বর ২০২৬, ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি",
  },
};
const STRIP_LINK = "inline-flex min-h-10 items-center gap-1.5 font-medium text-white no-underline hover:text-[#bdec3c] hover:underline";

/** The public navigation: wordmark on the left; on the right an Explore dropdown with the three page links, then the account
 *  controls. Below lg the links and controls move into a Menu sheet (md would overflow with the Bangla labels). The workspace (/os, /admin) has its own shell, so App.tsx skips this for a signed-in account there. */
export function Navbar() {
  const c = useCopy(COPY);
  const route = routeOf(useLocation());
  const lang = useAppState((s) => s.lang);
  const user = useAppState((s) => s.user);
  const [menu, setMenu] = useState(false);
  const [pages, setPages] = useState(false);
  const pagesRef = useRef<HTMLDivElement>(null);
  const pagesButton = useRef<HTMLButtonElement>(null);
  // The dropdown closes on a click or focus outside it, on Escape (focus back on the button), and when a link is followed.
  useEffect(() => {
    if (!pages) return;
    const outside = (e: Event) => { if (!pagesRef.current?.contains(e.target as Node)) setPages(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setPages(false); pagesButton.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [pages]);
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
    ? <a key={link.to} href={link.to} onClick={() => setPages(false)} className={linkClass(false, sheet)}>{link.label}</a>
    : <Link key={link.to} to={link.to} onClick={() => setPages(false)} aria-current={link.current ? "page" : undefined} className={linkClass(link.current, sheet)}>{link.label}</Link>);
  const workspace = user && (
    <Link to={homeOf(user.role)} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-3.5 text-sm font-semibold text-white no-underline hover:bg-emerald-800 lg:min-h-10">
      {c.workspace}
    </Link>
  );

  return (
    <>
    {/* Every public page: a deep-teal strip with the one real piece of news and two quick links. It scrolls away; the
        bar below stays. */}
      <div className="on-brand bg-[#073d3d] text-emerald-50 print:hidden">
        <div className="mx-auto flex min-h-11 max-w-[105rem] items-center gap-6 px-4 text-sm sm:px-6">
          <p className="m-0 hidden min-w-0 flex-1 items-center gap-3 md:flex">
            <span className="shrink-0 rounded-full bg-[#f0f2dd] px-3 py-1 text-xs font-semibold text-[#073d3d]">{c.latest}</span>
            <span className="truncate text-emerald-50/90">{c.news}</span>
          </p>
          <nav aria-label={c.quick} className="ml-auto flex shrink-0 items-center gap-5">
            <Link to="/os" className={STRIP_LINK}>{c.live}</Link>
            <a href={site.apk} className={STRIP_LINK}><Download className="size-3.5" aria-hidden /> {c.app}</a>
          </nav>
        </div>
      </div>
    <header className="sticky top-0 z-40 h-[var(--nav-h)] border-b border-line bg-white print:hidden">
      <div className="mx-auto flex h-full max-w-[105rem] items-center gap-4 px-4 sm:px-6">
        <Wordmark />
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <div ref={pagesRef} className="relative">
            <button ref={pagesButton} type="button" aria-expanded={pages} aria-controls={pages ? "nav-pages" : undefined} onClick={() => setPages((v) => !v)}
              className={cn("flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors",
                links.some((l) => l.current) || pages ? "bg-emerald-50 text-brand" : "text-slate-700 hover:bg-slate-100")}>
              {c.pages} <ChevronDown className={cn("size-4 transition-transform", pages && "rotate-180")} aria-hidden />
            </button>
            {pages && (
              <nav id="nav-pages" aria-label={c.main} className="absolute top-full right-0 z-50 mt-2 grid w-56 gap-1 rounded-xl border border-line bg-white p-1.5 shadow-lg">
                {nav(true)}
              </nav>
            )}
          </div>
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
    </>
  );
}
