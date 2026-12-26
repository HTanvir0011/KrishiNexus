import { cn } from "../lib/format";
import { WRAP } from "./parts";

/** The top of the guide and the whitepaper: the title on the page, cut into the corner of one broad photo, as on the
 *  overview. The photo is a name in public/photos (see CREDITS.txt). */
export function Hero({ id, title, lede, photo, focus = "object-center" }: { id: string; title: string; lede: string; photo: string; focus?: string }) {
  return (
    <section aria-labelledby={id} className={cn(WRAP, "page-hero print:w-full")}>
      <div className="relative wide:h-[clamp(22rem,52svh,34rem)]">
        <img src={`/photos/${photo}.webp`} alt="" fetchPriority="high" draggable={false}
          className={cn("k-photo absolute inset-px h-[calc(100%-2px)] w-[calc(100%-2px)] rounded-[var(--r)] object-cover max-wide:hidden print:hidden", focus)} />
        <div className="relative bg-k-page pt-6 pb-5 wide:w-fit wide:max-w-[56rem] wide:rounded-br-[var(--r)] wide:pt-4 wide:pr-10 wide:pb-6">
          <h1 id={id} className="hero-in t-h2 m-0 text-balance">{title}</h1>
          <p className="hero-in t-lead m-0 mt-3 max-w-[44rem] text-pretty text-k-muted [animation-delay:80ms]">{lede}</p>
          <span aria-hidden className="cut-tl top-0 left-full max-wide:hidden print:hidden" />
          <span aria-hidden className="cut-tl top-full left-0 max-wide:hidden print:hidden" />
        </div>
        <img src={`/photos/${photo}.webp`} alt="" draggable={false}
          className={cn("k-photo block h-44 w-full rounded-[var(--r)] object-cover sm:h-72 wide:hidden print:hidden", focus)} />
      </div>
    </section>
  );
}
