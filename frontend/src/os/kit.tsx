import { ArrowLeft, Check, ChevronRight, CircleAlert, CircleCheck, CircleX, LoaderCircle, Truck, Volume2, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { Spinner } from "../components/ui";
import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link, useLocation } from "../lib/router";
import { speak } from "../lib/speech";
import { getState, useAppState } from "../state/store";
import { Doodle } from "../story/Doodles";
import { LimeButton } from "../story/parts";

/* The workspace's shared pieces, as drawn on the Figma page "Workspace". A list on the left and one item on the right from
   1024 px; below that the list is one page and the item another, with its buttons in a bar at the foot of the screen. */

const COPY = {
  en: { listen: "Listen to this page", noVoice: "This browser has no Bangla voice, and the online voice did not answer.", noVoiceEn: "This browser cannot read aloud.",
        getting: "Getting your list", gettingMore: "The server can take a minute to wake up.",
        failed: "We could not get your list", failedMore: "The server is not answering. It is tried again every few seconds.",
        unknown: "We do not know if that went through", unknownMore: "The connection broke before we got an answer. Check your list before you try again.",
        refused: "That was not done" },
  bn: { listen: "পাতাটি শুনুন", noVoice: "এই ব্রাউজারে বাংলা কণ্ঠ নেই, অনলাইন কণ্ঠও সাড়া দেয়নি।", noVoiceEn: "এই ব্রাউজার পড়ে শোনাতে পারে না।",
        getting: "আপনার তালিকা আনা হচ্ছে", gettingMore: "সার্ভার চালু হতে এক মিনিট লাগতে পারে।",
        failed: "আপনার তালিকা আনা গেল না", failedMore: "সার্ভার সাড়া দিচ্ছে না। কয়েক সেকেন্ড পরপর আবার চেষ্টা চলছে।",
        unknown: "কাজটি হয়েছে কি না জানা যায়নি", unknownMore: "উত্তর আসার আগেই সংযোগ কেটে গেছে। আবার চেষ্টা করার আগে তালিকাটি দেখে নিন।",
        refused: "কাজটি হয়নি" },
};

export type Tone = "success" | "warning" | "danger" | "info" | "plain";
const NOTE: Record<Tone, { box: string; icon: LucideIcon; ink: string }> = {
  success: { box: "bg-k-success-bg", icon: CircleCheck, ink: "text-k-ink" },
  warning: { box: "bg-k-warning-bg", icon: CircleAlert, ink: "text-k-ink" },
  danger: { box: "bg-k-danger-bg", icon: CircleAlert, ink: "text-k-danger" },
  info: { box: "bg-sky-50", icon: CircleAlert, ink: "text-k-ink" },
  plain: { box: "bg-k-soft", icon: CircleAlert, ink: "text-k-ink" },
};

/** The list beside the item. `open` is true when the address names an item: a phone then shows the item alone. */
export function Split({ list, open, children }: { list: ReactNode; open: boolean; children: ReactNode }) {
  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-8 max-lg:content-stretch lg:grid-cols-[minmax(0,11fr)_minmax(0,18.2fr)] lg:items-start">
      <div className={cn("grid grid-cols-[minmax(0,1fr)] content-start gap-6", open && "max-lg:hidden")}>{list}</div>
      <div className={cn("flex min-w-0 flex-col", !open && "max-lg:hidden")}>{children}</div>
    </div>
  );
}

/** A titled white card of rows. */
export function Group({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h2 className="t-h3 m-0">{title}</h2>}
      {note && <p className="t-small m-0 mt-1 text-k-muted">{note}</p>}
      <ul className={cn("m-0 grid list-none gap-0.5 rounded-[1.25rem] bg-k-card p-1.5", title && "mt-2.5")}>{children}</ul>
    </section>
  );
}

