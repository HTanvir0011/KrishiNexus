/**
 * Typed client for the KrishiNexus FastAPI backend (Steps 1-4) plus the live agent-trace WebSocket.
 *
 * Requests go through the Vite dev proxy (same origin), or to VITE_API_BASE when set. Every call made
 * through `withFallback` degrades to a deterministic demo snapshot when the backend is unreachable,
 * so the UI never renders blank; validation errors (HTTP 4xx) are surfaced, not masked.
 */

import {
  fallbackGrade,
  fallbackLocalModels,
  fallbackModelStatus,
  fallbackPools,
  fallbackQuota,
  fallbackTelemetry,
  fallbackVoice,
} from "./fallback";

export const API_BASE: string = import.meta.env.VITE_API_BASE ?? "";

// ---------------------------------------------------------------------------
// Domain types (the subset of backend contracts the UI renders)
// ---------------------------------------------------------------------------

export type Crop = "Cardinal Potato" | "Diamant Potato" | "Green Chili" | "Brinjal" | "Boro Rice";
export type GradeableCrop = Exclude<Crop, "Boro Rice"> | "Mango" | "Banana";
export type DetectionClass = "uniform_A" | "minor_bruise" | "fungal_blight" | "undersized";
export type StepType = "THOUGHT" | "MCP_CALL" | "RAG_CRAG" | "GUARDRAIL" | "DECISION";
export type SamplePreset =
  | "high_grade_harvest"
  | "mixed_wholesale_lot"
  | "blight_affected_lot"
  | "undersized_processing_lot"
  | "field_sweep";

export interface BoundingBox {
  object_id: number;
  box: [number, number, number, number];
  class_label: DetectionClass;
  confidence: number;
  diameter_mm: number;
  defect_area_pct: number;
}

export interface GradingMetrics {
  sample_count: number;
  avg_diameter_mm: number;
  size_uniformity_pct: number;
  mechanical_bruising_pct: number;
  rot_blight_risk_pct: number;
  estimated_moisture_pct: number;
  undersized_pct: number;
}

export interface DigitalCertificate {
  cert_id: string;
  issued_at: string;
  grade: string;
  inspector_model_version: string;
  inference_backend: string;
  sha256_payload_hash: string;
  verification_hash: string;
}

export interface GradeCropResult {
  crop: GradeableCrop;
  district: string | null;
  source: string;
  inference_backend: string;
  inspector_model_version: string;
  frame_size: [number, number];
  video_frames_analyzed: number;
  bounding_boxes: BoundingBox[];
  metrics: GradingMetrics;
  assigned_grade: string;
  grade_letter: "A" | "B" | "C";
  grading_reasons: string[];
  warnings: string[];
  /** Metric keys assumed rather than measured (moisture always; sizes without a scale). Older nodes omit it. */
  assumed_metrics?: string[];
  price_premium_pct: number;
  premium_basis: string;
  digital_certificate: DigitalCertificate;
  latency_ms: number;
}

export interface TraceEvent {
  session_id: string;
  seq: number;
  timestamp: string;
  agent_name: string;
  step_type: StepType;
  tool_name: string | null;
  payload_summary: string;
  latency_ms: number;
  token_saved: number;
  data: Record<string, unknown>;
}

export interface PoolMatch {
  pool_id: string;
  upazila: string;
  current_kg: number;
  after_join_kg: number;
  capacity_kg: number;
  fill_pct_after_join: number;
  neighbor_farmers: number;
  will_trigger_dispatch: boolean;
}

export interface SyndicatePlan {
  farmer_offer_tk_per_kg: number | null;
  dam_grower_tk_per_kg: number;
  dam_wholesale_tk_per_kg: number;
  dam_retail_tk_per_kg: number;
  markup_pct: number;
  severity: string;
  aratdar_share_of_bepari_marketing_cost_pct: number;
  aratdar_take_tk_per_kg: number;
  aratdar_grading_spend_tk_per_kg: number;
  best_hub_name: string;
  best_hub_type: string;
  best_hub_district: string;
  pooled_transport_tk_per_kg: number;
  b2b_net_tk_per_kg: number;
  lot_value_b2b_tk: number;
  pool: PoolMatch | null;
  anomaly_alert: string;
}

export interface MicroCredit {
  credit_limit_bdt: number;
  annual_rate: number;
  tenor_months: number;
}

export interface CircuitBreaker {
  verdict: string;
  circuit_tripped: boolean;
  storage_branch_value_bdt: number;
  spot_branch_value_bdt: number;
  delta_pi_bdt: number;
  production_cost_floor_bdt: number;
  break_even_future_price_bdt: number;
  micro_credit: MicroCredit | null;
}

export interface StorageFacility {
  facility_id: string;
  name: string;
  road_distance_km: number;
  tariff_tk_per_kg: number;
  handling_fee_tk_per_kg: number;
  open_smallholder_quota_mt: number;
  chamber_temperature_f: number;
  chamber_rh_pct: number;
  chamber_in_optimal_band: boolean;
  power_source: string;
}

export interface ColdChainPlan {
  decision: "SELL_POOLED_B2B" | "STORE_AND_FINANCE" | "STORE" | "SELL_SPOT";
  horizon_days: number;
  expected_future_price_tk_per_kg: number | null;
  lambda_rot: number | null;
  facility: StorageFacility | null;
  circuit_breaker: CircuitBreaker | null;
  store_vs_b2b_delta_tk: number | null;
  b2b_net_tk_per_kg: number;
  distress_sale_blocked: boolean;
  block_reason: string | null;
  reservation: { receipt_id: string | null; status: string; facility_name: string } | null;
  projected_net_tk_per_kg: number;
  math_trace: string[];
}

export interface ScoreComponent {
  name: string;
  points: number;
  max_points: number;
  evidence: string;
}

