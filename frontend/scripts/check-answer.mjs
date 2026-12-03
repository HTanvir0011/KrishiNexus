// Self-check for the answer-engine display logic, run with `npm run check` (Node 22.18+ imports the .ts files directly:
// they hold type-only imports). It covers what a page shows for each answer the contract allows, and the fallbacks.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

import { fallbackModelStatus, fallbackVoice } from "../src/api/fallback.ts";
import { isUnanswered, modelState, reasonBn, refusalOf, splitCitations, viewOf } from "../src/lib/answer.ts";
import { riverLine } from "../src/lib/river.ts";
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
// A node that sends `sources: null` must not blank the page.
assert.deepEqual(splitCitations("সূত্র নেই [DAE-BLIGHT-01]", null), [{ text: "সূত্র নেই [DAE-BLIGHT-01]", cited: false }]);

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
assert.deepEqual([typed.status, typed.answer?.mode, typed.answer?.engine, typed.answer?.verified_from_library], ["COMPLETED_WITH_ERRORS", "advisory", "rules", false]);
assert.ok(isUnanswered(typed) && !isUnanswered(preset));
// Only the client's own stand-in is "unanswered": a live advisory sent as COMPLETED_WITH_ERRORS without orchestration is an answer.
assert.ok(!isUnanswered({ ...typed, unsent: undefined }));
assert.ok(typed.spoken_response_bn.includes("১৬১২৩") && typed.spoken_response_bn.includes("অফলাইন"));
assert.equal(typed.transcription.raw_transcript, "ধানের ব্লাস্ট রোগ হলে কী করব?");

// English summaries: an advisory answer is described, never translated; the blocked-sale floor is the crop's own.
const advisory = { ...typed, status: "COMPLETED", unsent: undefined };
assert.match(englishSummary({ ...advisory, answer: { ...base, mode: "advisory", engine: "llm", guard: "passed", sources: [blight] } }), /knowledge library: Late blight of potato\.$/);
assert.match(englishSummary({ ...advisory, answer: { ...base, mode: "advisory", engine: "llm", guard: "passed", verified_from_library: false } }), /does not cover.*16123/);
assert.equal(englishSummary({ ...advisory, status: "NEEDS_CLARIFICATION", answer: null, follow_up_question_bn: "কত কেজি?" }), "কত কেজি?");
assert.match(englishSummary(typed), /^The server could not be reached, so this question was not answered\..*16123\.$/);
const chili = structuredClone(preset);
chili.orchestration.state.cold_storage_arbitrage_plan.circuit_breaker.production_cost_floor_bdt = 30;
assert.match(englishSummary(chili), /offer of 11 taka per kilo is below the 30 taka production cost/);
assert.match(englishSummary(preset), /below the 15 taka production cost/);

// The node's reasons for a rules reply, said in Bangla on the farmer's phone; an unknown reason stays English only.
assert.equal(reasonBn("the advisor model is waking up; this is the rules reply"), "পরামর্শ-মডেলটি জেগে উঠছে, তাই নিয়মে লেখা উত্তরটি দেখানো হলো।");
assert.match(reasonBn("the advisor model is busy") ?? "", /^পরামর্শ-মডেলটি এখন ব্যস্ত/);
assert.match(reasonBn("the advisor model took too long") ?? "", /সময়মতো উত্তর দেয়নি/);
assert.equal(reasonBn("the reply named a price the tools did not return"), null);
// The cached preset is a fixed sample, not a rules reply to this question: its Bangla reason says so.
assert.equal(reasonBn(preset.answer.reason), "অফলাইন প্রিভিউ: আগে থেকে রাখা একটি নমুনা সিদ্ধান্ত, লাইভ এজেন্টের উত্তর নয়।");
assert.match(reasonBn("offline mode: the kiosk wrote the rules reply") ?? "", /^অফলাইন মোডে চলছে, তাই নিয়মে লেখা/);

