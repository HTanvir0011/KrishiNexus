import type { ReactNode } from "react";

import { Mark } from "../components/AccountControls";
import COPY from "../data/footer.json";
import site from "../data/site.json";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { useAppState } from "../state/store";
import { Doodle } from "./Doodles";
import { WRAP } from "./parts";

// The words are in src/data/footer.json, which scripts/prerender.mjs also reads for the static pages.
const LINK = "inline-flex min-h-11 min-w-11 items-center text-k-on-deep no-underline underline-offset-4 hover:underline";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="t-body m-0 font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** The public footer: the mark and what KrishiNexus does over a village drawing, three short columns, then paddy grass
 *  growing out of the ground that carries the rights line. */
export function SiteFooter() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [name, os] = lang === "bn" ? ["কৃষিনেক্সাস", "ওএস"] : ["KrishiNexus", "OS"];
  return (
    <footer className="public-foot mt-16 bg-k-deep text-k-on-deep lg:mt-24 print:hidden">
      <div className={`${WRAP} grid grid-cols-2 gap-x-6 gap-y-8 pt-12 lg:grid-cols-[minmax(0,37.5rem)_repeat(3,minmax(0,1fr))] lg:gap-x-0 lg:pt-16`}>
        <div className="col-span-2 min-w-0 lg:col-span-1 lg:pr-10">
          <p className="m-0 flex items-center gap-2.5 text-xl font-bold tracking-tight"><Mark onGreen /> <span>{name} <span className="font-normal">{os}</span></span></p>
          <p className="t-body m-0 mt-4 text-pretty text-k-on-deep-muted">{c.lede}</p>
          <Doodle name="village" className="mt-6 w-full text-k-on-deep/75" />
        </div>
        <Group title={c.use}>
          <ul className="t-body m-0 mt-1 list-none p-0">
            <li><Link to="/os" className={LINK}>{c.os}</Link></li>
            <li><Link to="/login" className={LINK}>{c.login}</Link></li>
            <li><a href={site.apk} className={LINK}>{c.app}</a></li>
          </ul>
        </Group>
        <Group title={c.read}>
          <ul className="t-body m-0 mt-1 list-none p-0">
            <li><Link to={lang === "bn" ? "/guide/bn" : "/guide"} className={LINK}>{c.guide}</Link></li>
            <li><Link to="/docs" className={LINK}>{c.docs}</Link></li>
            <li><Link to="/docs#agents" className={LINK}>{c.agents}</Link></li>
            {/* /team/ is a static page written at build time, so it is a normal link, not a client route. */}
            <li><a href={lang === "bn" ? "/team/bn/" : "/team/"} className={LINK}>{c.team}</a></li>
          </ul>
        </Group>
        <div className="col-span-2 lg:col-span-1">
          <Group title={c.showcase}><p className="t-body m-0 mt-2 text-k-on-deep-muted">{c.event}</p></Group>
        </div>
      </div>
      <Doodle name="grass" className="mt-8 w-full text-k-ground max-sm:aspect-auto! max-sm:h-15 max-sm:[-webkit-mask-size:cover] max-sm:[mask-size:cover]" />
      <p className="t-small m-0 -mt-px bg-k-ground px-5 pt-6 pb-8 text-center text-k-ink">{c.rights}</p>
    </footer>
  );
}