/**
 * River discharge near the farmer (GloFAS through Open-Meteo): corroboration beside the flood alert, never a decision.
 * Compared with the river's own last 30 days, not with a danger level. Older nodes omit it; any figure may be missing.
 */
export interface RiverSignal {
  discharge_m3s?: number | null;
  trend_7d_pct?: number | null;
  forecast_peak_m3s?: number | null;
  forecast_peak_date?: string | null;
  ratio_to_30d_median?: number | null;
  data_source?: string | null;
  note?: string | null;
}

export interface ClimateCreditReport {
  temperature_c: number;
  relative_humidity_pct: number;
  weather_source: string;
  rain_next_72h_mm: number;
  storm_warnings: string[];
  flood_applicable: boolean;
  flood_alert_level: string | null;
  flood_breach_probability_pct: number | null;
  sar_backscatter_db: number | null;
  seventy_two_hour_clearance: boolean;
  fungal_risk_pct: number;
  credit_score: number;
  score_band: string;
  score_components: ScoreComponent[];
  loan_eligible: boolean;
  loan_amount_tk: number;
  annual_rate_pct: number;
  tenor_months: number;
  collateral: string;
  lender_model: string;
  river?: RiverSignal | null;
}

export interface AnswerSource {
  doc_id: string;
  title: string;
}

/**
 * Who worded a Bangla reply and what it was checked against (backend schemas/answer_models.py). The tools decide; a
 * language model only words the reply, and its text is shown only when its numbers and decision match the tools'.
 * Older nodes send no AnswerMeta at all, so every reader treats it as optional.
 */
export interface AnswerMeta {
  /** decision: a sell/store/flood plan; advisory: a farming question answered from the library; clarification: the node asked back. */
  mode: "decision" | "advisory" | "clarification";
  engine: "llm" | "rules";
  model?: string | null;
  runtime?: string | null;
  /** passed: the model's numbers and decision match the tools'; replaced: they did not, so the rules reply is shown. */
  guard: "passed" | "replaced" | "not_needed";
  reason: string;
  sources: AnswerSource[];
  /** False when the reply is general guidance the knowledge library does not cover. */
  verified_from_library: boolean;
  latency_ms?: number | null;
  tokens_per_s?: number | null;
}

export interface ModelReadiness {
  name: string;
  /** "unknown" never comes from a node: it is this client's stand-in when the node did not answer. */
  where: "this node" | "model server" | "not installed" | "unknown";
  ready: boolean;
  detail: string;
}

/** GET /edge/model-status: the models behind the node and whether each can answer right now. */
export interface ModelStatusReport {
  detector: ModelReadiness;
  speech_to_text: ModelReadiness;
  dialect_retriever: ModelReadiness;
  advisor: ModelReadiness;
  price_forecast: ModelReadiness;
  checked_at: string;
}

export interface QualityCertificate {
  certificate_id: string;
  grade: string;
  market_grade: "A" | "B" | "C";
  grade_score: number;
  sha256_digest: string;
  detections: number;
  edge_certificate_id: string | null;
  metrics: { size_uniformity_pct: number; bruising_pct: number; rot_blight_risk_pct: number; moisture_pct: number };
}

export interface AgentState {
  session_id: string;
  farmer_id: string;
  scrubbed_query: string;
  district: string;
  upazila: string;
  crop: Crop;
  quantity_kg: number;
  farmer_offer_tk_per_kg: number | null;
  compression_report: { original_tokens?: number; compressed_tokens?: number; reduction_factor?: number };
  rag_crag_result: { verdict: string; confidence: number; intents: string[]; dialect: string } | null;
  optical_grade_cert: QualityCertificate | null;
  syndicate_bypass_plan: SyndicatePlan | null;
  cold_storage_arbitrage_plan: ColdChainPlan | null;
  climate_credit_report: ClimateCreditReport | null;
  final_bangla_voice_response: string;
  answer_meta?: AnswerMeta | null;
  requires_farmer_voice_approval: boolean;
  node_path: string[];
  errors: string[];
  trace_events: TraceEvent[];
}

export interface OrchestrateResponse {
  session_id: string;
  status: string;
  graph_path: string[];
  latency_ms: number;
  trace_event_count: number;
  state: AgentState;
}

export interface VoiceEntities {
  crop: Crop | null;
  crop_local_term: string | null;
  quantity_kg: number | null;
  district: string | null;
  upazila: string | null;
  offered_faria_price_bdt: number | null;
  middleman_role: string | null;
  intent: string;
  quantity_expression?: string | null;
  concepts?: string[];
}

export interface VoiceInteractResponse {
  status: "COMPLETED" | "COMPLETED_WITH_ERRORS" | "NEEDS_CLARIFICATION";
  transcription: {
    dialect: string;
    raw_transcript: string;
    scrubbed_transcript: string;
    normalized_text: string;
    pii_entities: string[];
    entities: VoiceEntities;
  };
  grading: GradeCropResult | null;
  orchestration: OrchestrateResponse | null;
  spoken_response_bn: string;
  voice: { ssml: string; pronunciation_guide: { term: string; ipa: string; romanized: string }[]; estimated_duration_s: number };
  follow_up_question_bn: string | null;
  /** Who worded spoken_response_bn. An advisory answer has status COMPLETED, no orchestration and answer.mode "advisory". */
  answer?: AnswerMeta | null;
  /** Client only, never sent by a node: fallback.ts's stand-in for a question the node never received. */
  unsent?: true;
}

export interface PoolLot {
  farmer_id: string;
  weight_kg: number;
  grade: "A" | "B" | "C";
  distance_km: number;
  source: "seed" | "farmer";
}

