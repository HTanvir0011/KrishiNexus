import { Check, CircleAlert, CircleCheck, CloudOff, Eye, EyeOff, Hourglass, type LucideIcon } from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode, type Ref } from "react";

import { ApiError } from "../api/client";
import { describedBy, Spinner } from "../components/ui";
import FOOTER from "../data/footer.json";
import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import type { Lang } from "../state/store";
import { Doodle } from "../story/Doodles";
import { OUTLINE, WRAP } from "../story/parts";

/* The pieces the login and sign-up pages share, as drawn in the approved Figma page "Login and sign-up". */

/** The full-width outlined pill under a lime button: its icon sits at the right edge, like the lime one's. */
export const WIDE_OUTLINE = cn(OUTLINE, "w-full justify-between text-left");
/** An underlined-on-hover text button or link in the brand colour. */
export const TEXT_ACTION = "inline-flex min-h-11 items-center gap-2 font-semibold text-k-brand no-underline underline-offset-4 hover:underline";

const COPY = {
  en: { show: "Show password", hide: "Hide password" },
  bn: { show: "পাসওয়ার্ড দেখুন", hide: "পাসওয়ার্ড লুকান" },
};

type Tone = "info" | "warning" | "danger";
const TONE: Record<Tone, string> = {
  info: "bg-k-soft text-k-ink",
  warning: "bg-k-warning-bg text-k-warning",
  danger: "bg-k-danger-bg text-k-danger",
};
const NOTICE_ICON = { alert: CircleAlert, check: CircleCheck, wait: Hourglass, offline: CloudOff } satisfies Record<string, LucideIcon>;

export interface NoticeText {
  tone: Tone;
  icon: keyof typeof NOTICE_ICON | "busy";
  title: string;
  text: string;
}

/** What happened and what to do next, read out at once by a screen reader. */
export function Notice({ tone, icon, title, text, className }: NoticeText & { className?: string }) {
  const Icon = icon === "busy" ? null : NOTICE_ICON[icon];
  return (
    <div role={tone === "info" ? "status" : "alert"} className={cn("flex items-start gap-3 rounded-[0.875rem] p-4", TONE[tone], className)}>
      <span className="grid h-[1.625rem] shrink-0 place-items-center" aria-hidden>{Icon ? <Icon className="size-5" /> : <Spinner className="size-4.5" />}</span>
      <div className="min-w-0">
        <p className="t-body m-0 font-semibold">{title}</p>
        <p className="t-small m-0 mt-0.5">{text}</p>
      </div>
    </div>
  );
}

export function FieldError({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <p id={id} className={cn("t-small m-0 flex items-start gap-2 text-k-danger", className)}>
      <span className="grid h-[1.375rem] shrink-0 place-items-center" aria-hidden><CircleAlert className="size-4" /></span> {children}
    </p>
  );
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** A control inside the field's right edge. */
  end?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** Label, hint, field, then its error: the hint is read before typing, so it comes first. */
export function TextField({ id, label, hint, error, end, className, ...input }: FieldProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="t-small block font-semibold text-k-ink">{label}</label>
      {hint && <p id={`${id}-hint`} className="t-small m-0 mt-1.5 text-k-muted">{hint}</p>}
      <span className="relative mt-2 block">
        <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} {...input}
          className={cn("t-body block min-h-15 w-full min-w-0 rounded-[0.875rem] border bg-k-card px-4 text-k-ink tabular-nums", error ? "border-k-bad ring-1 ring-k-bad" : "border-k-control", end !== undefined && "pr-14", className)} />
        {end}
      </span>
      {error && <FieldError id={`${id}-error`} className="mt-2">{error}</FieldError>}
    </div>
  );
}

/** A password field with its own show and hide button. Pasting and password managers work as usual. */
export function PasswordField(props: Omit<FieldProps, "type" | "end">) {
  const c = useCopy(COPY);
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <TextField {...props} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} end={
      <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? c.hide : c.show} aria-controls={props.id}
        className="absolute inset-y-0 right-0 grid w-14 place-items-center rounded-r-[0.875rem] text-k-ink"><Icon className="size-6" aria-hidden /></button>
    } />
  );
}

/** A tick box whose whole row, words included, can be pressed. */
export function TickBox({ id, checked, onChange, error, children }: { id: string; checked: boolean; onChange: (on: boolean) => void; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="grid min-h-11 cursor-pointer grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-3 py-2">
        <span className="relative mt-px block size-6">
          <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { error })}
            className={cn("peer m-0 block size-6 cursor-pointer appearance-none rounded-md border-2 bg-k-card checked:border-k-brand checked:bg-k-brand", error ? "border-k-bad" : "border-k-control")} />
          <Check className="pointer-events-none absolute inset-0 m-auto hidden size-4.5 text-k-page peer-checked:block" strokeWidth={3} aria-hidden />
        </span>
        <span className="t-body text-k-ink">{children}</span>
      </label>
      {error && <FieldError id={`${id}-error`} className="mt-1">{error}</FieldError>}
    </div>
  );
}

/** The short footer: paddy grass on its ground, then the rights line. */
export function GrassFooter() {
  const c = useCopy(FOOTER);
  return (
    <footer className="mt-auto pt-14 lg:pt-16">
      <Doodle name="grass" className="w-full text-k-ink max-sm:aspect-auto! max-sm:h-12 max-sm:[-webkit-mask-size:cover] max-sm:[mask-size:cover]" />
      <div aria-hidden className="-mt-px h-4 bg-k-ink sm:h-6" />
      <div className="bg-k-ground py-4 sm:pb-8"><p className={cn(WRAP, "t-small text-center text-balance text-k-muted")}>{c.rights}</p></div>
    </footer>
  );
}

