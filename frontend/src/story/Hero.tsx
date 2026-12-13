import { ArrowUpRight } from "lucide-react";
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

/** The page hero every public page opens with: a photo banner; the title, lede and an optional action sit in sage
 *  panels cut into its top-left corner, each join curved inward. From xl the panels lift 96px above the photo.
 *  Photos are names in public/photos (see CREDITS.txt: Gemini-generated illustrative scenes, haat-market from Unsplash). */
export function Hero({ id, title, lede, action, photos }: {
  id: string;
  title: string;
  lede: string;
  action?: { to: string; label: string };
  photos: string[];
}) {
  return (
    <section aria-labelledby={id} className="mt-[44px] px-[5%] xl:my-[90px]">
      <div className="relative">
        <div className="relative z-[1] xl:absolute xl:top-0 xl:left-0 xl:-translate-y-[96px]">
          <div className="hero-curve relative inline-block max-w-[1100px] bg-[#f0f2dd] pt-[32px] pr-[32px] pb-[20px] xl:rounded-br-[40px] 2xl:pt-[40px]">
            <h1 id={id} className="hero-in m-0 mb-[12px] text-[32px] leading-[1.2] font-bold! tracking-normal text-[#073d3d] sm:text-[44px] xl:text-[56px]">{title}</h1>
            <p className="hero-in m-0 inline-block max-w-[900px] text-[16px] leading-[24px] text-[#0b1a06] [animation-delay:120ms]">{lede}</p>
          </div>
          {action && (
            <div>
              <div className="hero-btn-curve hero-in relative inline-block rounded-br-[40px] bg-[#f0f2dd] pr-[20px] pb-[20px] [animation-delay:240ms]">
                <Link to={action.to} className="group inline-flex items-center gap-[24px] rounded-full border border-[#96c0a4] py-[11px] pr-[12px] pl-[32px] text-[16px] leading-[24px] font-medium whitespace-nowrap text-[#073d3d] no-underline transition-colors hover:bg-white">
                  {action.label}
                  <span aria-hidden className="grid size-[40px] place-items-center rounded-full border border-[#96c0a4] transition-transform duration-200 group-hover:rotate-45">
                    <ArrowUpRight className="size-[16px]" />
                  </span>
                </Link>
              </div>
            </div>
          )}
        </div>
        <Slides photos={photos} />
      </div>
    </section>
  );
}