export interface PoolView {
  pool_id: string;
  district: string;
  upazila: string;
  union: string;
  crop: Crop;
  status: "OPEN" | "DISPATCHED";
  capacity_kg: number;
  loaded_kg: number;
  remaining_kg: number;
  fill_pct: number;
  smallholders: number;
  roster_size: number;
  union_radius_km: number;
  dispatch: {
    truck_booking_id: string;
    buyer_name: string;
    buyer_type: string;
    contract_price_tk_per_kg: number;
    contract_value_tk: number;
    escrow_id: string;
    escrow_amount_tk: number;
    eta_hours: number;
    rerouted_from?: string | null;
  } | null;
  lots: PoolLot[];
  recent_events?: { seq: number; event_type: string; at: string; data: Record<string, unknown> }[];
}

export type HubType = "URBAN_RETAIL_CHAIN" | "WHOLESALE_ARAT" | "WFP_AGGREGATION_CENTRE" | "AGRO_PROCESSOR";
export type LotGrade = "A" | "B" | "C";
export type Wallet = "bKash" | "Nagad" | "Rocket" | "Upay";
/** Payout wallets for a direct sale and for sign-up (the truckload lock still offers bKash and Nagad only). */
export const WALLET_PROVIDERS: Wallet[] = ["bKash", "Nagad", "Rocket", "Upay"];

export interface Bid {
  rank: number;
  bid_id: string;
  hub_id: string;
  hub_name: string;
  hub_type: HubType;
  district: string;
  road_distance_km: number;
  transit_hours: number;
  hub_price_tk_per_kg: number;
  transport_cost_tk_per_kg: number;
  fees_tk_per_kg: number;
  transit_loss_pct: number;
  net_payout_tk_per_kg: number;
  net_payout_total_tk: number;
  below_cost_floor: boolean;
}

export interface BidBoard {
  crop: Crop;
  origin_district: string;
  grade: LotGrade;
  weight_kg: number;
  market_date: string;
  valid_until: string;
  farmgate_baseline_tk_per_kg: number;
  production_cost_floor_tk_per_kg: number;
  bids: Bid[];
  data_source: "MODELLED_BIDS";
  note: string;
}

export interface EscrowReceipt {
  escrow_id: string;
  bid_id: string;
  status: "HELD";
  simulated: true;
  hub_id: string;
  buyer_name: string;
  buyer_type: HubType;
  weight_kg: number;
  net_payout_tk_per_kg: number;
  amount_tk: number;
  below_cost_floor: boolean;
  wallet: Wallet;
  wallet_masked: string;
  release_condition: string;
  locked_at: string;
  note: string;
  signature: string;
}

export interface JoinPoolResult {
  accepted: boolean;
  idempotent_replay: boolean;
  accepted_kg: number;
  message: string;
  pool: PoolView;
}

export interface ChamberTelemetry {
  facility_id: string;
  facility_name: string;
  chamber_id: string;
  stored_crop: string;
  stored_tons: number;
  temperature_c: number;
  temperature_f: number;
  relative_humidity_pct: number;
  co2_ppm: number;
  power_source: "GRID" | "DIESEL_GENERATOR" | "OUTAGE";
  rot_risk_pct: number;
  alerts: string[];
  simulated_anomaly_active: boolean;
}

export interface QuotaFacility {
  facility_id: string;
  name: string;
  district: string;
  chambers: number;
  total_capacity_mt: number;
  trader_quota_mt: number;
  owner_quota_mt: number;
  farmer_quota_mt: number;
  farmer_quota_booked_mt: number;
  open_smallholder_quota_mt: number;
  tariff_tk_per_kg: number;
  power_status: string;
}

export interface QuotaResult {
  district: string;
  facilities: QuotaFacility[];
  total_open_smallholder_quota_mt: number;
}

export interface SimulateAnomalyResponse {
  anomaly: { anomaly_id: string; anomaly_type: string; target: string };
  message: string;
  impact_tool: string;
  impact_preview: Record<string, unknown>;
}

export interface SarFloodReport {
  upazilas_checked: number;
  rows: { upazila: string; district: string; breach_probability_pct: number; alert_level: string; sar_backscatter_db: number }[];
  voice_alerts: { upazila: string; alert_level: string; recipients: number; message_bn: string }[];
  early_harvest_dispatches: string[];
}

export interface McpTool {
  server: string;
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
}

export interface AdapterScoreRow {
  metric: string;
  target: number | null;
  adapter: number;
  baseline: number | null;
  meets_target: boolean | null;
}

export interface LocalModelsReport {
  runtimes: { runtime: string; endpoint: string; reachable: boolean; models: string[] }[];
  models: {
    key: string;
    display_name: string;
    ollama_tag: string;
    quantization: string;
    role: string;
    lora_adapter: string | null;
    telemetry: { vram_mb: number; decode_tokens_per_s: number; fits_on_accelerator: boolean };
  }[];
  lora_adapter: {
    name: string;
    status: string;
    rank: number;
    /** Measured on the held-out test split by the training run; present only when the adapter is installed. */
    eval_summary?: AdapterScoreRow[] | null;
    /** The same split scored on the deployed GGUF through Ollama: the model the app actually runs. */
    deployed_eval_summary?: AdapterScoreRow[] | null;
    dataset: {
      total_examples: number;
      by_category: Record<string, number>;
      train_examples?: number;
      val_examples?: number;
      test_examples?: number;
    };
  };
}

export interface PriceMonitorReport {
  status: "installed" | "not_installed";
  division: string;
  divisions: string[];
  series: {
    key: string;
    staple: string;
    division: string;
    unit: string;
    last_month: string;
    last_price_tk: number;
    change_1m_pct: number | null;
    change_12m_pct: number | null;
    forecast: { month: string; price_tk: number }[];
    history: [string, number][];
  }[];
  model_chosen_on_validation: string | null;
  data_through: string | null;
  /** The chosen model's and the "no change" forecast's error on the held-out test year, from the run's report. */
  test_mean_smape: { chosen: number; naive: number } | null;
  margin_flags: { series: string; month: string; margin_pct: number; z: number | null; isolation_forest: boolean; reported_window: string | null }[];
  source: { name: string; licence: string; sha256: string; hdx_last_modified?: string } | null;
  note: string;
}

