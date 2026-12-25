/**
 * Facts the overview shows, read from live calls (a voice preset, the price ladder, the haor risk). When the backend is
 * unreachable each card falls back to a snapshot of a real run of the same calls on SNAPSHOT_DATE and says so; nothing is
 * typed in by hand.
 */

import { api, mcpCall, type Crop, type QuotaResult, type VoiceInteractResponse } from "../api/client";

export type SourceStatus = "loading" | "live" | "cached";

export interface Tier {
  tier: string;
  buy: number;
  sell: number;
  margin: number;
}

export interface Ladder {
  grower: number;
  retail: number;
  farmerSharePct: number;
  tiers: Tier[];
  marketDate: string;
}

export interface RahimFacts {
  quantityKg: number;
  offer: number;
  spokenBn: string;
  bestHub: string;
  freight: number;
  b2bNet: number;
  lotValueB2b: number;
  floor: number;
  spotValue: number;
  storageValue: number;
  horizonDays: number;
  futurePrice: number | null;
  decision: string;
}

/** What the agents recommend for the lot: the shared truck, the cold store, or the trader's offer. */
export const bestOf = (r: RahimFacts): "pool" | "store" | "faria" =>
  r.decision === "SELL_POOLED_B2B" ? "pool" : r.decision.startsWith("STORE") ? "store" : "faria";

export interface AbdulFacts {
  breachPct: number | null;
  alertLevel: string | null;
  sarDb: number | null;
  rain72h: number;
  /** No storm warning and no large flood in the next 72 hours. */
  clear: boolean;
  advice: string;
  creditScore: number | null;
  loan: number | null;
  loanRate: number;
}

/** The day the snapshots below were taken (YYYY-MM-DD, BDT). */
export const SNAPSHOT_DATE = "2026-12-26";

const dateIn = (date: Date, timeZone: string, lang: "en" | "bn"): string =>
  date.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone }).replace(",", "");

/** A date (YYYY-MM-DD) in the page's language, so no price on the page stands without its day. */
export const priceDate = (iso: string, lang: "en" | "bn"): string => dateIn(new Date(`${iso}T00:00:00Z`), "UTC", lang);

/** Today in Bangladesh, in the page's language: the date on a result that was just worked out. */
export const todayDate = (lang: "en" | "bn"): string => dateIn(new Date(), "Asia/Dhaka", lang);

export const RAHIM_SNAPSHOT: RahimFacts = {
  quantityKg: 400,
  offer: 12,
  spokenBn: "এখন যৌথ ট্রাকে সরাসরি বিক্রি করুন। ফড়িয়ার ১২ টাকা দাম উৎপাদন খরচের (কেজি ১৫ টাকা) নিচে, তাই এই বিক্রি আটকে দেওয়া হয়েছে। হিমাগারে ৩০ দিন রাখলে খামারে দাম প্রায় ১৪.১৬ টাকায় নামতে পারে, তাই এখন যৌথ ট্রাকে বিক্রি করাই লাভজনক। ৫ টনের যৌথ ট্রাকে সরাসরি Sylhet Urban Retail Chain DC-এ বিক্রি করলে কেজিতে ২৬.০৮ টাকা পাবেন। আপনার ইউনিয়নের ট্রাকে এখন ৩,১৫০ কেজি আছে; আপনার মাল যোগ হলে ৩,৫৫০ কেজি হবে। মডেলের হিসাবে বাজারে খুচরা দাম কৃষকের দামের চেয়ে ৯৯% বেশি — এটা সিন্ডিকেটের মুনাফা। আপনার ৪০০ কেজি কার্ডিনাল আলু গ্রেড-এ (সুপারশপ/রপ্তানি মান) সনদ পেয়েছে। আগামী ৭২ ঘণ্টায় ঝড় বা বন্যার বড় ঝুঁকি নেই। আপনার কৃষি-ঋণ স্কোর ৭২৫; ৫,০০০ টাকা পর্যন্ত ৬% সুদে চলতি মূলধন ঋণ প্রস্তুত। রাজি থাকলে 'হ্যাঁ' বলুন, আমরা ট্রাক ও ঋণের কাজ শুরু করব।",
  bestHub: "Sylhet Urban Retail Chain DC",
  freight: 5.72,
  b2bNet: 26.08,
  lotValueB2b: 10432,
  floor: 15,
  spotValue: 4800,
  storageValue: 1884.03,
  horizonDays: 30,
  futurePrice: 14.16,
  decision: "SELL_POOLED_B2B",
};

export const LADDER_SNAPSHOT: Ladder = {
  grower: 20.18,
  retail: 40.2,
  farmerSharePct: 50.2,
  marketDate: "2026-12-26",
  tiers: [
    { tier: "Faria", buy: 20.18, sell: 21.83, margin: 1.65 },
    { tier: "Bepari", buy: 21.83, sell: 25.54, margin: 3.71 },
    { tier: "Aratdar", buy: 25.54, sell: 28.41, margin: 2.87 },
    { tier: "Paiker", buy: 28.41, sell: 32.54, margin: 4.13 },
    { tier: "Retailer", buy: 32.54, sell: 40.2, margin: 7.66 },
  ],
};

