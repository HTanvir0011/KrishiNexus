import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { mcpCall } from "../api/client";
import { bnDigits, cn, latinDigits, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";
import { priceDate, RANGPUR_QUOTA_SNAPSHOT, SNAPSHOT_DATE, todayDate } from "./data";
import { CARD, FIELD, SelectField } from "./parts";
import { useLive } from "./useLive";
import { placeName } from "./words";

/** The parts of `query_cold_storage_quota` output this card renders. */
interface QuotaOut {
  facilities_found: number;
  total_open_smallholder_quota_mt: number;
  unallocated_tons: number;
  facilities: { total_capacity_mt: number; trader_quota_mt: number; owner_quota_mt: number; farmer_quota_mt: number; open_smallholder_quota_mt: number }[];
}

const DISTRICTS = ["Rangpur", "Bogura", "Munshiganj", "Thakurgaon"];
const MAX_TONNES = 2000;

const COPY = {
  en: {
    title: "Who holds the cold-storage space",
    sub: (d: string) => `${d}, BCSA plants within 60 km`,
    district: "District", need: "Co-op needs, tonnes",
    range: (max: string) => `Enter a number from 1 to ${max}.`,
    held: "held by traders and plant owners before a farmer arrives",
    note: (n: string, date: string) => `Modelled from demo data for ${n} stores, ${date}`,
    saved: (date: string) => `Saved figures from ${date}, because the server is not answering`,
    traders: "Traders", owners: "Plant owners", booked: "Farmers, booked", open: "Farmers, still open",
    fits: (t: string, open: string, n: string) => `A co-op that needs ${t} t would fit: ${open} t is still open to smallholders across ${n} stores.`,
    short: (t: string, open: string, gap: string) => `A co-op that needs ${t} t would not fit: only ${open} t is open to smallholders, ${gap} t short.`,
    loading: "Getting today’s cold-store space…",
    noServer: (d: string) => `The server is not answering, so ${d} cannot be shown now. Choose Rangpur to see the saved figures, or try again in a moment.`,
  },
  bn: {
    title: "হিমাগারের জায়গা কার দখলে",
    sub: (d: string) => `${d}, ৬০ কিমির মধ্যে বিসিএসএ হিমাগার`,
    district: "জেলা", need: "সমবায়ের দরকার, টন",
    range: (max: string) => `১ থেকে ${max}-এর মধ্যে একটি সংখ্যা লিখুন।`,
    held: "কৃষক আসার আগেই ব্যবসায়ী ও মালিকদের দখলে",
    note: (n: string, date: string) => `${n}টি হিমাগারের ডেমো তথ্য থেকে আনুমানিক হিসাব, ${date}`,
    saved: (date: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${date}-এর সংরক্ষিত হিসাব`,
    traders: "ব্যবসায়ী", owners: "হিমাগার মালিক", booked: "কৃষকের বুক করা", open: "কৃষকের জন্য এখনো খালি",
    fits: (t: string, open: string, n: string) => `সমবায়ের ${t} টন রাখার জায়গা হবে: ${n}টি হিমাগারে ছোট কৃষকের জন্য এখনো ${open} টন খালি।`,
    short: (t: string, open: string, gap: string) => `সমবায়ের ${t} টন রাখার জায়গা হবে না: ছোট কৃষকের জন্য খালি মাত্র ${open} টন, ঘাটতি ${gap} টন।`,
    loading: "আজকের হিমাগারের হিসাব আনা হচ্ছে…",
    noServer: (d: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${d} এখন দেখা যাচ্ছে না। সংরক্ষিত হিসাব দেখতে রংপুর বেছে নিন, অথবা একটু পরে আবার চেষ্টা করুন।`,
  },
};

const rangpurSnapshot = (tons: number): QuotaOut => ({
  facilities_found: RANGPUR_QUOTA_SNAPSHOT.facilities.length,
  total_open_smallholder_quota_mt: RANGPUR_QUOTA_SNAPSHOT.total_open_smallholder_quota_mt,
  unallocated_tons: Math.max(0, tons - RANGPUR_QUOTA_SNAPSHOT.total_open_smallholder_quota_mt),
  facilities: RANGPUR_QUOTA_SNAPSHOT.facilities,
});

/** Who holds the district's cold-store space, and whether a co-op's tonnage still fits. */
export function QuotaCard() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [district, setDistrict] = useState("Rangpur");
  const [draft, setDraft] = useState("50");
  const [tons, setTons] = useState(50);
  const wanted = Number(draft.trim());
  const valid = Number.isFinite(wanted) && wanted >= 1 && wanted <= MAX_TONNES;

  useEffect(() => {
    if (!valid) return;
    const timer = window.setTimeout(() => setTons(wanted), 400);
    return () => window.clearTimeout(timer);
  }, [valid, wanted]);

  const live = useLive<QuotaOut>(
    `${district}|${tons}`,
    () => mcpCall<QuotaOut>("query_cold_storage_quota", { district, radius_km: 60, tons_needed: tons }),
    () => (district === "Rangpur" ? rangpurSnapshot(tons) : null),
  );
  const q = live.data;
  const sum = (pick: (f: QuotaOut["facilities"][number]) => number) => q?.facilities.reduce((s, f) => s + pick(f), 0) ?? 0;
  const capacity = Math.max(1, sum((f) => f.total_capacity_mt));
  const pct = (value: number) => (value / capacity) * 100;
  const traders = pct(sum((f) => f.trader_quota_mt));
  const owners = pct(sum((f) => f.owner_quota_mt));
  const open = pct(sum((f) => f.open_smallholder_quota_mt));
  const segments = [
    { label: c.traders, pct: traders, color: "bg-k-store-traders" },
    { label: c.owners, pct: owners, color: "bg-k-store-owners" },
    { label: c.booked, pct: pct(sum((f) => f.farmer_quota_mt)) - open, color: "bg-k-store-booked" },
    { label: c.open, pct: open, color: "bg-k-store-open" },
  ];
  const fits = q !== null && q.unallocated_tons <= 0;
  const t = (value: number) => num(Math.round(value), lang);

  return (
    <article className={cn(CARD, "reveal")}>
      <h3 className="t-h3 m-0">{c.title}</h3>
      <p className="t-small m-0 mt-1 text-k-muted">{c.sub(placeName(district, lang))}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <SelectField label={c.district} value={district} onChange={setDistrict} options={DISTRICTS.map((d) => ({ value: d, label: placeName(d, lang) }))} />
        <label className={FIELD}>
          <span className="t-small shrink-0 text-k-muted">{c.need}</span>
          <input inputMode="numeric" value={lang === "bn" ? bnDigits(draft) : draft} onChange={(e) => setDraft(latinDigits(e.target.value))} maxLength={6} aria-invalid={!valid} aria-describedby={valid ? undefined : "quota-range"}
            className="t-small min-h-12 w-0 min-w-0 flex-1 border-0 bg-transparent pr-4 font-semibold tabular-nums text-k-ink outline-hidden" />
        </label>
      </div>
      {!valid && <p id="quota-range" role="alert" className="t-small m-0 mt-2 text-k-danger">{c.range(num(MAX_TONNES, lang))}</p>}

      {q ? (
        <div aria-busy={live.status === "loading"} className={cn("transition-opacity duration-200", live.status === "loading" && "opacity-60")}>
          <p className="m-0 mt-6 flex items-center gap-4">
            <span className="t-num tabular-nums">{num(traders + owners, lang)}%</span>
            <span className="t-body text-pretty">{c.held}</span>
          </p>
          <p className="t-small m-0 mt-2 text-k-muted">{live.status === "cached" ? c.saved(priceDate(SNAPSHOT_DATE, lang)) : c.note(num(q.facilities_found, lang), todayDate(lang))}</p>
          <div aria-hidden className="mt-6 flex h-6 gap-[3px] overflow-hidden rounded-lg">
            {segments.map((s) => <div key={s.label} className={cn("transition-[width] duration-300", s.color)} style={{ width: `${s.pct}%` }} />)}
          </div>
          <ul className="t-body m-0 mt-4 grid list-none gap-2 p-0">
            {segments.map((s) => (
              <li key={s.label} className="flex items-center gap-3"><span aria-hidden className={cn("size-3.5 shrink-0 rounded", s.color)} /> <span className="tabular-nums">{s.label} {num(s.pct, lang)}%</span></li>
            ))}
          </ul>
          <div role="status" className={cn("mt-6 grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3 rounded-[0.875rem] p-4", fits ? "bg-k-success-bg" : "bg-k-danger-bg text-k-danger")}>
            {fits ? <CircleCheck className="mt-0.5 size-5" aria-hidden /> : <CircleAlert className="mt-0.5 size-5" aria-hidden />}
            <p className="t-body m-0">{fits
              ? c.fits(num(tons, lang), t(q.total_open_smallholder_quota_mt), num(q.facilities_found, lang))
              : c.short(num(tons, lang), t(q.total_open_smallholder_quota_mt), t(q.unallocated_tons))}</p>
          </div>
        </div>
      ) : (
        <p role="status" className="t-body m-0 mt-6 min-h-40 text-k-muted">{live.error ?? (live.status === "loading" ? c.loading : c.noServer(placeName(district, lang)))}</p>
      )}
    </article>
  );
}