export interface LocalInferenceResult {
  display_name: string;
  runtime: string;
  generated_by: string;
  telemetry_source: "measured" | "modelled";
  output_text: string;
  latency_ms: number;
  tokens_per_s: number;
  grounded_prompt: string | null;
}

export interface HoldoutReport {
  generated_at: string;
  duration_ms: number;
  probes: number;
  top1_gold: number;
  top3_gold: number;
  by_kind: Record<string, { n: number; top1: number; top3: number }>;
  by_dialect: Record<string, { n: number; top1: number }>;
  misses: { kind: string; gold: string; got: string; question: string }[];
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  /** `detail` is the body's raw `detail` (a FastAPI 422 sends a list of field errors); `retryAfterS` is a 429's Retry-After. */
  constructor(public readonly status: number, message: string, public readonly detail?: unknown, public readonly retryAfterS?: number) {
    super(message);
  }
}

/** A FastAPI 422 field error; `input` (what was typed, perhaps a national ID) is never shown. */
export interface FieldError {
  loc: (string | number)[];
  msg: string;
}

export interface Result<T> {
  data: T;
  live: boolean;
  error?: string;
  /** The HTTP status of a refused call, when a page needs to tell "no such route" from "no answer". */
  status?: number;
}

// The demo session token (auth.py), kept across reloads; storage can throw in private windows, so it is optional.
const TOKEN_KEY = "knx.session";
let sessionToken: string | null = (() => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
})();

export function setSessionToken(token: string | null): void {
  sessionToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Not persisted: the session lasts until the tab closes.
  }
}

export const hasSessionToken = () => sessionToken !== null;
export const getSessionToken = () => sessionToken;

// store.ts registers this once (it imports this module, so a callback avoids an import cycle).
let onSessionExpired: (() => void) | null = null;
export const setOnSessionExpired = (handler: () => void) => {
  onSessionExpired = handler;
};

async function request<T>(path: string, init?: RequestInit, timeoutMs = 120_000): Promise<T> {
  const sent = sessionToken;
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(sent ? { Authorization: `Bearer ${sent}` } : {}),
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    // A 401 on a token that is still the current one: the session expired or the demo was wiped. Fires once, as later calls carry no token.
    // /auth/me is left to restoreSession, which retries through a wake-up and logs out itself.
    if (response.status === 401 && sent && sent === sessionToken && path !== "/auth/login" && path !== "/auth/me") {
      setSessionToken(null);
      onSessionExpired?.();
    }
    let detail = response.statusText;
    let raw: unknown;
    try {
      const body = (await response.json()) as { detail?: unknown };
      raw = body.detail;
      // Field errors read as "field: message", so the submitted value (which 422 echoes back) never reaches a toast.
      detail = typeof raw === "string" ? raw
        : Array.isArray(raw) ? (raw as FieldError[]).map((e) => `${e.loc?.at(-1) ?? ""}: ${e.msg}`).join("; ")
        : JSON.stringify(raw ?? body);
    } catch {
      detail = `${response.status} ${response.statusText}`;
    }
    throw new ApiError(response.status, detail, raw, Number(response.headers.get("Retry-After")) || undefined);
  }
  return (await response.json()) as T;
}

const post = <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(body) });

/** Run a live call; on network/5xx failure return the deterministic fallback instead. */
export async function withFallback<T>(live: () => Promise<T>, fallback: () => T): Promise<Result<T>> {
  try {
    return { data: await live(), live: true };
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) throw error;
    return { data: fallback(), live: false, error: error instanceof Error ? error.message : String(error) };
  }
}

interface JsonRpcReply<T> {
  result?: { structuredContent?: T; isError?: boolean; content?: { text: string }[] };
  error?: { code: number; message: string; data?: unknown };
}

export async function mcpCall<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const reply = await post<JsonRpcReply<T>>("/mcp/call", {
    jsonrpc: "2.0",
    id: Date.now(),
    method: "tools/call",
    params: { name, arguments: args },
  });
  if (reply.error) throw new ApiError(400, `${reply.error.message}: ${JSON.stringify(reply.error.data ?? "")}`);
  if (!reply.result || reply.result.isError || !reply.result.structuredContent) {
    throw new ApiError(422, reply.result?.content?.[0]?.text ?? "MCP tool returned no structured content");
  }
  return reply.result.structuredContent;
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

let warmSent = false;

export interface VoiceInteractBody {
  preset_id?: string;
  text?: string;
  audio_base64?: string;
  district?: string;
  upazila?: string;
  farmer_id?: string;
  grade_sample_preset?: SamplePreset;
  edge_certificate_id?: string;
  offline_mode?: boolean;
  session_id?: string;
}

