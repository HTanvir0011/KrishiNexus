import { Download } from "lucide-react";
import type { ReactNode } from "react";

import { Mark } from "../components/AccountControls";
import site from "../data/site.json";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { useAppState } from "../state/store";
import { Doodle } from "./Doodles";

const COPY = {
  en: {
    name: "KrishiNexus OS", use: "Use it", read: "Read", agents: "The agents", tools: "Tool servers", showcase: "Showcase", appTitle: "Android app", appLine: "Same account as the website", login: "Log in", os: "Live workspace", team: "Team", guide: "User guide", docs: "Whitepaper", app: "Get the Android app", rights: "© 2026 KrishiNexus OS. Built in Bangladesh by Team Heat Wave.",
    lede: "Fair prices, cold storage and flood warnings for Bangladeshi smallholders, asked and answered in Bangla.",
    agentNames: { grader: "Optical grader", market: "Market agent", store: "Cold-chain agent", flood: "Flood and credit agent" },
    servers: { market: "Market and syndicate", cold: "Cold chain and storage", weather: "Weather and flood" },
    congress: "International AI Builders Congress 2026 · AgriSphere AI track, FarmMarket · Showcase on 26 December 2026 at Daffodil International University.",
  },
  bn: {
    name: "কৃষিনেক্সাস ওএস", use: "ব্যবহার করুন", read: "পড়ুন", agents: "এজেন্ট", tools: "টুল সার্ভার", showcase: "প্রদর্শনী", appTitle: "অ্যান্ড্রয়েড অ্যাপ", appLine: "ওয়েবসাইটের একই অ্যাকাউন্ট", login: "লগ ইন", os: "লাইভ ওয়ার্কস্পেস", team: "দল", guide: "ব্যবহার নির্দেশিকা", docs: "শ্বেতপত্র", app: "অ্যান্ড্রয়েড অ্যাপ নিন", rights: "© ২০২৬ কৃষিনেক্সাস ওএস। বাংলাদেশে তৈরি করেছে টিম হিট ওয়েভ।",
    lede: "ছোট কৃষকের জন্য ন্যায্য দাম, হিমাগার আর বন্যার আগাম খবর, প্রশ্ন ও উত্তর বাংলায়।",
    agentNames: { grader: "অপটিক্যাল গ্রেডার", market: "বাজার এজেন্ট", store: "কোল্ড-চেইন এজেন্ট", flood: "বন্যা ও ঋণ এজেন্ট" },
    servers: { market: "বাজার ও সিন্ডিকেট", cold: "কোল্ড চেইন ও হিমাগার", weather: "আবহাওয়া ও বন্যা" },
    congress: "ইন্টারন্যাশনাল এআই বিল্ডার্স কংগ্রেস ২০২৬ · এগ্রিস্ফিয়ার এআই ট্র্যাক, ফার্মমার্কেট · প্রদর্শনী ২৬ ডিসেম্বর ২০২৬, ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি।",
  },
};

const LINK = "inline-flex items-center gap-1 text-[15px] leading-[24px] text-white no-underline hover:text-[#bdec3c] hover:underline";

/** One footer column: a small uppercase heading over a list of links or lines. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="m-0 text-[16px] leading-[24px] font-bold tracking-[0.8px] text-white uppercase">{title}</h3>
      <ul className="m-0 mt-[12px] grid list-none gap-[9px] p-0 text-[15px] leading-[24px] text-white/90">{children}</ul>
    </section>
  );
}

/** The public footer on deep teal: the mark, name, what KrishiNexus does and the village line art standing on the grass
 *  at the left; six columns of links and facts at the right; then the grass and the rights line on sage. The agent and
 *  tool links point at their sections on the overview, so they work from every page. */
export function SiteFooter() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  return (
    <footer className="on-brand mt-10 bg-brand-deep text-white">
      <div className="grid gap-10 px-[5%] pt-[40px] min-[1200px]:grid-cols-8">
        <div className="flex min-w-0 flex-col min-[1200px]:col-span-3">
          <Mark onGreen className="size-[108px]" />
          <hr className="my-5 w-full max-w-[600px] border-0 border-t border-white/25" />
          <h2 className="m-0 text-[32px] leading-[1.375] font-bold! text-white sm:text-[44px]">{c.name}</h2>
          <p className="m-0 mt-[16px] max-w-[600px] text-[16px] leading-[24px] text-white">{c.lede}</p>
          <Doodle name="village" className="mt-10 w-full max-w-[600px] text-white/85 min-[1200px]:mt-auto" />
        </div>
        <div className="grid content-start gap-x-[28px] gap-y-[40px] pb-10 min-[500px]:grid-cols-2 min-[800px]:grid-cols-3 min-[1200px]:col-span-5 min-[1200px]:pb-[5vw]">
          <Group title={c.use}>
            <li><Link to="/os" className={LINK}>{c.os}</Link></li>
            <li><Link to="/login" className={LINK}>{c.login}</Link></li>
            <li><a href={site.apk} className={LINK}>{c.app}</a></li>
          </Group>
          <Group title={c.read}>
            <li><Link to="/docs" className={LINK}>{c.docs}</Link></li>
            <li><Link to="/guide" className={LINK}>{c.guide}</Link></li>
            {/* /team/ is a static page written at build time, so it is a normal link, not a client route. */}
            <li><a href={lang === "bn" ? "/team/bn/" : "/team/"} className={LINK}>{c.team}</a></li>
          </Group>
          <Group title={c.agents}>
            {Object.values(c.agentNames).map((name) => <li key={name}><a href="/#agents-title" className={LINK}>{name}</a></li>)}
          </Group>
          <Group title={c.tools}>
            {Object.values(c.servers).map((name) => <li key={name}><a href="/#tools-title" className={LINK}>{name}</a></li>)}
          </Group>
          <Group title={c.showcase}>
            {c.congress.split(" · ").map((line) => <li key={line}>{line.replace(/[.।]$/, "")}</li>)}
          </Group>
          <Group title={c.appTitle}>
            <li className="text-[12px] leading-[19.5px] text-white/85">{c.appLine}</li>
            <li>
              <a href={site.apk} className="mt-1 inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black px-3 py-2 text-[14px] font-semibold text-white no-underline hover:bg-black/80">
                <Download className="size-4" aria-hidden /> {c.app}
              </a>
            </li>
          </Group>
        </div>
      </div>
      {/* The sage page grows up into the teal as grass, and the rights line sits on it. */}
      <Doodle name="grass" className="-mt-3 w-full text-[#f0f2dd] max-sm:aspect-auto max-sm:h-10 max-sm:[-webkit-mask-size:cover] max-sm:[mask-size:cover]" />
      <p className="m-0 -mt-px bg-[#f0f2dd] px-4 py-5 text-center text-[13px] text-ink">{c.rights}</p>
    </footer>
  );
}
