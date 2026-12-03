import type { RiverSignal } from "../api/client";

/**
 * The river signal as one sentence, built from whichever figures the node sent (each is optional on the wire). It compares
 * the river with its own recent record only and names no danger level, because none is published for these points.
 */
export function riverLine(river: RiverSignal | null | undefined, lang: "en" | "bn"): string | null {
  if (!river) return null;
  const bn = lang === "bn";
  const num = (value: number, digits = 0) => value.toLocaleString(bn ? "bn-BD" : "en-IN", { maximumFractionDigits: digits });
  const unit = bn ? "ঘনমিটার/সেকেন্ড" : "m³/s";
  const { discharge_m3s: now, ratio_to_30d_median: ratio, trend_7d_pct: trend, forecast_peak_m3s: peak } = river;
  const parts: string[] = [];
  if (typeof now === "number") parts.push(bn ? `এখন ${num(now)} ${unit}` : `${num(now)} ${unit} now`);
  if (typeof ratio === "number") parts.push(bn ? `গত ৩০ দিনের মধ্যমার ${num(ratio, 1)} গুণ` : `${num(ratio, 1)}× its last-30-day median`);
  if (typeof trend === "number") {
    const pct = `${num(Math.abs(trend))}%`;
    parts.push(Math.round(trend) === 0 ? (bn ? "গত সপ্তাহের মতোই" : "level with last week")
      : bn ? `গত সপ্তাহের চেয়ে ${pct} ${trend > 0 ? "বেশি" : "কম"}` : `${trend > 0 ? "up" : "down"} ${pct} on last week`);
  }
  let ahead = "";
  if (typeof peak === "number") {
    const day = river.forecast_peak_date ? new Date(`${river.forecast_peak_date.slice(0, 10)}T00:00:00Z`) : null;
    const date = day && !Number.isNaN(day.getTime())
      ? day.toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
      : river.forecast_peak_date ?? null;
    ahead = bn ? `পূর্বাভাসে সর্বোচ্চ ${num(peak)} ${unit}${date ? ` (${date})` : ""}` : `forecast peak ${num(peak)} ${unit}${date ? ` on ${date}` : ""}`;
  }
  const body = [parts.join(", "), ahead].filter(Boolean).join("; ");
  if (!body) return null;
  // GloFAS is a hydrological model, not a gauge: every page that shows the line says so.
  return bn ? `মডেলে হিসাব করা নদীপ্রবাহ (GloFAS): ${body}।` : `Modelled river discharge (GloFAS): ${body}.`;
}
