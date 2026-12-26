import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link, useLocation } from "../lib/router";
import { useAppState } from "../state/store";

const COPY = { en: { close: "Close" }, bn: { close: "বন্ধ করুন" } };

/** The K of the logo, "field paths": a field plot on the left, then grain, leaf and water between two paths. */
const K = [
  { part: "field", at: "1.3333 1.3333", d: "M0 3.4667C0 1.1556 1.1556 0 3.4667 0L5.8667 0C6.5778 0 6.9333.3556 6.9333 1.0667L6.9333 28.2667C6.9333 28.9778 6.5778 29.3333 5.8667 29.3333L3.4667 29.3333C1.1556 29.3333 0 28.1778 0 25.8667Z" },
  { part: "grain", at: "11.9333 1.3333", d: "M0 1.0667C0 .3556.3556 0 1.0667 0L14.7333 0C15.7111 0 15.8.2822 15 .8467L.8733 10.7867C.2911 11.1956 0 11.0444 0 10.3333Z" },
  { part: "leaf", at: "13.5 4.1035", d: "M15.7533.3698C16.6956-.3013 17.1667-.059 17.1667 1.0965L17.1667 22.6965C17.1667 23.8521 16.6956 24.0943 15.7533 23.4232L.4333 12.5165C-.1444 12.1032-.1444 11.6898.4333 11.2765Z" },
  { part: "water", at: "11.9333 19.6561", d: "M0 .6772C0-.0339.2911-.185.8733.2239L15 10.1639C15.8 10.7284 15.7111 11.0106 14.7333 11.0106L1.0667 11.0106C.3556 11.0106 0 10.655 0 9.9439Z" },
] as const;
const K_FILL = {
  plain: { field: "var(--k-logo-field)", grain: "var(--k-logo-grain)", leaf: "var(--k-logo-leaf)", water: "var(--k-logo-water)" },
  deep: { field: "var(--k-logo-field-deep)", grain: "var(--k-logo-grain)", leaf: "var(--k-logo-leaf-deep)", water: "var(--k-logo-water-deep)" },
};

/** The KrishiNexus mark alone. `onGreen` is the version for dark green grounds. */
export function Mark({ onGreen = false, className = "size-8" }: { onGreen?: boolean; className?: string }) {
  const fill = K_FILL[onGreen ? "deep" : "plain"];
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} aria-hidden>
      {K.map((k) => <path key={k.part} transform={`translate(${k.at})`} d={k.d} fill={fill[k.part]} />)}
    </svg>
  );
}

/** The logo and the name. `onGreen` is for dark green grounds. `compact` drops the name on the narrowest phones; `markOnly` below 640 px. */
export function Wordmark({ onGreen = false, compact = false, markOnly = false }: { onGreen?: boolean; compact?: boolean; markOnly?: boolean }) {
  const lang = useAppState((s) => s.lang);
  const [name, os] = lang === "bn" ? ["কৃষিনেক্সাস", "ওএস"] : ["KrishiNexus", "OS"];
  return (
    <Link to="/" className={cn("flex min-h-11 shrink-0 items-center gap-2.5 no-underline", onGreen ? "text-k-on-deep" : "text-k-ink")} aria-label={lang === "bn" ? "কৃষিনেক্সাস ওএস, প্রথম পাতা" : "KrishiNexus OS, overview"}>
      <Mark onGreen={onGreen} className={markOnly ? "size-8 max-sm:size-9" : undefined} />
      <span className={cn("text-xl font-bold tracking-tight whitespace-nowrap", compact && "max-[22.5rem]:hidden", markOnly && "max-sm:hidden")}>{name} <span className={cn("font-normal max-[22.5rem]:hidden", onGreen ? "text-k-on-deep-muted" : "text-k-brand")}>{os}</span></span>
    </Link>
  );
}

/** A bottom sheet on the native modal dialog: focus moves in and stays in, Escape and a tap outside close it, focus returns to the opener. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const c = useCopy(COPY);
  const ref = useRef<HTMLDialogElement>(null);
  const where = useLocation();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);
  // A tap on a link inside moves to another page; the sheet must not stay over it.
  useEffect(() => {
    if (ref.current?.open) ref.current.close();
  }, [where]);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-[1.75rem] bg-k-card p-0 text-k-ink shadow-[0_-8px_24px_rgb(0_0_0/0.18)] backdrop:bg-black/40">
      <div className="grid gap-4 p-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={c.close} className="grid size-11 place-items-center rounded-xl text-k-ink hover:bg-k-soft"><X className="size-5" aria-hidden /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
