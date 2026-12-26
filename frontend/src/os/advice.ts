import type { AgentState, Crop, VoiceInteractResponse } from "../api/client";
import type { Lang } from "../state/store";
import { them } from "./say";

/** The recommendation in an answer: which way to sell, what it pays, and the difference to the trader's offer. */
export interface Advice { pick: "truck" | "store" | "trader"; pooled: boolean; value: number | null; gain: number }

export function adviceOf(plan: AgentState): Advice {
  const { syndicate_bypass_plan: sale, cold_storage_arbitrage_plan: cold, quantity_kg: qty } = plan;
  const offer = plan.farmer_offer_tk_per_kg ?? sale?.farmer_offer_tk_per_kg ?? null;
  const pick = cold?.decision.startsWith("STORE") ? "store" : cold?.decision === "SELL_SPOT" ? "trader" : "truck";
  const value = pick === "store" ? cold?.circuit_breaker?.storage_branch_value_bdt ?? null : pick === "trader" ? (offer === null ? null : offer * qty) : sale?.lot_value_b2b_tk ?? null;
  return { pick, pooled: Boolean(sale?.pool), value, gain: value !== null && offer !== null && pick !== "trader" ? Math.round(value) - Math.round(offer * qty) : 0 };
}

/** The recommendation as one short instruction. */
export function adviceLine({ pick, pooled }: Advice, crop: Crop, lang: Lang): string {
  if (lang === "bn") return pick === "store" ? "হিমাগারে রেখে দিন" : pick === "trader" ? "এখনই ফড়িয়ার কাছে বেচুন" : pooled ? "যৌথ ট্রাকে পাঠিয়ে দিন" : "যৌথ ট্রাকে করে বেচুন";
  const it = them(crop);
  return pick === "store" ? `Keep ${it} in cold storage` : pick === "trader" ? `Sell ${it} to the trader now` : pooled ? `Send ${it} on the shared truck` : `Sell ${it} by shared truck`;
}

/** The recorded question Rahim asks, which the judge starts with. */
export const RAHIM = "rangpur_potato_distress";
/** True when an answer is the one to Rahim's question, and not to a flood drill or someone else's. */
export const isRahims = (result: VoiceInteractResponse | null): boolean => result?.orchestration?.state.district === "Rangpur" && result.orchestration.state.crop === "Cardinal Potato";
