import { Download } from "lucide-react";

import site from "../data/site.json";
import { bnDigits, cn } from "../lib/format";
import { useCopy } from "../lib/i18n";

const COPY = {
  en: {
    get: "Get the Android app",
    meta: `About ${site.apk_size_mb} MB · Android ${site.android_min} or newer`,
    older: "For older phones (32-bit)",
  },
  bn: {
    get: "অ্যান্ড্রয়েড অ্যাপ নিন",
    meta: `প্রায় ${bnDigits(site.apk_size_mb)} এমবি · অ্যান্ড্রয়েড ${bnDigits(site.android_min)} বা নতুন`,
    older: "পুরোনো ফোনের জন্য (৩২-বিট)",
  },
};

/** "Get the Android app": the APK from the latest GitHub release, with the 32-bit build for older phones beside it.
 *  `dark` is for the overview's teal panel: a lime pill and light text. */
export function AppDownload({ className, quiet = false, dark = false }: { className?: string; quiet?: boolean; dark?: boolean }) {
  const c = useCopy(COPY);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1", className)}>
      <a href={site.apk} className={cn("inline-flex min-h-11 items-center gap-2 px-4 text-base font-semibold no-underline transition-colors",
        dark ? "min-h-12 rounded-full bg-k-action px-6 text-k-on-action hover:bg-k-action-hover"
          : quiet ? "rounded-full border border-k-control px-5 text-ink hover:bg-slate-50" : "rounded-full bg-brand px-5 text-white hover:bg-emerald-800")}>
        <Download className="size-4" aria-hidden /> {c.get}
      </a>
      <span className={cn("flex flex-wrap items-center gap-x-2 text-xs", dark ? "text-k-on-deep-muted" : "text-slate-600")}>
        <span>{c.meta}</span>
        <a href={site.apk_armv7} className={cn("inline-flex min-h-11 items-center font-medium",
          dark ? "text-k-on-deep hover:text-k-action" : "text-brand hover:text-emerald-800")}>{c.older}</a>
      </span>
    </div>
  );
}