export const api = {
  health: () => request<{ status: string; mcp_servers: number; tools: number; active_anomalies: number; speech_to_text?: boolean }>("/health", undefined, 4_000),

  verifyCertificate: (certId: string) =>
    post<{ cert_id: string; known: boolean; payload_hash_valid: boolean; signature_valid: boolean; tampered: boolean; warnings: string[] }>("/edge/verify-certificate", { cert_id: certId }),

  voiceInteract: (body: VoiceInteractBody) =>
    withFallback(() => post<VoiceInteractResponse>("/edge/voice-interact", body), () => fallbackVoice(body)),

  gradeCrop: (crop: GradeableCrop, preset: SamplePreset, district: string, farmerId?: string) =>
    withFallback(
      () => post<GradeCropResult>("/edge/grade-crop", { crop, sample_preset: preset, district, farmer_id: farmerId }),
      () => fallbackGrade(crop, preset),
    ),

  /** A real photo has no offline stand-in: errors surface instead of a fallback grade. */
  gradePhoto: (crop: GradeableCrop, imageBase64: string, district: string, frameWidthMm: number) =>
    post<GradeCropResult>("/edge/grade-crop", { crop, image_base64: imageBase64, district, frame_width_mm: frameWidthMm || undefined }),

  orchestrate: (body: Record<string, unknown>) => post<OrchestrateResponse>("/agents/orchestrate", body),

  truckPools: () => withFallback(() => request<PoolView[]>("/automation/truck-pools"), fallbackPools),

  joinPool: (body: { cluster_id: string; farmer_id: string; crop: Crop; weight_kg: number; grade: string }) =>
    post<JoinPoolResult>("/automation/truck-pools/join", body),

  resetPools: () => post<PoolView[]>("/automation/truck-pools/reset", {}),
  transitCheck: (poolId: string, transitTempC: number) =>
    post<PoolView>(`/automation/truck-pools/${encodeURIComponent(poolId)}/transit-check`, { transit_temp_c: transitTempC }),

  chamberTelemetry: (facilityId: string, chamberId: string) =>
    withFallback(
      () => mcpCall<ChamberTelemetry>("get_chamber_telemetry", { facility_id: facilityId, chamber_id: chamberId }),
      () => fallbackTelemetry(facilityId, chamberId),
    ),

  coldStorageQuota: (district: string) =>
    withFallback(
      () => mcpCall<QuotaResult>("query_cold_storage_quota", { district, radius_km: 60, tons_needed: 1 }),
      () => fallbackQuota(district),
    ),

  /** Facility-wide cut (all chambers) so coldchain-iot-mcp re-routes smallholder allocations elsewhere. */
  /** One chamber or (no chamberId) the whole plant; generatorFailed false = grid lost but the diesel backup starts. */
  simulatePowerCut: (facilityId: string, opts: { chamberId?: string; generatorFailed?: boolean } = {}) =>
    post<SimulateAnomalyResponse>("/mcp/simulate-anomaly", {
      anomaly_type: "cold_chamber_power_cut",
      facility_id: facilityId,
      ...(opts.chamberId ? { chamber_id: opts.chamberId } : {}),
      generator_failed: opts.generatorFailed ?? true,
      elapsed_minutes: 300,
    }),

  simulateFlashFlood: (upazila = "Tahirpur") =>
    post<SimulateAnomalyResponse>("/mcp/simulate-anomaly", {
      anomaly_type: "haor_flash_flood",
      upazila,
      upstream_rainfall_72h_mm: 320,
      sar_water_backscatter_db: -19.5,
    }),

  clearAnomalies: () => request<{ cleared: number }>("/mcp/anomalies", { method: "DELETE" }),

  sarFloodCheck: () => post<SarFloodReport>("/automation/n8n/hourly-sar-flood-check", {}),

  guardrailsVerify: (body: Record<string, unknown>) => post<Record<string, unknown>>("/guardrails/verify", body),

  mcpTools: () => request<{ count: number; servers: string[]; tools: McpTool[] }>("/mcp/tools"),

  localModels: () => withFallback(() => request<LocalModelsReport>("/edge/local-models"), fallbackLocalModels),
  /** Never throws: an older node (404), a sleeping host, a lost network or a body that is not a report all read as "status unknown". */
  modelStatus: (): Promise<Result<ModelStatusReport>> =>
    request<ModelStatusReport>("/edge/model-status", undefined, 12_000).then(
      (data) => (data && typeof data === "object" ? { data, live: true }
        : { data: fallbackModelStatus(), live: false, error: "The node's model status is not a report" }),
      (error: unknown) => ({ data: fallbackModelStatus(), live: false, error: error instanceof Error ? error.message : String(error),
                             status: error instanceof ApiError ? error.status : undefined }),
    ),
  /** Asks sleeping model servers to start (202 at once), at most once per page load; an older node's 404 is ignored. */
  warm: (): void => {
    if (warmSent) return;
    warmSent = true;
    request<unknown>("/edge/warm", { method: "POST" }, 8_000).catch(() => undefined);
  },
  localInference: (prompt: string, model_name: string) => post<LocalInferenceResult>("/edge/local-inference", { prompt, model_name }),
  priceMonitor: (division: string) => request<PriceMonitorReport>(`/market/price-monitor?division=${encodeURIComponent(division)}`),
  marketBids: (crop: Crop, district: string, weightKg: number, grade: LotGrade) =>
    request<BidBoard>(`/market/bids?crop=${encodeURIComponent(crop)}&district=${encodeURIComponent(district)}&weight_kg=${weightKg}&grade=${grade}`),
  lockBid: (body: { crop: Crop; origin_district: string; weight_kg: number; grade: LotGrade; hub_id: string; wallet: Wallet;
                    wallet_number: string; farmer_id: string }) => post<EscrowReceipt>("/market/bids/lock", body),

  mcpServers: () => request<McpServerInfo[]>("/mcp/servers"),
  compress: (raw_context: string) => post<CompressReport>("/optimization/compress", { raw_context }),
  ragQuery: (query: string, district?: string, crop?: Crop) => post<RagQueryReport>("/rag/query", { query, district, crop }),
  promptsRegistry: () => request<PromptRegistryListing>("/prompts/registry?include_xml=false"),
  evalMetrics: (refresh = false) => request<RagasReport>(`/evals/metrics${refresh ? "?refresh=true" : ""}`),
  holdoutProbe: () => request<HoldoutReport>("/evals/holdout?refresh=true"),
  runRegression: (sampleSize: number) => post<RegressionReport>("/evals/run-regression", { sample_size: sampleSize }),

  demoUsers: () => request<AuthUser[]>("/auth/demo-users", undefined, 8_000),
  login: (userId: string, password?: string) => post<AuthSession>("/auth/login", { user_id: userId, password }),
  /** Self sign-up: farmers, buyers and drivers are ACTIVE with a session; co-op, cold-storage and bank accounts wait for an admin. */
  register: (body: RegisterBody) => post<RegisterResult>("/auth/register", body),
  me: () => request<AuthUser>("/auth/me", undefined, 8_000),
  adminUsers: () => request<AuthUser[]>("/auth/admin/users"),
  adminOverview: () => request<AdminOverview>("/auth/admin/overview"),
  adminCreateUser: (body: Pick<AuthUser, "name" | "role" | "district" | "title"> & { password?: string }) => post<AuthUser>("/auth/admin/users", body),
  adminUpdateUser: (userId: string, patch: Partial<Omit<AuthUser, "user_id">> & { password?: string }) =>
    request<AuthUser>(`/auth/admin/users/${encodeURIComponent(userId)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  adminDeleteUser: (userId: string) => request<{ deleted: string }>(`/auth/admin/users/${encodeURIComponent(userId)}`, { method: "DELETE" }),
  adminResetUsers: () => post<AuthUser[]>("/auth/admin/users/reset", {}),
  sendFeedback: (body: { useful: boolean; comment?: string; session_id?: string; lang: "bn" | "en"; context?: "farmer_decision" | "general" }) =>
    post<FeedbackItem>("/feedback", body),
  adminFeedback: () => request<FeedbackSummary>("/auth/admin/feedback"),
  /** Cold-storage desk (Himagar OS): a facility's chambers, a signed pooled slot booking, and remaining shelf life. */
  facilityQuota: (district: string) =>
    mcpCall<QuotaResult>("query_cold_storage_quota", { district, radius_km: 60, tons_needed: 1 }),
  reserveStorage: (body: { cluster_id: string; facility_id: string; tons: number; farmer_count: number }) =>
    mcpCall<StorageReservation>("reserve_collective_storage_slot", body),
  shelfLife: (body: { crop: Crop; grade: "A" | "B" | "C"; transit_temp_c: number; rh_pct: number }) =>
    mcpCall<ShelfLifeResult>("calculate_dynamic_shelf_life", body),
  /** Direct marketplace (backend marketplace.py): every call needs a session; the backend checks the role. */
  marketLots: () => request<MarketLot[]>("/market/lots"),
  listLot: (body: { crop: Crop; grade: "A" | "B" | "C"; weight_kg: number; district: string; upazila?: string; asking_price_tk_per_kg?: number; note?: string }) =>
    post<MarketLot>("/market/lots", body),
  placeBid: (lotId: string, price: number, note?: string) => post<MarketLot>(`/market/lots/${encodeURIComponent(lotId)}/bids`, { price_tk_per_kg: price, note }),
  acceptBid: (lotId: string, body: { bid_id: string; wallet: Wallet; wallet_number: string; accept_below_floor?: boolean }) =>
    post<MarketLot>(`/market/lots/${encodeURIComponent(lotId)}/accept`, body),
  cancelLot: (lotId: string) => post<MarketLot>(`/market/lots/${encodeURIComponent(lotId)}/cancel`, {}),
  deliveries: () => request<MarketLot[]>("/market/deliveries"),
  deliveryStep: (lotId: string, step: "claim" | "pickup" | "deliver") => post<MarketLot>(`/market/deliveries/${encodeURIComponent(lotId)}/${step}`, {}),
  reportTemperature: (lotId: string, temp_c: number, rh_pct: number) =>
    post<MarketLot>(`/market/deliveries/${encodeURIComponent(lotId)}/temperature`, { temp_c, rh_pct }),
  /** Market events after `since` (public), for when the live stream is refused; `seq` is the latest event's number. */
  marketEvents: (since: number) => request<{ seq: number; events: MarketEvent[] }>(`/market/events?since=${since}`, undefined, 8_000),
  /** The job's driver, while ASSIGNED or PICKED_UP; the node keeps one position per 10 s and shows it rounded to 0.01°. */
  shareLocation: (lotId: string, body: { lat: number; lng: number; accuracy_m?: number; speed_kmh?: number }) =>
    post<unknown>(`/market/deliveries/${encodeURIComponent(lotId)}/location`, body),
  resetMarket: () => post<MarketLot[]>("/market/reset", {}),
  raiseDispute: (lotId: string, kind: DisputeKind, note: string) => post<MarketLot>(`/market/lots/${encodeURIComponent(lotId)}/disputes`, { kind, note }),
  disputes: () => request<Dispute[]>("/market/disputes"),
  resolveDispute: (disputeId: string, resolution: Resolution, note: string) =>
    post<MarketLot>(`/market/disputes/${encodeURIComponent(disputeId)}/resolve`, { resolution, note }),
  ledger: () => request<LedgerRow[]>("/market/ledger"),
  adminEscrows: () => request<(EscrowReceipt & { farmer_id: string })[]>("/auth/admin/escrows"),
  anomalies: () => request<ActiveAnomaly[]>("/mcp/anomalies"),
  clearAnomaly: (anomalyId: string) => request<{ cleared: string }>(`/mcp/anomalies/${encodeURIComponent(anomalyId)}`, { method: "DELETE" }),
  traceHistory: (limit = 150) => request<TraceEvent[]>(`/agents/trace-history?limit=${limit}`),
};

export interface MarketBid {
  bid_id: string;
  buyer_id: string;
  buyer_name: string;
  buyer_district: string;
  price_tk_per_kg: number;
  note: string;
  placed_at: string;
  status: "ACTIVE" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
}

export type DisputeKind = "PAYMENT_NOT_RECEIVED" | "WRONG_AMOUNT" | "DELIVERY_PROBLEM" | "QUALITY_MISMATCH" | "OTHER";
export type Resolution = "RELEASE_TO_FARMER" | "REFUND_TO_BUYER" | "KEEP_HOLDING" | "NO_CHANGE";

/** A problem a farmer, buyer or driver reported on a sale; the bank resolves it (marketplace.py). */
export interface Dispute {
  dispute_id: string;
  lot_id: string;
  raised_by: string;
  raised_by_name: string;
  raised_by_role: string;
  kind: DisputeKind;
  note: string;
  status: "OPEN" | "RESOLVED";
  opened_at: string;
  resolution: Resolution | null;
  resolution_note: string;
  resolved_by: string | null;
  resolved_at: string | null;
}

/** One payment the bank holds or held: a direct sale or a 1-tap truckload lock (both simulated). */
export interface LedgerRow {
  escrow_id: string;
  kind: "Direct sale" | "Truckload lock";
  lot_id: string | null;
  crop: string;
  weight_kg: number;
  farmer: string;
  buyer: string;
  amount_tk: number;
  wallet: string;
  wallet_masked: string;
  status: "HELD" | "RELEASED" | "REFUNDED";
  locked_at: string;
  settled_at: string | null;
  open_disputes: number;
  at_risk: boolean;
  below_floor: boolean;
}

export interface MarketLot {
  lot_id: string;
  farmer_id: string;
  farmer_name: string;
  crop: Crop;
  grade: "A" | "B" | "C";
  weight_kg: number;
  district: string;
  upazila: string;
  asking_price_tk_per_kg: number | null;
  floor_tk_per_kg: number;
  certificate_id: string | null;
  note: string;
  listed_at: string;
  status: "OPEN" | "SOLD" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";
  bids: MarketBid[];
  accepted_bid_id: string | null;
  escrow: { escrow_id: string; amount_tk: number; wallet: Wallet; wallet_masked: string; status: "HELD" | "RELEASED" | "REFUNDED"; locked_at: string; released_at: string | null; refunded_at?: string | null; signature: string } | null;
  disputes: Dispute[];
  delivery: {
    status: "AWAITING_DRIVER" | "ASSIGNED" | "PICKED_UP" | "DELIVERED";
    origin_district: string;
    destination_district: string;
    distance_km: number;
    eta_hours: number;
    driver_id: string | null;
    driver_name: string | null;
    last_temp_c: number | null;
    last_rh_pct: number | null;
    shelf_life_hours: number | null;
    at_risk: boolean;
    events: { at: string; kind: string; detail: string }[];
    /** The truck's last shared position (coarse), when the driver shares it. */
    position?: TruckPosition | null;
  } | null;
}

export interface TruckPosition {
  lat: number;
  lng: number;
  accuracy_m: number | null;
  at: string;
  km_to_destination: number;
  eta_hours_left: number;
}

export type MarketEventKind =
  | "lot_listed" | "bid_placed" | "lot_sold" | "lot_cancelled" | "job_claimed" | "picked_up" | "temperature_logged"
  | "location" | "delivered" | "dispute_opened" | "dispute_resolved" | "market_reset";

/**
 * One `market` event from GET /market/stream (its SSE id is `seq`). Numbering starts at the node's boot time in ms and
 * then counts up by one, so a jump means missed events; market_reset has no lot, so its lot fields are null.
 */
export interface MarketEvent {
  seq: number;
  kind: MarketEventKind;
  lot_id: string | null;
  crop: string | null;
  status: string | null;
  delivery_status: string | null;
  at: string;
}

export interface StorageReservation {
  status: "CONFIRMED" | "PARTIAL" | "REJECTED";
  receipt_id: string | null;
  cluster_id: string;
  facility_id: string;
  facility_name: string;
  requested_tons: number;
  reserved_tons: number;
  waitlisted_tons: number;
  farmer_count: number;
  bags_50kg: number;
  tariff_tk_per_kg: number;
  total_charge_tk: number;
  per_farmer_charge_tk: number;
  valid_from: string | null;
  valid_until: string | null;
  remaining_open_quota_mt: number;
  receipt_signature: string | null;
}

export interface ShelfLifeResult {
  crop: Crop;
  grade: "A" | "B" | "C";
  transit_temp_c: number;
  rh_pct: number;
  remaining_shelf_life_days: number;
  remaining_shelf_life_hours: number;
  lambda_rot: number;
  chilling_injury_risk: boolean;
  storage_advice: string[];
}

export interface FeedbackItem {
  feedback_id: string;
  at: string;
  useful: boolean;
  comment: string;
  context: "farmer_decision" | "general";
  session_id: string | null;
  lang: "bn" | "en";
  user_id: string | null;
  role: string | null;
  pii_hidden: number;
}

export interface FeedbackSummary {
  total: number;
  useful: number;
  useful_pct: number | null;
  by_role: Record<string, number>;
  items: FeedbackItem[];
}

export interface ActiveAnomaly {
  anomaly_id: string;
  anomaly_type: "cold_chamber_power_cut" | "haor_flash_flood";
  target: string;
  params: Record<string, unknown>;
  activated_at: string;
  expires_at: string;
}

export type Role = "farmer" | "coop" | "storage" | "buyer" | "bank" | "driver" | "judge" | "admin";

export interface AuthUser {
  user_id: string;
  name: string;
  role: Role;
  district: string;
  title: string;
  active: boolean;
  /** Self-registered accounts only: the identity numbers are kept hashed, so only these masked forms come back. */
  kyc?: Kyc | null;
  pending_review?: boolean;
  self_registered?: boolean;
}

export interface Kyc {
  nid_last4: string;
  phone_masked: string;
  wallet_provider: Wallet;
  wallet_masked: string;
  registered_at: string;
  verified: boolean;
}

export type SignupRole = "farmer" | "buyer" | "driver" | "coop" | "storage" | "bank";

export interface RegisterBody {
  name: string;
  role: SignupRole;
  district: string;
  upazila?: string;
  organization?: string;
  phone: string;
  nid: string;
  wallet_provider: Wallet;
  wallet_number: string;
  password: string;
  consent: true;
}

export interface RegisterResult {
  status: "ACTIVE" | "PENDING_REVIEW";
  user: AuthUser;
  session: AuthSession | null;
}

export interface AuthSession {
  token: string;
  expires_in_s: number;
  user: AuthUser;
}

export interface AdminOverview {
  users_by_role: Record<Role, number>;
  active_users: number;
  truck_pools: number;
  lots_in_pools: number;
  escrows_locked: number;
  active_anomalies: number;
  trace_events: number;
  time: string;
}

/** Raw JSON-RPC 2.0 round trip for the MCP inspector: returns HTTP status, latency and the untouched body. */
/** The node's online Bangla voice (MP3) for browsers without one; edge_node/online_tts.py says what leaves the node. */
export async function fetchBanglaSpeech(text: string): Promise<Blob> {
  const response = await fetch(`${API_BASE}/edge/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, 1500) }),
    // The node's backup voice can take up to 72 s when the primary one fails, so wait past that.
    signal: AbortSignal.timeout(75_000),
  });
  if (!response.ok) {
    const detail = await response.json().then((b: { detail?: string }) => b.detail).catch(() => undefined);
    throw new ApiError(response.status, detail ?? `HTTP ${response.status}`);
  }
  return response.blob();
}

