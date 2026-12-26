import { ChevronDown, CircleCheck, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Spinner } from "../components/ui";
import { cn } from "../lib/format";
import { Doodle } from "./Doodles";

/* The overview's shared pieces, as drawn in the approved Figma page. Colours are the k-* names in index.css. */

/** The page column: 1200 px on a laptop, 84% of a wider screen, never closer than 20 px to the screen's edge. */
export const WRAP = "mx-auto w-[min(100%-2.5rem,75rem)] sm:w-[min(100%-4rem,75rem)] wide:w-[max(84%,min(100%-4rem,75rem))]";
export const SECTION = cn(WRAP, "pt-16 lg:pt-24");
export const CARD = "min-w-0 rounded-[1.125rem] border border-k-line bg-k-card p-5 sm:p-8";
export const FIELD = "flex min-h-13 w-full min-w-0 items-center gap-3 rounded-[0.875rem] border border-k-control bg-k-card pl-4 text-k-ink has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-k-ink";

/** A section's heading row: the title and one line on the left, a pen drawing on the right on wide screens. */
export function Head({ id, title, lede, sketch, deep = false }: {
  id: string; title: string; lede?: ReactNode; sketch?: "market" | "harvest" | "haor" | "sunrise"; deep?: boolean;
}) {
  return (
    <header className="reveal flex items-end justify-between gap-16">
      <div className="min-w-0 max-w-[41rem]">
        <h2 id={id} className="t-h2 m-0 text-balance">{title}</h2>
        {lede && <p className={cn("t-lead m-0 mt-3 text-pretty", deep ? "text-k-on-deep-muted" : "text-k-muted")}>{lede}</p>}
      </div>
      {sketch && <Doodle name={sketch} className={cn("w-[28.75rem] max-lg:hidden", deep ? "w-[30rem] text-k-on-deep/75" : "text-k-ink/60")} />}
    </header>
  );
}

const LIME = "group inline-flex min-h-14 items-center justify-between gap-3 rounded-full bg-k-action py-2 pr-2 pl-6 text-left text-k-on-action no-underline transition-colors hover:bg-k-action-hover active:bg-k-action-pressed disabled:cursor-progress t-button";

function Badge({ icon: Icon, busy = false }: { icon: LucideIcon; busy?: boolean }) {
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-k-on-action text-k-action">
      {busy ? <Spinner /> : <Icon className="size-5" />}
    </span>
  );
}

/** The lime button, for the one main action of a section: a link with `href`, else a button. */
export function LimeButton({ icon, children, className, href, busy, disabled, onClick, type = "button" }: {
  icon: LucideIcon; children: ReactNode; className?: string; href?: string; busy?: boolean; disabled?: boolean; onClick?: () => void; type?: "button" | "submit";
}) {
  const inner = <><span>{children}</span><Badge icon={icon} busy={busy} /></>;
  return href
    ? <a href={href} className={cn(LIME, className)}>{inner}</a>
    : <button type={type} onClick={onClick} disabled={busy || disabled} className={cn(LIME, "disabled:opacity-60", busy && "disabled:opacity-100", className)}>{inner}</button>;
}

/** The outlined pill, for a second action. */
export const OUTLINE = "inline-flex min-h-12 items-center justify-center gap-3 rounded-full border border-k-control px-6 text-k-ink no-underline transition-colors hover:bg-k-soft disabled:opacity-60 t-button";
/** A text link with an icon after it. */
export const TEXT_LINK = "inline-flex min-h-12 items-center gap-3 text-k-brand no-underline underline-offset-4 hover:underline t-button";

/** Two or three choices side by side; the chosen one is a white chip with a check. Arrow keys move the choice. */
export function Picker<T extends string>({ label, value, options, onChange, busy }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; busy?: T | null;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-[0.875rem] bg-k-track p-1"
      onKeyDown={(event) => {
        const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const at = (options.findIndex((o) => o.value === value) + step + options.length) % options.length;
        onChange(options[at].value);
        event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[at]?.focus();
      }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => onChange(o.value)}
            className={cn("t-small inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-[0.625rem] border px-2 text-center transition-colors",
              on ? "border-k-control bg-k-card font-semibold text-k-ink" : "border-transparent text-k-ink hover:bg-k-card/50")}>
            {busy === o.value ? <Spinner /> : on && <CircleCheck className="size-4 shrink-0" aria-hidden />} {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A select with its label inside the field. */
export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  return (
    <label className={cn(FIELD, "relative")}>
      <span className="t-small shrink-0 text-k-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="t-small min-h-12 min-w-0 flex-1 cursor-pointer appearance-none truncate border-0 bg-transparent pr-11 font-semibold text-k-ink outline-hidden">
        {options.map((o) => <option key={o.value} value={o.value} className="bg-k-card text-k-ink">{o.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 size-5" aria-hidden />
    </label>
  );
}

/** A 10 px track with its filled part. `from` moves the start, for one step of a longer line. */
export function Bar({ pct, from = 0, color, track = "bg-k-track", className }: { pct: number; from?: number; color: string; track?: string; className?: string }) {
  return (
    <div aria-hidden className={cn("relative h-2.5 overflow-hidden rounded-full", track, className)}>
      <div className={cn("absolute inset-y-0 rounded-full transition-[width] duration-300 ease-out", color)} style={{ left: `${from}%`, width: `${Math.max(0, Math.min(100 - from, pct))}%` }} />
    </div>
  );
}

/** A grey block where a figure is still on its way. */
export function Waiting({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block animate-pulse rounded-md bg-k-track align-middle", className)} />;
}
