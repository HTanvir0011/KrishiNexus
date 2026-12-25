import { useState } from "react";

import type { Crop } from "../api/client";
import { cn, num, taka } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";
import { fetchLadder, LADDER_SNAPSHOT, priceDate, type Ladder, type RahimFacts } from "./data";
import { Bar, Head, SelectField, WRAP } from "./parts";
import { useLive } from "./useLive";
import { cropName, placeName } from "./words";

const CROPS: Crop[] = ["Cardinal Potato", "Diamant Potato", "Green Chili", "Brinjal", "Boro Rice"];
const ORIGINS = [
  { upazila: "Mithapukur", district: "Rangpur" },
  { upazila: "Shibganj", district: "Bogura" },
  { upazila: "Sariakandi", district: "Bogura" },
  { upazila: "Tongibari", district: "Munshiganj" },
  { upazila: "Jhikargacha", district: "Jessore" },
  { upazila: "Ranisankail", district: "Thakurgaon" },
];

const COPY = {
  en: {
    title: "Where the money goes",
    lede: (share: string) => `Five traders share the difference between the field and the shop. On the modelled average price, a farmer keeps ${share} of what a Dhaka shopper pays.`,
    ledePlain: "Five traders share the difference between the field and the shop.",
    crop: "Crop", origin: "Grown in",
    farm: "Average farm-gate price per kilo, modelled", shop: "Dhaka shop price per kilo, modelled",
    keeps: (share: string) => `Farmer keeps ${share}`,
    tiers: {
      Faria: ["Faria", "Village trader"], Bepari: ["Bepari", "Trucks to the city"], Aratdar: ["Aratdar", "Sells on commission"],
      Paiker: ["Paiker", "Wholesaler"], Retailer: ["Retailer", "Market stall"],
    } as Record<string, string[]>,
    offer: (offer: string, share: string) => `An offer can be lower still: the trader in our example offers ${offer} a kilo, ${share} of the Dhaka price. `,
    why: "KrishiNexus shows the Dhaka price, open cold-store space and flood risk in Bangla, and the farmer decides.",
    note: (crop: string, place: string, date: string) => `Modelled market price for ${crop}, ${place} to Dhaka, ${date}`,
    saved: (crop: string, place: string, date: string) => `Saved price for ${crop}, ${place} to Dhaka, from ${date}, because the server is not answering`,
    loading: "Getting today’s price…",
    none: (crop: string, place: string) => `The server is not answering, so ${crop} from ${place} cannot be priced now. Choose Cardinal potato from Mithapukur to see the saved price, or try again in a moment.`,
  },
  bn: {
    title: "টাকা যায় কোথায়",
    lede: (share: string) => `মাঠ আর দোকানের দামের ফারাকটা পাঁচ ব্যবসায়ী ভাগ করে নেন। আনুমানিক গড় দামে ঢাকার ক্রেতা যা দেন, কৃষক পান তার ${share}।`,
    ledePlain: "মাঠ আর দোকানের দামের ফারাকটা পাঁচ ব্যবসায়ী ভাগ করে নেন।",
    crop: "ফসল", origin: "উৎপাদন এলাকা",
    farm: "মাঠে কেজিপ্রতি গড় দাম, আনুমানিক", shop: "ঢাকায় কেজিপ্রতি খুচরা দাম, আনুমানিক",
    keeps: (share: string) => `কৃষক পান ${share}`,
    tiers: {
      Faria: ["ফড়িয়া", "গ্রামের ব্যবসায়ী"], Bepari: ["বেপারি", "ট্রাকে শহরে পাঠান"], Aratdar: ["আড়তদার", "কমিশনে বিক্রি করেন"],
      Paiker: ["পাইকার", "পাইকারি বিক্রেতা"], Retailer: ["খুচরা দোকান", "বাজারের দোকান"],
    } as Record<string, string[]>,
    offer: (offer: string, share: string) => `প্রস্তাব এর চেয়েও কম হতে পারে: আমাদের উদাহরণে ফড়িয়া কেজিতে ${offer} দিতে চান, যা ঢাকার দামের ${share}। `,
    why: "কৃষিনেক্সাস ঢাকার দাম, হিমাগারের খালি জায়গা আর বন্যার ঝুঁকি বাংলায় দেখায়, সিদ্ধান্ত নেন কৃষক।",
    note: (crop: string, place: string, date: string) => `আনুমানিক বাজারদর, ${crop}, ${place} থেকে ঢাকা, ${date}`,
    saved: (crop: string, place: string, date: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${date}-এর সংরক্ষিত দাম: ${crop}, ${place} থেকে ঢাকা`,
    loading: "আজকের দাম আনা হচ্ছে…",
    none: (crop: string, place: string) => `সার্ভার সাড়া দিচ্ছে না, তাই ${place}-এর ${crop}-এর দাম এখন দেখা যাচ্ছে না। সংরক্ষিত দাম দেখতে মিঠাপুকুরের কার্ডিনাল আলু বেছে নিন, অথবা একটু পরে আবার চেষ্টা করুন।`,
  },
};

/** The deep band: what one kilo earns at the farm gate and in Dhaka, and which trader takes which part, drawn to scale. */
export function MoneySection({ rahim }: { rahim: RahimFacts | null }) {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const [crop, setCrop] = useState<Crop>("Cardinal Potato");
  const [upazila, setUpazila] = useState("Mithapukur");
  const example = crop === "Cardinal Potato" && upazila === "Mithapukur";
  const live = useLive<Ladder>(`${crop}|${upazila}`, () => fetchLadder(crop, upazila), () => (example ? LADDER_SNAPSHOT : null));
  const l = live.data;
  const pct = (value: number) => `${num(value, lang)}%`;
  const names = [cropName(crop, lang), placeName(upazila, lang)] as const;
  const share = (value: number) => (l ? (value / l.retail) * 100 : 0);

  return (
    <section aria-labelledby="gap-title" className="on-deep relative bg-k-deep pt-16 pb-16 text-k-on-deep lg:py-24">
      <div className={WRAP}>
        <Head id="gap-title" deep sketch="market" title={c.title} lede={l ? c.lede(pct(l.farmerSharePct)) : c.ledePlain} />
        <div className="reveal mt-8 grid gap-3 sm:grid-cols-[18.75rem_18.75rem] sm:gap-4 max-md:sm:grid-cols-2">
          <SelectField label={c.crop} value={crop} onChange={(v) => setCrop(v as Crop)} options={CROPS.map((v) => ({ value: v, label: cropName(v, lang) }))} />
          <SelectField label={c.origin} value={upazila} onChange={setUpazila}
            options={ORIGINS.map((o) => ({ value: o.upazila, label: `${placeName(o.upazila, lang)}, ${placeName(o.district, lang)}` }))} />
        </div>

        {l ? (
          <div aria-busy={live.status === "loading"} className={cn("transition-opacity duration-200", live.status === "loading" && "opacity-60")}>
            <dl className="m-0 mt-8 flex flex-col justify-between gap-4 sm:mt-10 sm:flex-row">
              {[[c.farm, l.grower], [c.shop, l.retail]].map(([label, value], i) => (
                <div key={i} className={cn(i === 1 && "sm:text-right")}>
                  <dt className="t-body text-k-on-deep-muted">{label}</dt>
                  <dd className="t-num m-0 mt-1 tabular-nums">{taka(value as number, lang, 2)}</dd>
                </div>
              ))}
            </dl>

            {/* Desktop: one bar to scale, numbered, with the traders named below it. The list carries the same facts for a screen reader. */}
            <div aria-hidden className="t-body mt-6 flex h-18 gap-1 overflow-hidden rounded-[0.875rem] font-semibold text-k-on-action max-lg:hidden">
              <div className="flex items-center bg-k-farmer px-5 whitespace-nowrap transition-[width] duration-300" style={{ width: `${l.farmerSharePct}%` }}>{c.keeps(pct(l.farmerSharePct))}</div>
              {l.tiers.map((t, i) => (
                <div key={t.tier} className="grid min-w-0 flex-1 basis-0 place-items-center bg-k-trader transition-[flex-grow] duration-300" style={{ flexGrow: t.margin }}>{num(i + 1, lang)}</div>
              ))}
            </div>
            <div className="mt-6 lg:hidden">
              <p className="t-body m-0 font-semibold">{c.keeps(pct(l.farmerSharePct))}</p>
              <Bar pct={l.farmerSharePct} color="bg-k-farmer" track="bg-k-deep-raised" className="mt-1 h-3" />
            </div>
            <ol className="m-0 mt-4 grid list-none gap-4 p-0 lg:mt-6 lg:grid-cols-5 lg:gap-0">
              {l.tiers.map((t, i) => {
                const [name, role] = c.tiers[t.tier] ?? [t.tier, ""];
                return (
                  <li key={t.tier}>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 lg:grid-cols-[1.75rem_minmax(0,1fr)]">
                      <span aria-hidden className="t-small row-span-3 grid size-7 place-items-center self-start rounded-full bg-k-trader font-semibold text-k-on-action max-lg:hidden">{num(i + 1, lang)}</span>
                      <span className="t-num-md tabular-nums max-lg:order-2 max-lg:row-span-2">+{num(t.margin, lang, 2)}</span>
                      <span className="t-body font-semibold max-lg:order-1">{name}</span>
                      <span className="t-small text-k-on-deep-muted max-lg:order-3">{role}</span>
                    </div>
                    <Bar from={share(t.buy)} pct={share(t.margin)} color="bg-k-trader" track="bg-k-deep-raised" className="mt-1.5 h-3 lg:hidden" />
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <p role="status" className="t-body m-0 mt-8 min-h-40 max-w-[43.75rem] text-k-on-deep-muted">
            {live.error ?? (live.status === "loading" ? c.loading : c.none(...names))}
          </p>
        )}

        <div className="reveal mt-8 grid gap-4 lg:mt-12 lg:grid-cols-[minmax(0,43.75rem)_minmax(0,27.25rem)] lg:justify-between lg:gap-8">
          <p className="t-body m-0 text-pretty">
            {example && l && rahim && c.offer(taka(rahim.offer, lang), pct((rahim.offer / l.retail) * 100))}{c.why}
          </p>
          {l && <p className="t-small m-0 text-k-on-deep-muted">{(live.status === "cached" ? c.saved : c.note)(...names, priceDate(l.marketDate, lang))}</p>}
        </div>
      </div>
    </section>
  );
}
