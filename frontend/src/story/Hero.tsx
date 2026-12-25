import { ArrowDown, ArrowUpRight, Download } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "../lib/format";
import { Link } from "../lib/router";

/** The banner: with more than one photo, the next slides in every 3 s (0.3 s slide), looping, no controls; one photo,
 *  or reduced motion, stays still. A copy of the first photo sits at the end so the loop keeps sliding left; on landing
 *  there it jumps back to the real first photo with the transition off for two frames. */
function Slides({ photos }: { photos: string[] }) {
  const [index, setIndex] = useState(0);
  const [snap, setSnap] = useState(false);
  useEffect(() => {
    if (photos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A hidden tab runs no transitions, so its transitionend never fires: skip the tick until the tab is back.
    const timer = window.setInterval(() => { if (!document.hidden) setIndex((n) => n + 1); }, 3300);
    return () => window.clearInterval(timer);
  }, [photos.length]);
  useEffect(() => {
    if (!snap) return;
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setSnap(false)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [snap]);
  const frames = photos.length > 1 ? [...photos, photos[0]] : photos;
  return (
    <div className="relative z-0 -mt-[128px] aspect-[5/4] overflow-hidden rounded-[12px] sm:aspect-[5/3] md:aspect-[20/9] xl:mt-0 min-[1440px]:aspect-[100/37]!">
      <div className={cn("flex h-full", !snap && "transition-transform duration-300 ease-out")}
        style={{ transform: `translateX(-${index * 100}%)` }}
        onTransitionEnd={() => { if (index >= photos.length) { setSnap(true); setIndex(0); } }}>
        {frames.map((name, n) => (
          <img key={n} src={`/photos/${name}.webp`} alt="" draggable={false} fetchPriority={n === 0 ? "high" : "auto"}
            className="block h-full w-full shrink-0 rounded-[12px] object-cover" />
        ))}
      </div>
    </div>
  );
}

function HeroAction({ to, label }: { to: string; label: string }) {
  const down = to.startsWith("#");
  const Icon = down ? ArrowDown : ArrowUpRight;
  const cls = "group inline-flex min-h-14 items-center gap-4 rounded-full bg-accent py-2 pr-2 pl-6 text-lg font-semibold text-on-accent no-underline transition-[background-color,transform] duration-150 hover:bg-accent/80 active:scale-[0.98] sm:gap-6 sm:pl-8";
  const inner = <>
    {label}
    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-on-accent text-accent transition-transform duration-200",
      down ? "group-hover:translate-y-0.5" : "group-hover:rotate-45")}>
      <Icon className="size-4" />
    </span>
  </>;
  return down ? <a href={to} className={cls}>{inner}</a> : <Link to={to} className={cls}>{inner}</Link>;
}

/** The page hero every public page opens with: a photo banner; the title, lede and an optional action sit in sage
 *  panels cut into its top-left corner, each join curved inward. From xl the panels lift 96px above the photo.
 *  Photos are names in public/photos (see CREDITS.txt: Gemini-generated illustrative scenes, haat-market from Unsplash). */
export function Hero({ id, title, lede, action, secondary, photos }: {
  id: string;
  title: string;
  lede: string;
  /** The one main action, on the accent fill. A "#id" jumps down this page. */
  action?: { to: string; label: string };
  /** A quiet text link under the main action: a file download. */
  secondary?: { href: string; label: string };
  photos: string[];
}) {
  return (
    <section aria-labelledby={id} className="mt-[44px] px-[5%] xl:my-[90px]">
      <div className="relative">
        <div className="relative z-[1] xl:absolute xl:top-0 xl:left-0 xl:-translate-y-[96px]">
          <div className="hero-curve relative inline-block max-w-[1100px] bg-[#f0f2dd] pt-[32px] pr-[32px] pb-[20px] xl:rounded-br-[40px] 2xl:pt-[40px]">
            <h1 id={id} className="hero-in m-0 mb-[12px] text-[32px] leading-[1.2] font-bold! tracking-normal text-[#073d3d] sm:text-[44px] xl:text-[56px]">{title}</h1>
            <p className="hero-in m-0 inline-block max-w-[900px] text-base leading-relaxed text-[#0b1a06] [animation-delay:120ms]">{lede}</p>
          </div>
          {action && (
            <div>
              <div className="hero-btn-curve hero-in relative inline-block rounded-br-[40px] bg-[#f0f2dd] pr-[20px] pb-[20px] [animation-delay:240ms]">
                <HeroAction {...action} />
                {secondary && (
                  <a href={secondary.href} className="mt-1 flex min-h-11 w-fit items-center gap-2 px-2 text-base font-medium text-brand underline decoration-1 hover:decoration-2">
                    <Download className="size-4" aria-hidden /> {secondary.label}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
        <Slides photos={photos} />
      </div>
    </section>
  );
}