export async function rawJsonRpc(payload: unknown): Promise<{ status: number; latencyMs: number; body: unknown }> {
  const started = performance.now();
  const response = await fetch(`${API_BASE}/mcp/call`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: response.status, latencyMs: performance.now() - started, body };
}

// ---------------------------------------------------------------------------
// Step 6 report types
// ---------------------------------------------------------------------------

export interface McpServerInfo {
  name: string;
  title: string;
  version: string;
  description: string;
  protocol_version: string;
  transports: string[];
  endpoint: string;
  stdio_command: string;
  tool_count: number;
  tools: string[];
}

export interface CompressReport {
  compression: {
    method: string;
    original_tokens: number;
    compressed_tokens: number;
    reduction_factor: number;
    all_numbers_preserved: boolean;
    compressed_text: string;
    savings: { model_id: string; saved_usd_per_1k_calls: number }[];
  };
  deduplication: { input_chunks: number; kept_chunks: number };
  cache: { static_prefix_tokens: number; cache_eligible: Record<string, boolean> };
  routing: { display_name: string; reason: string };
}

export interface RagQueryReport {
  rewrite: { detected_dialect: string; formal_query: string; intents: string[] };
  retrieval: { chunk_id: string; title: string; bm25_rank: number | null; vector_rank: number | null; rerank_score: number }[];
  graph: { paths: { narrative: string }[] } | null;
  crag: { verdict: string; confidence: number; corrective_triggered: boolean };
  answer_summary: string;
  context_tokens: Record<string, number>;
}

