import { CircleCheck, CircleX, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";

import { useCopy } from "../../lib/i18n";
import { setState, useAppState, type AlertTone } from "../../state/store";

// Tone = icon shape + colour, never colour alone; amber text stays at 700.
const TONE: Record<AlertTone, { Icon: LucideIcon; color: string }> = {
  info: { Icon: Info, color: "text-sky-700" },
  success: { Icon: CircleCheck, color: "text-emerald-700" },
  warn: { Icon: TriangleAlert, color: "text-amber-700" },
  danger: { Icon: CircleX, color: "text-rose-600" },
};

const COPY = { en: { dismiss: "Dismiss" }, bn: { dismiss: "বন্ধ করুন" } };

export function Alerts() {
  const c = useCopy(COPY);
  const alerts = useAppState((s) => s.alerts);
  return (
    // Below 1024 px a page of the workspace may have its buttons in a bar at the foot, so toasts sit above it (and above the home indicator).
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2 max-lg:bottom-[calc(6rem_+_env(safe-area-inset-bottom))] print:hidden" aria-live="polite">
      {alerts.map((alert) => {
        const { Icon, color } = TONE[alert.tone];
        return (
        <div key={alert.id} className="pointer-events-auto animate-rise rounded-xl border border-line bg-white p-3 text-sm shadow-lift">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-2 font-semibold text-ink">
              <Icon className={`mt-0.5 size-4 shrink-0 ${color}`} aria-hidden />
              <span className="min-w-0">{alert.title}</span>
            </div>
            {/* A 44 px target, pulled into the toast's padding so the card barely grows. */}
            <button type="button" aria-label={c.dismiss} className="-m-2.5 grid size-11 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setState((s) => ({ alerts: s.alerts.filter((a) => a.id !== alert.id) }))}>
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
          {alert.detail && <div className="mt-1 pl-6 leading-relaxed text-muted">{alert.detail}</div>}
        </div>
        );
      })}
    </div>
  );
}
