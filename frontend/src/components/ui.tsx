import { Circle, CircleAlert, CircleCheck, CircleX, Info, Radio, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode } from "react";

import { cn } from "../lib/format";

/** Semantic tones: emerald growth, amber action/quota, red = rose danger, sky cold chain/agents. */
export type Tone = "emerald" | "amber" | "red" | "sky" | "slate";

const TONE_ICON: Record<Tone, LucideIcon> = { emerald: CircleCheck, amber: TriangleAlert, red: CircleX, sky: Info, slate: Circle };

const BADGE_LIGHT: Record<Tone, string> = {
  emerald: "text-emerald-700",
  amber: "rounded-md bg-amber-50 px-1.5 py-0.5 text-amber-700",
  red: "rounded-md bg-rose-50 px-1.5 py-0.5 text-rose-600",
  sky: "text-sky-700",
  slate: "text-slate-600",
};

const BADGE_DARK: Record<Tone, string> = {
  emerald: "text-emerald-300", amber: "text-amber-300", red: "text-rose-300", sky: "text-sky-300", slate: "text-slate-300",
};

/** Status label: icon + word in the tone colour. Long text wraps. `icon={null}` drops the icon, and an icon among the
 *  children replaces it. */
export function Badge({ tone = "slate", dark = false, icon, className, children }: {
  tone?: Tone;
  /** Inside an obsidian well. */
  dark?: boolean;
  icon?: LucideIcon | null;
  className?: string;
  children: ReactNode;
}) {
  const Icon = icon === undefined ? TONE_ICON[tone] : icon;
  return (
    <span className={cn("inline-flex items-start gap-1 text-xs font-medium [&:has(>span>svg)>svg]:hidden", (dark ? BADGE_DARK : BADGE_LIGHT)[tone], className)}>
      {Icon && <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
      <span className="min-w-0 [&>svg]:mr-1 [&>svg]:inline-block [&>svg]:size-3.5 [&>svg]:align-[-0.2em]">{children}</span>
    </span>
  );
}

const CALLOUT_BG: Record<Tone, string> = {
  emerald: "bg-emerald-50", amber: "bg-amber-50", red: "bg-rose-50", sky: "bg-sky-50", slate: "bg-slate-50",
};
const CALLOUT_ICON: Record<Tone, string> = {
  emerald: "text-emerald-700", amber: "text-amber-700", red: "text-rose-700", sky: "text-sky-700", slate: "text-slate-700",
};

export function Callout({ tone = "sky", icon, title, children, className }: {
  tone?: Tone;
  icon?: LucideIcon;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <div className={cn("flex items-start gap-2.5 rounded-[0.875rem] px-3.5 py-3 text-sm text-slate-700", CALLOUT_BG[tone], className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", CALLOUT_ICON[tone])} aria-hidden />
      <div className="min-w-0">
        {title && <div className="font-semibold text-ink">{title}</div>}
        {children}
      </div>
    </div>
  );
}

export const INPUT = "min-h-12 w-full rounded-[0.875rem] border border-k-control bg-white px-3.5 text-base text-ink outline-hidden placeholder:text-slate-500 focus-visible:ring-[3px] focus-visible:ring-emerald-700 aria-invalid:border-rose-600";

export const describedBy = (id: string, { hint, error }: { hint?: ReactNode; error?: ReactNode }) => [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

/** Label, hint and error around one control; the caller sets `id` and `aria-describedby={describedBy(...)}` on the control. */
export function Field({ id, label, hint, error, children, className }: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="m-0 text-xs text-slate-600">{hint}</p>}
      {error && <p id={`${id}-error`} className="m-0 flex items-start gap-1 text-sm text-rose-600"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p>}
    </div>
  );
}

export function Panel({ title, icon, actions, well = false, className, bodyClassName, children }: {
  title?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  /** Obsidian telemetry well instead of a white card. */
  well?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn(well ? "well" : "surface", "flex min-h-0 min-w-0 flex-col", className)}>
      {(title || actions) && (
        <header className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 pb-3 sm:px-5", well && "border-b border-white/10")}>
          <h2 className={cn("m-0 flex min-w-0 items-center gap-2.5 text-xl font-semibold", well ? "text-slate-100" : "text-ink")}>
            {icon && <span className={cn("shrink-0", !well && "text-brand")}>{icon}</span>}
            <span className="min-w-0 text-balance">{title}</span>
          </h2>
          {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">{actions}</div>}
        </header>
      )}
      <div className={cn("min-h-0 flex-1 p-4 sm:px-5 sm:pb-5", (title || actions) && !well && "pt-1", bodyClassName)}>{children}</div>
    </section>
  );
}

const BUTTON_VARIANTS = {
  primary: "bg-brand text-white hover:bg-emerald-800",
  accent: "bg-accent text-on-accent hover:bg-k-action-hover",
  danger: "border border-rose-600 bg-transparent text-rose-600 hover:bg-rose-50",
  ghost: "border border-k-control bg-transparent text-ink hover:bg-slate-50",
  quiet: "text-brand hover:bg-emerald-50",
} as const;

export function Button({ variant = "ghost", className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof BUTTON_VARIANTS;
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold",
        // A press is acknowledged at once (100 ms) and released quicker than it arrived.
        "transition-[color,background-color,box-shadow,transform] duration-150 enabled:active:scale-[0.98] enabled:active:duration-100",
        "disabled:cursor-not-allowed disabled:opacity-50",
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

const VALUE_TONE: Record<Tone, string> = {
  emerald: "text-emerald-700", amber: "text-amber-700", red: "text-rose-600", sky: "text-sky-700", slate: "text-slate-900",
};

export function Stat({ label, value, hint, tone = "slate" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-sm text-slate-600">{label}</div>
      <div className={cn("num truncate text-2xl font-semibold leading-tight tabular-nums", VALUE_TONE[tone])}>{value}</div>
      {hint && <div className="line-clamp-2 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

const FILL: Record<Tone, string> = {
  emerald: "bg-emerald-600", amber: "bg-amber-500", red: "bg-rose-600", sky: "bg-sky-600", slate: "bg-slate-500",
};

export function ProgressBar({ value, max, tone = "emerald", className }: { value: number; max: number; tone?: Tone; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-200", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", FILL[tone])} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}

/** `label` is for a spinner that stands alone (a seat that shows nothing else yet); inside a button its text already says what is happening. */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  const ring = <span className={cn("inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
  return label ? <span role="status" className="inline-flex">{ring}<span className="sr-only">{label}</span></span> : ring;
}

/** Where a figure came from: the live MCP tool (with its round trip) or the dated cached snapshot. */
export function SourceChip({ status, tool, ms, className }: {
  status: "loading" | "live" | "cached";
  tool?: string;
  ms?: number | null;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-xs text-slate-500", className)}>
      <span className={cn("size-1.5 shrink-0 rounded-full",
        status === "live" ? "bg-emerald-600" : status === "cached" ? "bg-amber-500" : "bg-slate-400")} />
      <span className="shrink-0">{status === "live" ? "Live" : status === "cached" ? "Cached snapshot" : "Calling"}</span>
      {tool && <span className="truncate font-mono text-xs text-slate-600">{tool}</span>}
      {status === "live" && ms !== undefined && ms !== null && <span className="shrink-0 tabular-nums">{Math.round(ms)} ms</span>}
    </span>
  );
}

/** A small radio group drawn as a segmented control. */
export function Segmented<T extends string>({ value, options, onChange, label, className }: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  // WAI-ARIA radio group: only the checked radio is in the tab order; the arrow keys move the choice and the focus together.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const at = (options.findIndex((o) => o.value === value) + step + options.length) % options.length;
    onChange(options[at].value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[at]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={cn("inline-flex max-w-full rounded-full bg-slate-100 p-1", className)}>
      {options.map((option) => (
        <button key={option.value} type="button" role="radio" aria-checked={value === option.value} tabIndex={value === option.value ? 0 : -1}
          onClick={() => onChange(option.value)} title={option.title}
          className={cn("inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors max-sm:min-h-11 max-sm:min-w-11",
            value === option.value ? "bg-white font-semibold text-ink" : "text-slate-600 hover:text-slate-900")}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Live WebSocket indicator used by trace views. */
export function LiveDot({ status }: { status: "connecting" | "open" | "closed" }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium",
      status === "open" ? "text-emerald-400" : status === "connecting" ? "text-amber-300" : "text-rose-300")}>
      <Radio className="size-3" aria-hidden /> ws/agent-trace {status}
    </span>
  );
}