/** "30 seconds" up to a minute and a half, whole minutes (rounded up) after that. */
export function waitFor(seconds: number, lang: Lang): string {
  const long = seconds > 90;
  const n = long ? Math.ceil(seconds / 60) : Math.max(1, Math.ceil(seconds));
  if (lang === "bn") return `${num(n, lang)} ${long ? "মিনিট" : "সেকেন্ড"}`;
  return `${n} ${long ? "minutes" : n === 1 ? "second" : "seconds"}`;
}

export type Refusal = "wrong" | "needsPassword" | "locked" | "pending" | "off" | "duplicate" | "paused" | "limited" | "busy" | "down";

/**
 * Why the server said no. One status covers several cases, so its own English detail (backend/auth.py and
 * deploy/cloudrun/serve.py) tells them apart; that text is never shown, because the pages speak two languages.
 */
export function refusalOf(failure: unknown, sentPassword: boolean): Refusal {
  if (!(failure instanceof ApiError)) return "down";
  const says = (words: string) => failure.message.includes(words);
  switch (failure.status) {
    case 401: return sentPassword ? "wrong" : "needsPassword";
    case 403: return says("waiting for an admin") ? "pending" : "off";
    case 409: return "duplicate";
    case 422: return "wrong";
    case 429: return says("wrong passwords") ? "locked" : says("Sign-ups are paused") ? "paused" : "limited";
    case 503: return says("busy checking passwords") ? "busy" : "down";
    default: return "down";
  }
}

const REFUSED: Record<Refusal, Pick<NoticeText, "tone" | "icon">> = {
  wrong: { tone: "danger", icon: "alert" },
  needsPassword: { tone: "info", icon: "alert" },
  locked: { tone: "danger", icon: "alert" },
  pending: { tone: "info", icon: "wait" },
  off: { tone: "danger", icon: "alert" },
  duplicate: { tone: "danger", icon: "alert" },
  paused: { tone: "warning", icon: "wait" },
  limited: { tone: "warning", icon: "wait" },
  busy: { tone: "warning", icon: "offline" },
  down: { tone: "warning", icon: "offline" },
};

const REFUSED_COPY: Record<Lang, Record<Refusal, [title: string, text: (wait: string) => string]>> = {
  en: {
    wrong: ["Wrong account ID or password", () => "Check both and try again. Accounts are erased when the demo restarts. If yours is gone, create it again."],
    needsPassword: ["This account needs the admin password", () => "The ID is filled in. Enter the password."],
    locked: ["Too many wrong passwords", (wait) => `Try again in ${wait}.`],
    pending: ["This account is waiting for approval", () => "You can log in as soon as an admin approves it."],
    off: ["This account is turned off or does not exist", () => "Check the ID, or ask an admin."],
    duplicate: ["This national ID or phone already has an account", () => "Log in with that account instead, or ask an admin."],
    paused: ["Sign-ups are paused for a while", () => "Please try later. Your answers stay on this page."],
    limited: ["Too many tries from this connection", (wait) => `Try again in ${wait}.`],
    busy: ["The server is busy", () => "Try again in a few seconds."],
    down: ["The server did not answer", () => "It may still be waking up. Wait a minute, then press Log in again."],
  },
  bn: {
    wrong: ["অ্যাকাউন্ট আইডি বা পাসওয়ার্ড ভুল", () => "দুটিই দেখে আবার চেষ্টা করুন। ডেমো আবার চালু হলে অ্যাকাউন্ট মুছে যায়। মুছে গেলে আবার খুলুন।"],
    needsPassword: ["এই অ্যাকাউন্টে অ্যাডমিনের পাসওয়ার্ড লাগে", () => "আইডি লেখা আছে। পাসওয়ার্ড দিন।"],
    locked: ["অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে", (wait) => `${wait} পর আবার চেষ্টা করুন।`],
    pending: ["অ্যাকাউন্টটি অনুমোদনের অপেক্ষায় আছে", () => "অ্যাডমিন অনুমোদন দিলেই লগইন করতে পারবেন।"],
    off: ["অ্যাকাউন্টটি বন্ধ আছে বা নেই", () => "আইডি দেখে নিন, বা অ্যাডমিনকে জানান।"],
    duplicate: ["এই পরিচয়পত্র বা মোবাইল নম্বরে অ্যাকাউন্ট আছে", () => "সেই অ্যাকাউন্টে লগইন করুন, বা অ্যাডমিনকে জানান।"],
    paused: ["নতুন অ্যাকাউন্ট খোলা কিছুক্ষণের জন্য বন্ধ", () => "পরে আবার চেষ্টা করুন। আপনার লেখা এই পাতায় থাকবে।"],
    limited: ["এই সংযোগ থেকে অনেকবার চেষ্টা হয়েছে", (wait) => `${wait} পর আবার চেষ্টা করুন।`],
    busy: ["সার্ভার এখন ব্যস্ত", () => "কয়েক সেকেন্ড পর আবার চেষ্টা করুন।"],
    down: ["সার্ভার সাড়া দেয়নি", () => "হয়তো এখনও চালু হচ্ছে। এক মিনিট পর আবার লগইন চাপুন।"],
  },
};

/** The notice for a refusal, in the page's language. A 429 with no Retry-After is given a minute. */
export function refusalNotice(refusal: Refusal, waitS: number | undefined, lang: Lang): NoticeText {
  const [title, text] = REFUSED_COPY[lang][refusal];
  return { ...REFUSED[refusal], title, text: text(waitFor(waitS ?? 60, lang)) };
}