export interface PromptRegistryListing {
  agents: {
    agent: string;
    title: string;
    active_version: string;
    optimization: { baseline_score: number; optimized_score: number; trials_evaluated: number; diff: string[]; method: string };
  }[];
}

export interface MetricValue {
  name: string;
  value: number;
  target: number;
  meets_target: boolean;
  method: string;
  sample_size: number;
}

export interface RagasReport {
  generated_at: string;
  duration_ms: number;
  metrics: MetricValue[];
  pii_redaction_precision: number;
  per_question: { question: string; gold_docs: string[]; retrieved_docs: string[]; context_precision: number; faithfulness: number }[];
  notes: string[];
}

export interface RegressionCase {
  case_id: string;
  category: string;
  title: string;
  inputs: Record<string, unknown>;
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
  passed: boolean;
  latency_ms: number;
  proof: string;
  judge: { judge: string; criteria: Record<string, boolean>; score: number } | null;
}

export interface RegressionReport {
  total_cases: number;
  passed: number;
  failed: number;
  pass_rate_pct: number;
  duration_ms: number;
  seed: number;
  categories: { category: string; title: string; total: number; passed: number; pass_rate_pct: number; avg_latency_ms: number }[];
  cases: RegressionCase[];
}

// ---------------------------------------------------------------------------
// Live agent trace WebSocket
// ---------------------------------------------------------------------------