/** One line of a list. With no `to` and no `onClick` it only informs. */
export function Row({ to, onClick, icon: Icon, name, lines = [], value, unit, status, selected = false }: {
  to?: string; onClick?: () => void; icon: LucideIcon; name: ReactNode; lines?: ReactNode[]; value?: ReactNode; unit?: ReactNode; status?: ReactNode; selected?: boolean;
}) {
  const inner = (
    <>
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", selected ? "lg:bg-k-card/60 max-lg:bg-k-soft" : "bg-k-soft")}><Icon className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="t-body block font-semibold wrap-anywhere">{name}</span>
            {lines.map((line, i) => <span key={i} className="t-small block text-k-muted">{line}</span>)}
          </span>
          {value !== undefined && (
            <span className="max-w-[55%] shrink-0 text-right">
              <span className="t-body block font-semibold tabular-nums">{value}</span>
              {unit && <span className="t-small block text-k-muted">{unit}</span>}
            </span>
          )}
        </span>
        {status && <span className="mt-1.5 flex flex-wrap gap-1.5">{status}</span>}
      </span>
      {(to || onClick) && <ChevronRight aria-hidden className="size-5 shrink-0" />}
    </>
  );
  const look = cn("flex min-h-14 w-full items-center gap-3.5 rounded-[0.875rem] p-3.5 text-left text-k-ink no-underline transition-colors",
    selected ? "lg:bg-k-success-bg lg:outline-2 lg:-outline-offset-2 lg:outline-k-brand" : (to || onClick) && "hover:bg-k-soft");
  return (
    <li className="min-w-0">
      {to ? <Link to={to} aria-current={selected ? "true" : undefined} className={look}>{inner}</Link>
        : onClick ? <button type="button" onClick={onClick} className={look}>{inner}</button> : <div className={look}>{inner}</div>}
    </li>
  );
}

/** A state as an icon and a word on a tinted pill. */
export function Pill({ tone = "success", icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  const Icon = icon ?? NOTE[tone].icon;
  const look = { success: "bg-k-success-bg text-k-ink", warning: "bg-k-warning-bg text-k-warning", danger: "bg-k-danger-bg text-k-danger", info: "bg-sky-50 text-k-ink", plain: "bg-k-track text-k-ink" }[tone];
  return <span className={cn("t-small inline-flex min-h-7 items-center gap-2 rounded-full px-3 py-0.5 font-semibold", look)}><Icon className="size-4 shrink-0" aria-hidden />{children}</span>;
}

/** An outlined word such as "Estimate" or "Example". */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="t-small inline-flex shrink-0 items-center rounded-full border border-k-control px-3 text-k-ink">{children}</span>;
}

export function Note({ tone = "plain", icon, title, children, foot, busy = false, alert = false }: {
  tone?: Tone; icon?: LucideIcon; title: ReactNode; children?: ReactNode; foot?: ReactNode; busy?: boolean; alert?: boolean;
}) {
  const Icon = busy ? LoaderCircle : icon ?? NOTE[tone].icon;
  return (
    <div role={alert ? "alert" : busy ? "status" : undefined} className={cn("rounded-[0.875rem] p-4", NOTE[tone].box, NOTE[tone].ink)}>
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-0.5 size-5 shrink-0", tone === "warning" && "text-k-warning", busy && "animate-spin motion-reduce:animate-none")} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="t-body m-0 font-semibold">{title}</p>
          {children && <div className="t-small mt-0.5 grid gap-3">{children}</div>}
        </div>
      </div>
      {foot && <div className="mt-3 grid gap-2">{foot}</div>}
    </div>
  );
}

export function Loading() {
  const c = useCopy(COPY);
  return <Note busy title={c.getting}>{c.gettingMore}</Note>;
}
export function LoadFailed() {
  const c = useCopy(COPY);
  return <Note tone="danger" alert title={c.failed}>{c.failedMore}</Note>;
}

/** What went wrong with the last action. A lost connection is not a refusal: the server may have done it. */
export type Problem = { kind: "refused"; why: string } | { kind: "unknown" };
export function ProblemNote({ problem, title, children }: { problem: Problem | null; title?: string; children?: ReactNode }) {
  const c = useCopy(COPY);
  if (!problem) return null;
  return problem.kind === "unknown"
    ? <Note tone="warning" alert title={c.unknown}>{c.unknownMore}</Note>
    : <Note tone="danger" alert title={title ?? c.refused}>{children ?? problem.why}</Note>;
}

export function BackLink({ to, onClick, children, always = false }: { to?: string; onClick?: () => void; children: ReactNode; always?: boolean }) {
  const look = cn("t-body -ml-1 inline-flex min-h-11 items-center gap-2.5 self-start rounded-full px-1 font-semibold text-k-brand no-underline underline-offset-4 hover:underline", !always && "lg:hidden");
  const inner = <><ArrowLeft className="size-5" aria-hidden />{children}</>;
  return to ? <Link to={to} className={look}>{inner}</Link> : <button type="button" onClick={onClick} className={look}>{inner}</button>;
}

/**
 * One item, or one step of a job. From 1024 px it is a single white card; on a phone the title sits on the page and each
 * <Box> is its own card. `flat` keeps the title for screen readers when the first box says it larger. `step` marks a check or result page, whose back link also shows on a wide screen.
 */
