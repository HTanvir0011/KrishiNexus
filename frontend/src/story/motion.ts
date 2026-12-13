import { useEffect, type RefObject } from "react";

/* The overview's motion: eased wheel scrolling (the page glides to where the wheel sends it) and sections that rise
   into view once. Both stand down when the visitor asks for reduced motion; the glide also stands down on touch screens. */

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True when the wheel event belongs to an element that scrolls on its own (a code block, a list, a map). */
function ownsScroll(target: EventTarget | null, dy: number): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== document.documentElement; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 1) {
      if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
    }
  }
  return false;
}

/** Wheel steps ease toward their target instead of jumping. Keyboard, scrollbar, anchors and touch stay native: a key
 *  press or a mouse press ends the glide where the page is. */
export function useSmoothScroll(): void {
  useEffect(() => {
    if (reduced() || window.matchMedia("(pointer: coarse)").matches) return;
    let target = window.scrollY;
    let frame = 0;
    let gliding = false;
    const max = () => document.documentElement.scrollHeight - window.innerHeight;
    const step = () => {
      const y = window.scrollY;
      const next = y + (target - y) * 0.1;
      if (Math.abs(target - next) < 0.5) {
        window.scrollTo(0, target);
        gliding = false;
        return;
      }
      window.scrollTo(0, next);
      frame = requestAnimationFrame(step);
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || ownsScroll(e.target, e.deltaY)) return;
      e.preventDefault();
      if (!gliding) target = window.scrollY;
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      target = Math.max(0, Math.min(max(), target + e.deltaY * unit));
      if (!gliding) {
        gliding = true;
        frame = requestAnimationFrame(step);
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      gliding = false;
    };
    // The page's own scroll-behavior: smooth would fight the glide frame by frame.
    const html = document.documentElement;
    const before = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", stop);
    window.addEventListener("mousedown", stop);
    return () => {
      stop();
      html.style.scrollBehavior = before;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("mousedown", stop);
    };
  }, []);
}

/** Everything marked .reveal inside the page fades up once when it enters the view; children of .reveal-group follow
 *  one another (index.css staggers them by --i). Without motion everything is simply shown. */
export function useReveal(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.querySelectorAll<HTMLElement>(".reveal-group").forEach((g) =>
      [...g.children].forEach((child, i) => (child as HTMLElement).style.setProperty("--i", String(Math.min(i, 6)))));
    let pending = [...el.querySelectorAll<HTMLElement>(".reveal, .reveal-group > *")];
    if (reduced()) return;
    el.classList.add("motion");
    // A position check, not an IntersectionObserver: anything whose top has passed 92% of the view is shown, so a jump
    // (End key, an anchor, a fast fling) that skips an element between frames still shows it.
    // A short timer, not requestAnimationFrame: a background tab pauses frames, and a position test needs none.
    let timer = 0;
    const check = () => {
      timer = 0;
      const line = window.innerHeight * 0.92;
      pending = pending.filter((item) => {
        if (item.getBoundingClientRect().top > line) return true;
        item.classList.add("in");
        return false;
      });
      if (!pending.length) window.removeEventListener("scroll", onScroll);
    };
    const onScroll = () => {
      if (!timer) timer = window.setTimeout(check, 60);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    check();
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      el.classList.remove("motion");
    };
  }, [root]);
}
