import type { VoiceInteractResponse } from "../api/client";

/**
 * Plain-English version of a reply, built from the same numbers as the Bangla answer. An advisory answer has no English
 * text of its own, so its summary says what kind of answer it is and which documents it cites, not what it says.
 */
export function englishSummary(response: VoiceInteractResponse): string {
  const state = response.orchestration?.state;
  if (!state) {
    const answer = response.answer;
    // The offline stand-in for an unsent question (fallback.ts, isUnanswered): its reason is the English notice.
    if (response.status === "COMPLETED_WITH_ERRORS") return answer?.reason ?? "";
    if (answer?.mode !== "advisory") return response.follow_up_question_bn ?? "";
    if (answer.verified_from_library === false) {
      return "General guidance in Bangla that the knowledge library does not cover. Confirm it with the upazila agriculture office or the Krishi Call Centre (16123).";
    }
    const titles = (answer.sources ?? []).map((source) => source.title).filter(Boolean);
    return titles.length ? `Advice in Bangla from the knowledge library: ${titles.join("; ")}.` : "Advice in Bangla from the knowledge library.";
  }
  const syndicate = state.syndicate_bypass_plan;
  const cold = state.cold_storage_arbitrage_plan;
  const credit = state.climate_credit_report;
  // The floor differs by crop, so it is read from the circuit breaker's verdict, never assumed.
  const floor = cold?.circuit_breaker?.production_cost_floor_bdt;
  return [
    state.optical_grade_cert && `Your ${state.quantity_kg} kilograms of ${state.crop} are certified ${state.optical_grade_cert.grade}.`,
    cold?.distress_sale_blocked &&
      `The middleman offer of ${state.farmer_offer_tk_per_kg} taka per kilo is below the ${floor === undefined ? "" : `${floor} taka `}production cost, so that sale is blocked.`,
    syndicate && `A pooled five-ton truck to ${syndicate.best_hub_name} pays ${syndicate.b2b_net_tk_per_kg.toFixed(2)} taka per kilo.`,
    credit?.flood_applicable && credit.flood_breach_probability_pct !== null &&
      `The chance of an embankment breach in the next 72 hours is ${credit.flood_breach_probability_pct.toFixed(1)} percent.`,
    credit?.loan_eligible && `Your agri-credit score is ${credit.credit_score}; up to ${credit.loan_amount_tk} taka working capital is pre-approved.`,
  ].filter(Boolean).join(" ");
}