export type TraceConnection = "connecting" | "open" | "closed";

export function connectAgentTrace(onEvents: (events: TraceEvent[]) => void, onStatus: (status: TraceConnection) => void): () => void {
  let socket: WebSocket | null = null;
  let retry = 0;
  let stopped = false;
  let ping: number | undefined;
  let reconnect: number | undefined;

  const open = () => {
    if (stopped) return;
    onStatus("connecting");
    const base = API_BASE ? API_BASE.replace(/^http/, "ws") : `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
    socket = new WebSocket(`${base}/ws/agent-trace`);
    socket.onopen = () => {
      retry = 0;
      onStatus("open");
      ping = window.setInterval(() => socket?.readyState === WebSocket.OPEN && socket.send("ping"), 25_000);
    };
    socket.onmessage = (message) => {
      let payload: { type: string; event?: TraceEvent; replay?: TraceEvent[] } | null;
      try {
        payload = JSON.parse(String(message.data));
      } catch {
        return;   // a frame that is not JSON is ignored
      }
      if (!payload) return;
      if (payload.type === "trace" && payload.event) onEvents([payload.event]);
      if (payload.type === "hello" && payload.replay?.length) onEvents(payload.replay);
    };
    socket.onclose = () => {
      window.clearInterval(ping);
      onStatus("closed");
      if (!stopped) reconnect = window.setTimeout(open, Math.min(10_000, 1_000 * 2 ** retry++));
    };
    socket.onerror = () => socket?.close();
  };

  open();
  return () => {
    stopped = true;
    window.clearInterval(ping);
    window.clearTimeout(reconnect);
    socket?.close();
  };
}
