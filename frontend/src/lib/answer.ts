/**
 * How the answer engine's metadata reads on screen: who worded a reply, what the guard confirmed, and which state a
 * model is in. Pure functions with type-only imports, so `npm run check` runs them in Node without a bundler.
 */

import type { AnswerMeta, AnswerSource, ModelReadiness, VoiceInteractResponse } from "../api/client";

/** The client's offline stand-in for a question it could not send (fallback.ts): nothing answered, so nothing is advice. */
export const isUnanswered = (response: VoiceInteractResponse) => response.status === "COMPLETED_WITH_ERRORS" && response.orchestration === null;

/** The node's reasons for a rules reply are English sentences; the farmer's phone also says the common ones in Bangla. */
export function reasonBn(reason: string): string | null {
  const why = /waking|asleep|starting/i.test(reason) ? "পরামর্শ-মডেলটি জেগে উঠছে"
    : /busy|rate limit/i.test(reason) ? "পরামর্শ-মডেলটি এখন ব্যস্ত"
    : /too long|timed? ?out/i.test(reason) ? "পরামর্শ-মডেলটি সময়মতো উত্তর দেয়নি"
    : /offline/i.test(reason) ? "অফলাইন মোডে চলছে"
    : null;
  return why && `${why}, তাই নিয়মে লেখা উত্তরটি দেখানো হলো।`;
}

export interface AnswerView {
  /** Who worded the text on screen. A model reply the guard rejected was replaced, so what is shown is the rules reply. */
  wordedBy: "llm" | "rules";
  /** The model whose text is shown or, for a replaced reply, the one whose text was rejected. */
  model: string | null;
  runtime: string | null;
  /** What the guard confirmed about the text on screen; null when no model text is shown or nothing could be checked. */
  checked: "numbers_and_decision" | "numbers_and_citations" | null;
  replaced: boolean;
  /** General guidance the knowledge library does not cover: shown with a caution, never as verified. */
  caution: boolean;
  reason: string;
  sources: AnswerSource[];
  latencyMs: number | null;
  tokensPerS: number | null;
}

/** Every field is read defensively: a node mid-upgrade may send only part of AnswerMeta. */
export function viewOf(answer: AnswerMeta): AnswerView {
  const replaced = answer.guard === "replaced";
  const wordedBy = answer.engine === "llm" && !replaced ? "llm" : "rules";
  const caution = answer.verified_from_library === false;
  const passed = wordedBy === "llm" && answer.guard === "passed";
  return {
    wordedBy,
    model: answer.model || null,
    runtime: answer.runtime || null,
    // An advisory reply outside the library has no passages to check its numbers against, so it claims no check.
    checked: !passed ? null : answer.mode === "decision" ? "numbers_and_decision" : answer.mode === "advisory" && !caution ? "numbers_and_citations" : null,
    replaced,
    caution,
    reason: answer.reason ?? "",
    sources: answer.sources ?? [],
    latencyMs: answer.latency_ms ?? null,
    tokensPerS: answer.tokens_per_s ?? null,
  };
}

/** Reply text split at `[DOC-ID]` markers that name a cited document, so a page can set them apart; other brackets stay text. */
export function splitCitations(text: string, sources: AnswerSource[]): { text: string; cited: boolean }[] {
  const ids = new Set(sources.map((source) => source.doc_id));
  const parts: { text: string; cited: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(/\[([A-Za-z0-9][A-Za-z0-9_.-]{1,40})\]/g)) {
    if (!ids.has(match[1])) continue;
    if (match.index > last) parts.push({ text: text.slice(last, match.index), cited: false });
    parts.push({ text: match[1], cited: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), cited: false });
  return parts;
}

export type ModelState = "ready" | "waking" | "silent" | "not_installed" | "not_ready" | "unknown";

/**
 * `reachable` is false when the node itself did not answer. A model on the model server that is not ready is waking
 * (the page asked it to start) until the page has `waited` its full re-check window; after that it is just not answering.
 */
export function modelState(model: ModelReadiness | undefined, reachable: boolean, waited: boolean): ModelState {
  if (!reachable || !model || model.where === "unknown") return "unknown";
  if (model.ready) return "ready";
  if (model.where === "not installed") return "not_installed";
  if (model.where === "model server") return waited ? "silent" : "waking";
  return "not_ready";
}
