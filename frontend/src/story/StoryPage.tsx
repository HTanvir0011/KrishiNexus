import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api } from "../api/client";
import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { AppPanel } from "./AppPanel";
import { AskBox } from "./AskBox";
import { RAHIM_SNAPSHOT, rahimFrom, runPreset, type RahimFacts } from "./data";
import { DemoSection } from "./DemoSection";
import { HaorCard } from "./HaorCard";
import { HeroSection } from "./HeroSection";
import { MoneySection } from "./MoneySection";
import { useReveal, useSmoothScroll } from "./motion";
import { Head, SECTION } from "./parts";
import { RAHIM } from "./presets";
import { QuotaCard } from "./QuotaCard";
import { RolesSection } from "./RolesSection";
import { RunSection } from "./RunSection";
import { TeamSection } from "./TeamSection";
import { useLive } from "./useLive";

const COPY = {
  en: { cold: "Cold stores and floods", toTop: "Back to top" },
  bn: { cold: "হিমাগার আর বন্যা", toTop: "উপরে ফিরে যান" },
};

/** Appears once the price band is behind the visitor, so it never sits on the Dhaka price. */
function BackToTop() {
  const c = useCopy(COPY);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setShown((document.getElementById("run-title")?.getBoundingClientRect().top ?? 1) < 0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button type="button" aria-label={c.toTop} title={c.toTop} tabIndex={shown ? 0 : -1} aria-hidden={!shown}
      onClick={() => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className={cn("fixed right-4 bottom-4 z-30 grid size-12 place-items-center rounded-full border border-k-line-deep bg-k-deep text-k-on-deep transition-[opacity,transform] duration-200 print:hidden",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}

/** The public overview, as drawn in the approved Figma page. */
export default function StoryPage() {
  const c = useCopy(COPY);
  const page = useRef<HTMLElement>(null);
  // Rahim's figures for the first screen, worked out when the page opens. The run section below starts empty and runs its own.
  const rahim = useLive<RahimFacts>("rahim", async () => (await runPreset(RAHIM.id, rahimFrom)).facts, () => RAHIM_SNAPSHOT);
  // The model servers sleep when idle: ask them to start now, so the first question does not wait for a cold start.
  useEffect(() => api.warm(), []);
  // A link to a section from another page: this page is a lazy chunk, so the browser's own jump ran before the id existed.
  useEffect(() => { const id = location.hash.slice(1); if (id) document.getElementById(id)?.scrollIntoView({ block: "start" }); }, []);
  useSmoothScroll();
  useReveal(page);

  return (
    <main id="main" ref={page} className="story overflow-x-clip">
      <HeroSection rahim={rahim} />
      <MoneySection rahim={rahim.data} />
      <RunSection />
      <section aria-labelledby="cold-title" className={SECTION}>
        <Head id="cold-title" title={c.cold} sketch="haor" />
        <div className="mt-8 grid items-stretch gap-6 lg:mt-10 lg:grid-cols-2">
          <QuotaCard />
          <HaorCard />
        </div>
      </section>
      <AskBox />
      <RolesSection />
      <DemoSection />
      <AppPanel />
      <TeamSection />
      <BackToTop />
    </main>
  );
}