export function Detail({ back, backTo, onBack, step = false, done = false, flat = false, title, sub, doodle, tag, above, children }: {
  back?: string; backTo?: string; onBack?: () => void; step?: boolean; done?: boolean; flat?: boolean; title: ReactNode; sub?: ReactNode;
  doodle?: "truck" | "store" | "plants" | "desk"; tag?: ReactNode; above?: ReactNode; children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const where = useLocation();
  const first = useRef(where);
  // A new item or step on a phone is a new page: its title takes focus, so a screen reader announces it.
  useEffect(() => {
    if (first.current === where) return;
    first.current = where;
    if (step || done || window.matchMedia("(max-width: 1023px)").matches) heading.current?.focus({ preventScroll: true });
  }, [where, step, done]);
  return (
    <article className="flex min-w-0 flex-1 flex-col gap-5 lg:gap-6 lg:rounded-3xl lg:bg-k-card lg:p-8">
      {back && <BackLink to={backTo} onClick={onBack} always={step}>{back}</BackLink>}
      {done && <span aria-hidden className="-mb-1 grid size-12 place-items-center rounded-full border-2 border-k-ink"><Check className="size-6" /></span>}
      {above}
      <header className={cn("flex items-start justify-between gap-5", flat && "sr-only")}>
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="t-h2 m-0 text-balance outline-hidden wrap-anywhere">{title}</h2>
          {sub && <p className="t-body m-0 mt-1 text-pretty text-k-muted">{sub}</p>}
        </div>
        {doodle && <Doodle name={doodle} className="w-22 text-k-ink/60 lg:w-32" />}
        {tag}
      </header>
      {children}
    </article>
  );
}

/** A white card on a phone; part of the one card on a wide screen. */
export function Box({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-5", className)}>
      {title && <div className="flex items-start justify-between gap-3"><h3 className="t-h3 m-0 min-w-0">{title}</h3>{aside}</div>}
      {children}
    </section>
  );
}

/** Label on the left, value on the right, a line above each row. */
export function Facts({ rows }: { rows: ([ReactNode, ReactNode] | false | null | undefined)[] }) {
  return (
    <dl className="m-0">
      {rows.filter((row): row is [ReactNode, ReactNode] => Boolean(row)).map(([label, value], i) => (
        <div key={i} className="t-body flex items-baseline justify-between gap-5 border-t border-k-line py-2.5 max-lg:first:border-t-0 max-lg:first:pt-0 max-lg:last:pb-0">
          <dt className="shrink-0 max-w-[55%] text-k-muted">{label}</dt>
          <dd className="m-0 min-w-0 text-right font-semibold tabular-nums wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The one big amount of a check page. */
export function Amount({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    <div>
      <p className="t-body m-0 text-k-muted">{label}</p>
      <p className="t-num m-0 tabular-nums">{value}</p>
      {note && <p className="t-small m-0 text-k-muted">{note}</p>}
    </div>
  );
}

export function Text({ children, strong = false, small = false }: { children: ReactNode; strong?: boolean; small?: boolean }) {
  return <p className={cn("m-0 max-w-[42rem] text-pretty", small ? "t-small text-k-muted" : "t-body", strong && "font-semibold")}>{children}</p>;
}

/** Someone's own words. */
export function Quote({ children }: { children: ReactNode }) {
  return <p className="voice t-voice-md m-0 text-pretty">{children}</p>;
}

/** A page's buttons: in the card on a wide screen, in a bar at the foot of the screen on a phone. */
export function Actions({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <div data-bar className="grid gap-2 max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:-mx-5 max-lg:mt-auto max-lg:border-t max-lg:border-k-line max-lg:bg-k-card max-lg:px-5 max-lg:pt-3.5 max-lg:pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] sm:max-lg:-mx-8 sm:max-lg:px-8">
      {note && <p className="t-body m-0">{note}</p>}
      <div className="grid gap-2 lg:flex lg:flex-wrap lg:items-center lg:gap-3">{children}</div>
    </div>
  );
}

/** The main action of a page. */
export function Main(props: Parameters<typeof LimeButton>[0]) {
  return <LimeButton {...props} className={cn("max-lg:w-full", props.className)} />;
}

const SECOND = "t-body inline-flex min-h-12 items-center justify-between gap-4 rounded-full border px-6 text-left font-semibold no-underline transition-colors disabled:opacity-60 max-lg:w-full";
/** Any other action: outlined, its icon at the right. `danger` is for deleting and cancelling. */
export function Second({ icon: Icon, children, to, href, onClick, danger = false, busy = false, disabled, type = "button", className }: {
  icon: LucideIcon; children: ReactNode; to?: string; href?: string; onClick?: () => void; danger?: boolean; busy?: boolean; disabled?: boolean; type?: "button" | "submit"; className?: string;
}) {
  const look = cn(SECOND, danger ? "border-k-danger text-k-danger hover:bg-k-danger-bg" : "border-k-control text-k-ink hover:bg-k-soft", className);
  const inner = <><span>{children}</span>{busy ? <Spinner /> : <Icon className="size-5 shrink-0" aria-hidden />}</>;
  return to ? <Link to={to} className={look}>{inner}</Link> : href ? <a href={href} className={look}>{inner}</a>
    : <button type={type} onClick={onClick} disabled={disabled || busy} className={look}>{inner}</button>;
}
export function NotYet({ to, children }: { to: string; children: ReactNode }) {
  return <Second icon={X} to={to}>{children}</Second>;
}

/** A quiet text action with an icon, before the words or (a chevron) after them. */
export function Quiet({ icon: Icon, to, onClick, danger = false, children, className, expanded }: {
  icon?: LucideIcon; to?: string; onClick?: () => void; danger?: boolean; children: ReactNode; className?: string; expanded?: boolean;
}) {
  const look = cn("t-body inline-flex min-h-11 items-center gap-2.5 self-start justify-self-start rounded-full text-left font-semibold no-underline underline-offset-4 hover:underline", danger ? "text-k-danger" : "text-k-brand", className);
  const inner = <>{Icon && <Icon className="size-5 shrink-0" aria-hidden />}<span>{children}</span>{!Icon && <ChevronRight className={cn("size-5 shrink-0 transition-transform", expanded && "rotate-90")} aria-hidden />}</>;
  return to ? <Link to={to} className={look}>{inner}</Link> : <button type="button" onClick={onClick} aria-expanded={expanded} className={look}>{inner}</button>;
}

/** Reads the page's own words aloud, in the page's language. */
export function Listen({ text, label }: { text: string; label?: string }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const play = async () => {
    setState("busy");
    const how = await speak(text, lang === "bn" ? "bn-BD" : "en-US", { online: !getState().offlineMode });
    setState(how === "none" ? "failed" : "idle");
  };
  return (
    <div className="grid justify-items-start gap-2">
      <Second icon={Volume2} busy={state === "busy"} onClick={() => void play()}>{label ?? c.listen}</Second>
      {state === "failed" && <p role="status" className="t-small m-0 text-k-muted">{lang === "bn" ? c.noVoice : c.noVoiceEn}</p>}
    </div>
  );
}

const INPUT = "t-body min-h-15 w-full min-w-0 rounded-[0.875rem] border bg-k-card px-4 text-k-ink tabular-nums placeholder:text-k-muted";
export function TextField({ label, hint, error, value, onChange, placeholder, inputMode, maxLength, long = false, rows = 3, type = "text", autoComplete = "off", lang }: {
  label: string; hint?: ReactNode; error?: ReactNode; value: string; onChange: (value: string) => void; placeholder?: string;
  inputMode?: "numeric" | "decimal" | "tel" | "text" | "search"; maxLength?: number; long?: boolean; rows?: number; type?: string; autoComplete?: string; lang?: string;
}) {
  const id = useId();
  const about = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const look = cn(INPUT, error ? "border-2 border-k-danger" : "border-k-control");
  return (
    <div className="grid min-w-0 content-start gap-2">
      <label htmlFor={id} className="t-small font-semibold">{label}</label>
      {hint && <p id={`${id}-hint`} className="t-small m-0 text-k-muted">{hint}</p>}
      {long
        ? <textarea id={id} rows={rows} value={value} lang={lang} maxLength={maxLength} placeholder={placeholder} aria-describedby={about} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value)} className={cn(look, "py-4")} />
        : <input id={id} type={type} value={value} lang={lang} maxLength={maxLength} inputMode={inputMode} autoComplete={autoComplete} placeholder={placeholder} aria-describedby={about} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value)} className={look} />}
      {error && <p id={`${id}-error`} role="alert" className="t-small m-0 flex items-start gap-2 text-k-danger"><CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p>}
    </div>
  );
}

function moveChoice(event: KeyboardEvent<HTMLElement>, count: number, at: number, choose: (index: number) => void) {
  const step = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = (Math.max(0, at) + step + count) % count;
  choose(next);
  event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
}

/** Pill choices; the chosen one is dark with a tick. */
export function Chips<T extends string>({ label, hint, error, value, options, onChange }: {
  label: string; hint?: ReactNode; error?: string; value: T | null; options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  const id = useId();
  const at = options.findIndex((o) => o.value === value);
  return (
    <div className="grid gap-2">
      <p id={id} className="t-small m-0 font-semibold">{label}</p>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-2" onKeyDown={(e) => moveChoice(e, options.length, at, (i) => onChange(options[i].value))}>
        {options.map((o, i) => (
          <button key={o.value} type="button" role="radio" aria-checked={i === at} tabIndex={i === at || (at < 0 && i === 0) ? 0 : -1} onClick={() => onChange(o.value)}
            className={cn("t-small inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold tabular-nums transition-colors",
              i === at ? "border-k-deep bg-k-deep text-k-on-deep" : "border-k-control text-k-ink hover:bg-k-soft")}>
            {i === at && <CircleCheck className="size-4" aria-hidden />}{o.label}
          </button>
        ))}
      </div>
      {hint && <p className="t-small m-0 text-k-muted">{hint}</p>}
      {error && <p role="alert" className="t-small m-0 flex items-start gap-2 text-k-danger"><CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p>}
    </div>
  );
}

/** Choices that need a line of explanation each. */
export function Choices<T extends string>({ label, hint, value, options, onChange }: {
  label: string; hint?: string; value: T | null; options: { value: T; title: string; detail: string }[]; onChange: (value: T) => void;
}) {
  const id = useId();
  const at = options.findIndex((o) => o.value === value);
  return (
    <section className="grid gap-2.5">
      <h3 id={id} className="t-h3 m-0">{label}</h3>
      {hint && <p className="t-small m-0 text-k-muted">{hint}</p>}
      <div role="radiogroup" aria-labelledby={id} className="grid gap-2.5" onKeyDown={(e) => moveChoice(e, options.length, at, (i) => onChange(options[i].value))}>
        {options.map((o, i) => (
          <button key={o.value} type="button" role="radio" aria-checked={i === at} tabIndex={i === at || (at < 0 && i === 0) ? 0 : -1} onClick={() => onChange(o.value)}
            className={cn("flex items-center gap-4 rounded-[0.875rem] border p-4 text-left text-k-ink transition-colors", i === at ? "border-k-brand bg-k-success-bg outline-1 outline-k-brand" : "border-k-control bg-k-card hover:bg-k-soft")}>
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-k-brand">{i === at && <span className="size-3 rounded-full bg-k-brand" />}</span>
            <span className="min-w-0"><span className="t-body block font-semibold">{o.title}</span><span className="t-small block text-k-muted">{o.detail}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Toggle({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className="grid h-11 w-16 shrink-0 place-items-center rounded-full disabled:opacity-50">
      <span className={cn("relative block h-8 w-14 rounded-full border-2 border-k-control transition-colors", on && "bg-k-control")}>
        <span className={cn("absolute top-1 left-1 size-5 rounded-full transition-transform duration-200", on ? "translate-x-6 bg-k-card" : "bg-k-control")} />
      </span>
    </button>
  );
}

/** The road of a sale: done steps are ticked, the current one carries its own icon. */
export function Steps({ steps, at, label, icon: Icon = Truck }: { steps: string[]; at: number; label: string; icon?: LucideIcon }) {
  const inset = `${50 / steps.length}%`;
  const last = steps.length - 1;
  return (
    <div className="relative">
      <span aria-hidden className="absolute top-3.5 h-0.5 bg-k-line" style={{ left: inset, right: inset }} />
      <span aria-hidden className="absolute top-3.5 h-0.5 origin-left bg-k-brand transition-transform duration-500" style={{ left: inset, right: inset, transform: `scaleX(${Math.max(0, at) / last})` }} />
      <ol aria-label={label} className="relative m-0 grid list-none p-0" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, i) => (
          <li key={step} aria-current={i === at ? "step" : undefined} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
            <span className={cn("grid size-7 place-items-center rounded-full border-2 border-k-brand", i <= at ? "bg-k-brand text-k-card" : "bg-k-card")}>
              {i < at || at === last ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i === at ? <Icon className="size-4" aria-hidden /> : null}
            </span>
            <span className={cn("t-small text-balance", i === at ? "font-semibold" : "text-k-muted")}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Rows shown a few at a time, the rest behind one button. */
export function useMore<T>(items: T[], first: number) {
  const [all, setAll] = useState(false);
  return { shown: all ? items : items.slice(0, first), hidden: !all && items.length > first, showAll: () => setAll(true) };
}
