// Self-check for the answer-engine display logic, run with `npm run check` (Node 22.18+ imports the .ts files directly:
// they hold type-only imports). It covers what a page shows for each answer the contract allows, and the fallbacks.

import assert from "node:assert/strict";

import { fallbackModelStatus, fallbackVoice } from "../src/api/fallback.ts";
import { modelState, splitCitations, viewOf } from "../src/lib/answer.ts";
import { englishSummary } from "../src/lib/summary.ts";

const base = { reason: "", sources: [], verified_from_library: true };
const blight = { doc_id: "DAE-BLIGHT-01", title: "Late blight of potato" };

// A model-worded decision that passed the guard: named, and its numbers and decision are claimed as checked.
let view = viewOf({ ...base, mode: "decision", engine: "llm", model: "gemma3:12b", runtime: "ollama on the model server", guard: "passed", latency_ms: 4200, tokens_per_s: 31.5 });
assert.deepEqual([view.wordedBy, view.model, view.runtime, view.checked, view.replaced, view.caution], ["llm", "gemma3:12b", "ollama on the model server", "numbers_and_decision", false, false]);
assert.equal(view.latencyMs, 4200);

// A reply the guard rejected: what is on screen is the rules reply, whatever `engine` says, and nothing is claimed as checked.
for (const engine of ["llm", "rules"]) {
  view = viewOf({ ...base, mode: "decision", engine, model: "gemma3:12b", guard: "replaced", reason: "the reply named a price the tools did not return" });
  assert.deepEqual([view.wordedBy, view.checked, view.replaced, view.model], ["rules", null, true, "gemma3:12b"]);
}

// The advisor asleep: a rules reply with its reason, not an error and not a check claim.
view = viewOf({ ...base, mode: "decision", engine: "rules", guard: "not_needed", reason: "the advisor model is waking up; this is the rules reply" });
assert.deepEqual([view.wordedBy, view.checked, view.replaced, view.reason], ["rules", null, false, "the advisor model is waking up; this is the rules reply"]);

// A library answer: citations and numbers checked. General guidance: a caution and no check claim, even with guard "passed".
view = viewOf({ ...base, mode: "advisory", engine: "llm", model: "gemma3:12b", guard: "passed", sources: [blight] });
assert.deepEqual([view.checked, view.caution, view.sources.length], ["numbers_and_citations", false, 1]);
view = viewOf({ ...base, mode: "advisory", engine: "llm", model: "gemma3:12b", guard: "passed", verified_from_library: false });
assert.deepEqual([view.checked, view.caution], [null, true]);

// A node mid-upgrade may omit fields: nothing throws and nothing is claimed.
view = viewOf({ mode: "clarification", engine: "rules", guard: "not_needed" });
assert.deepEqual([view.wordedBy, view.checked, view.caution, view.reason, view.sources, view.model, view.latencyMs], ["rules", null, false, "", [], null, null]);

// Only markers that name a cited document are set apart; unknown ids and ordinary brackets stay text.
assert.deepEqual(
  splitCitations("ছত্রাকনাশক দিন [DAE-BLIGHT-01]। [X-9] (৭ দিন) [নোট]", [blight]),
  [{ text: "ছত্রাকনাশক দিন ", cited: false }, { text: "DAE-BLIGHT-01", cited: true }, { text: "। [X-9] (৭ দিন) [নোট]", cited: false }],
);
assert.deepEqual(splitCitations("কোনো সূত্র নেই", []), [{ text: "কোনো সূত্র নেই", cited: false }]);
assert.deepEqual(splitCitations("", [blight]), []);

// Model states: a sleeping model server is "waking" until the page stops re-checking; an unreachable node is "unknown".
const model = (where, ready) => ({ name: "m", where, ready, detail: "" });
assert.equal(modelState(model("model server", true), true, false), "ready");
assert.equal(modelState(model("model server", false), true, false), "waking");
assert.equal(modelState(model("model server", false), true, true), "silent");
assert.equal(modelState(model("not installed", false), true, false), "not_installed");
assert.equal(modelState(model("this node", false), true, false), "not_ready");
assert.equal(modelState(model("this node", true), false, false), "unknown");
assert.equal(modelState(undefined, true, false), "unknown");
for (const row of Object.values(fallbackModelStatus()).filter((value) => typeof value === "object")) assert.equal(modelState(row, true, false), "unknown");

// Offline fallbacks: a recorded preset keeps its labelled sample decision; a farmer's own question is never answered by it.
const preset = fallbackVoice({ preset_id: "rangpur_potato_distress" });
assert.equal(preset.orchestration?.session_id, "OFFLINE-PREVIEW");
assert.deepEqual([preset.answer?.mode, preset.answer?.engine, preset.answer?.guard], ["decision", "rules", "not_needed"]);
const typed = fallbackVoice({ text: "ধানের ব্লাস্ট রোগ হলে কী করব?" });
assert.equal(typed.orchestration, null);
assert.deepEqual([typed.status, typed.answer?.mode, typed.answer?.engine, typed.answer?.verified_from_library], ["COMPLETED", "advisory", "rules", false]);
assert.ok(typed.spoken_response_bn.includes("১৬১২৩") && typed.spoken_response_bn.includes("অফলাইন"));
assert.equal(typed.transcription.raw_transcript, "ধানের ব্লাস্ট রোগ হলে কী করব?");

// English summaries: an advisory answer is described, never translated; the blocked-sale floor is the crop's own.
assert.match(englishSummary({ ...typed, answer: { ...base, mode: "advisory", engine: "llm", guard: "passed", sources: [blight] } }), /knowledge library: Late blight of potato\.$/);
assert.match(englishSummary(typed), /does not cover.*16123/);
assert.equal(englishSummary({ ...typed, answer: null, follow_up_question_bn: "কত কেজি?" }), "কত কেজি?");
const chili = structuredClone(preset);
chili.orchestration.state.cold_storage_arbitrage_plan.circuit_breaker.production_cost_floor_bdt = 30;
assert.match(englishSummary(chili), /offer of 11 taka per kilo is below the 30 taka production cost/);
assert.match(englishSummary(preset), /below the 15 taka production cost/);

console.log("answer display: all checks passed");
