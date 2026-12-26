import { Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";

import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useDark } from "../lib/theme";
import { setState, useAppState, type Lang, type Theme } from "../state/store";
import { Picker } from "../story/parts";

const COPY = {
  en: { language: "Language", theme: "Theme", light: "Light", dark: "Dark", device: "Same as device" },
  bn: { language: "ভাষা", theme: "থিম", light: "হালকা", dark: "গাঢ়", device: "ডিভাইস অনুযায়ী" },
};
export const LANGS: { value: Lang; label: string }[] = [{ value: "bn", label: "বাংলা" }, { value: "en", label: "English" }];
/** A quiet text control in a header. */
export const ITEM = "t-small inline-flex min-h-11 items-center gap-2 rounded-full px-3 max-[22.5rem]:gap-1 max-[22.5rem]:px-1.5 font-semibold whitespace-nowrap text-k-ink no-underline underline-offset-4 hover:underline";

export function useThemes(): { value: Theme; label: string }[] {
  const c = useCopy(COPY);
  return [{ value: "light", label: c.light }, { value: "dark", label: c.dark }, { value: "device", label: c.device }];
}

/** Closes an open menu on a press or a focus outside it, and on Escape (which gives focus back to its button). */
export function useDismiss(open: boolean, close: () => void, root: RefObject<HTMLElement | null>, button: RefObject<HTMLElement | null>) {
  const closer = useRef(close);
  closer.current = close;
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) closer.current(); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { closer.current(); button.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, root, button]);
}

/** Both languages side by side, for a desktop header; the chosen one is dark. */
export function LangSwitch({ className }: { className?: string }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  return (
    <div role="group" aria-label={c.language} className={cn("flex gap-1 rounded-full bg-k-track p-1", className)}>
      {LANGS.map((l) => (
        <button key={l.value} type="button" lang={l.value} aria-pressed={lang === l.value} onClick={() => setState({ lang: l.value })}
          className={cn("t-small min-h-11 rounded-full px-4 font-semibold", lang === l.value ? "bg-k-deep text-k-on-deep" : "text-k-ink hover:underline")}>{l.label}</button>
      ))}
    </div>
  );
}

/** Light, dark or the device's own setting, behind one button. Closes on a choice, a click outside and Escape. */
export function ThemeMenu({ className }: { className?: string }) {
  const c = useCopy(COPY);
  const theme = useAppState((s) => s.theme);
  const dark = useDark();
  const options = useThemes();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), root, button);
  return (
    <div ref={root} className={cn("relative", className)}>
      <button ref={button} type="button" aria-expanded={open} aria-controls={open ? "theme-menu" : undefined} onClick={() => setOpen((v) => !v)} className={ITEM}>
        {dark ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />} {c.theme}
      </button>
      {open && (
        <div id="theme-menu" role="group" aria-label={c.theme} className="absolute top-full right-0 z-50 mt-2 grid min-w-44 gap-1 rounded-[0.875rem] border border-k-line bg-k-card p-1.5 shadow-lg">
          {options.map((o) => (
            <button key={o.value} type="button" aria-pressed={theme === o.value} onClick={() => { setState({ theme: o.value }); setOpen(false); button.current?.focus(); }}
              className={cn("t-small min-h-11 rounded-[0.625rem] px-3 text-left whitespace-nowrap text-k-ink", theme === o.value ? "bg-k-track font-semibold" : "hover:bg-k-soft")}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Language and theme stacked in a phone sheet. */
export function PrefsPickers() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const theme = useAppState((s) => s.theme);
  return (
    <>
      <Picker label={c.language} value={lang} onChange={(value) => setState({ lang: value })} options={LANGS} />
      <div><p className="t-small m-0 mb-2 font-semibold">{c.theme}</p><Picker label={c.theme} value={theme} onChange={(value) => setState({ theme: value })} options={useThemes()} /></div>
    </>
  );
}