// A refused question: a 429 waits for its Retry-After (30 s when the node gives none); another 4xx says it was not accepted.
let refusal = refusalOf({ status: 429, retryAfterS: 45, message: "Rate limit" });
assert.equal(refusal.waitS, 45);
assert.match(refusal.bn, /৪৫ সেকেন্ড পরে/);
assert.match(refusal.en, /in 45 seconds\.$/);
assert.equal(refusalOf({ status: 429 }).waitS, 30);
refusal = refusalOf({ status: 422, message: "text: too long" });
assert.deepEqual([refusal.waitS, refusal.en], [null, "The question was not accepted: text: too long"]);
assert.match(refusal.bn, /গ্রহণ করা হয়নি/);
assert.equal(refusalOf(undefined).en, "The question was not accepted.");

// The river line: GloFAS is a model, so the line says "modelled", never "measured"; only the figures present, a sign-aware
// trend, and no line at all without a figure.
const river = { discharge_m3s: 1234.6, ratio_to_30d_median: 2.13, trend_7d_pct: 18.4, forecast_peak_m3s: 1500, forecast_peak_date: "2026-12-08", data_source: "GLOFAS_LIVE" };
assert.equal(riverLine(river, "en"), "Modelled river discharge (GloFAS): 1,235 m³/s now, 2.1× its last-30-day median, up 18% on last week; forecast peak 1,500 m³/s on 8 Dec.");
assert.equal(riverLine({ ...river, discharge_m3s: null, ratio_to_30d_median: undefined, trend_7d_pct: -6.2, forecast_peak_m3s: null }, "en"), "Modelled river discharge (GloFAS): down 6% on last week.");
assert.equal(riverLine({ trend_7d_pct: 0.3 }, "en"), "Modelled river discharge (GloFAS): level with last week.");
assert.equal(riverLine({ forecast_peak_m3s: 900, forecast_peak_date: "soon" }, "en"), "Modelled river discharge (GloFAS): forecast peak 900 m³/s on soon.");
assert.equal(riverLine({ data_source: "GLOFAS_LIVE", note: "no figures" }, "en"), null);
assert.equal(riverLine(null, "en"), null);
assert.match(riverLine(river, "bn") ?? "", /^মডেলে হিসাব করা নদীপ্রবাহ \(GloFAS\): এখন ১,২৩৫ ঘনমিটার\/সেকেন্ড, .*২\.১ গুণ, গত সপ্তাহের চেয়ে ১৮% বেশি; পূর্বাভাসে সর্বোচ্চ ১,৫০০ .*।$/);

// Honesty labels in the page copy: river flow is never called measured, the comparison claims no pilot or physical network,
// and no copy says every model-written number is checked (general guidance has nothing to check against).
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
for (const path of ["story/HaorCard.tsx", "components/docs/CompareSection.tsx", "lib/river.ts"]) {
  assert.doesNotMatch(read(path), /measured river|river flow, beside|discharge beside it is measured|মাপা নদী/i, path);
}
const compare = read("components/docs/CompareSection.tsx");
assert.doesNotMatch(compare, /"Demo and pilot/);
assert.doesNotMatch(compare, /physical network", cells: \["part"/);
assert.doesNotMatch(read("components/docs/DepthMatrixSection.tsx"), /checks every number,|about half a minute/);
assert.doesNotMatch(read("components/docs/DataSafetySection.tsx"), /A language model only words the reply: each number/);
assert.doesNotMatch(read("story/AskBox.tsx"), /its numbers are checked against them\."|আর তার প্রতিটি সংখ্যা মিলিয়ে দেখা হয়।"/);

// Focus stays visible in forced colours (Windows High Contrast): the browser drops a field's focus ring there (a box-shadow),
// so a field that swaps the outline for its ring must use outline-hidden (a transparent outline the system recolours), never
// outline-none, which removes the outline in forced colours too and leaves a focused field with no indicator at all.
for (const path of readdirSync(new URL("../src/", import.meta.url), { recursive: true }).filter((p) => /\.tsx?$/.test(p))) {
  assert.doesNotMatch(read(path.replaceAll("\\", "/")), /\boutline-none\b/, `${path}: use outline-hidden so focus shows in forced colours`);
}

console.log("answer display: all checks passed");