/** `query_cold_storage_quota` for Rangpur, 60 km radius, from the same live run. */
export const RANGPUR_QUOTA_SNAPSHOT: QuotaResult = {
  district: "Rangpur",
  total_open_smallholder_quota_mt: 2045.5,
  facilities: [
    { facility_id: "BCSA-RAN-02", district: "Rangpur", chambers: 5, name: "Mithapukur Cold Storage", total_capacity_mt: 9000, trader_quota_mt: 4050, owner_quota_mt: 2908.8,
      farmer_quota_mt: 2041.2, farmer_quota_booked_mt: 1506.4, open_smallholder_quota_mt: 534.8, tariff_tk_per_kg: 8.25, power_status: "GRID" },
    { facility_id: "BCSA-RAN-03", district: "Rangpur", chambers: 5, name: "Badarganj Agro Himagar", total_capacity_mt: 8200, trader_quota_mt: 3690, owner_quota_mt: 2650.2,
      farmer_quota_mt: 1859.8, farmer_quota_booked_mt: 1171.6, open_smallholder_quota_mt: 688.1, tariff_tk_per_kg: 8.25, power_status: "GRID" },
    { facility_id: "BCSA-RAN-01", district: "Rangpur", chambers: 6, name: "Rangpur Uttara Himagar Ltd.", total_capacity_mt: 10500, trader_quota_mt: 4725, owner_quota_mt: 3393.6,
      farmer_quota_mt: 2381.4, farmer_quota_booked_mt: 1883.7, open_smallholder_quota_mt: 497.7, tariff_tk_per_kg: 9.25, power_status: "GRID" },
    { facility_id: "BCSA-RAN-04", district: "Rangpur", chambers: 4, name: "Kaunia Teesta Cold Storage", total_capacity_mt: 7500, trader_quota_mt: 3375, owner_quota_mt: 2424,
      farmer_quota_mt: 1701, farmer_quota_booked_mt: 1376.1, open_smallholder_quota_mt: 324.9, tariff_tk_per_kg: 9.25, power_status: "GRID" },
  ],
};

export const ABDUL_SNAPSHOT: AbdulFacts = {
  breachPct: 4.08,
  alertLevel: "GREEN",
  sarDb: -11.02,
  rain72h: 0,
  clear: true,
  advice: "হাওরে বাঁধ ভাঙার সম্ভাবনা এখন ৪%; স্বাভাবিক সময়সূচিতে ধান কাটুন।",
  creditScore: 765,
  loan: 50000,
  loanRate: 6,
};

function firstSentence(text: string): string {
  const match = /^[^।!?]*[।!?]/.exec(text.trim());
  return match ? match[0] : text;
}

export function rahimFrom(r: VoiceInteractResponse): RahimFacts | null {
  const state = r.orchestration?.state;
  const syndicate = state?.syndicate_bypass_plan;
  const cold = state?.cold_storage_arbitrage_plan;
  if (!state || !syndicate || !cold) return null;
  const offer = state.farmer_offer_tk_per_kg ?? syndicate.farmer_offer_tk_per_kg ?? 0;
  return {
    quantityKg: state.quantity_kg,
    offer,
    spokenBn: r.spoken_response_bn,
    bestHub: syndicate.best_hub_name,
    freight: syndicate.pooled_transport_tk_per_kg,
    b2bNet: syndicate.b2b_net_tk_per_kg,
    lotValueB2b: syndicate.lot_value_b2b_tk,
    floor: cold.circuit_breaker?.production_cost_floor_bdt ?? 15,
    spotValue: cold.circuit_breaker?.spot_branch_value_bdt ?? state.quantity_kg * offer,
    storageValue: cold.circuit_breaker?.storage_branch_value_bdt ?? 0,
    horizonDays: cold.horizon_days,
    futurePrice: cold.expected_future_price_tk_per_kg,
    decision: cold.decision,
  };
}

export function abdulFrom(r: VoiceInteractResponse): AbdulFacts | null {
  const credit = r.orchestration?.state.climate_credit_report;
  if (!credit) return null;
  return {
    breachPct: credit.flood_breach_probability_pct,
    alertLevel: credit.flood_alert_level,
    sarDb: credit.sar_backscatter_db,
    rain72h: credit.rain_next_72h_mm,
    clear: credit.seventy_two_hour_clearance,
    advice: firstSentence(r.spoken_response_bn),
    creditScore: credit.credit_score,
    loan: credit.loan_eligible ? credit.loan_amount_tk : null,
    loanRate: credit.annual_rate_pct,
  };
}

/** One of the two preset farmers' runs, live; the caller falls back to the snapshot when the node cannot be reached. */
export async function runPreset<T>(presetId: string, pick: (r: VoiceInteractResponse) => T | null, sessionId?: string): Promise<{ facts: T; response: VoiceInteractResponse }> {
  const result = await api.voiceInteract({ preset_id: presetId, session_id: sessionId });
  const facts = result.live ? pick(result.data) : null;
  // The client's offline stand-in is not a result: treat it as the network failure it stands for.
  if (!facts) throw new Error("The server did not return a result");
  return { facts, response: result.data };
}

/** The subset of `detect_syndicate_markup_anomaly` output the overview renders. */
interface DetectOutput {
  grower_price_tk_per_kg: number;
  retail_price_tk_per_kg: number;
  farmer_share_of_retail_pct: number;
  market_date: string;
  tier_breakdown: { tier: string; buy_price_tk_per_kg: number; sell_price_tk_per_kg: number; gross_margin_tk_per_kg: number }[];
}

export async function fetchLadder(crop: Crop, upazila: string): Promise<Ladder> {
  const d = await mcpCall<DetectOutput>("detect_syndicate_markup_anomaly", { crop, upazila, retail_hub: "Dhaka Karwan Bazar" });
  return {
    grower: d.grower_price_tk_per_kg,
    retail: d.retail_price_tk_per_kg,
    farmerSharePct: d.farmer_share_of_retail_pct,
    marketDate: d.market_date,
    tiers: d.tier_breakdown.map((t) => ({ tier: t.tier, buy: t.buy_price_tk_per_kg, sell: t.sell_price_tk_per_kg, margin: t.gross_margin_tk_per_kg })),
  };
}
