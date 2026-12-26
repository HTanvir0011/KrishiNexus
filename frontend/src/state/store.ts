/**
 * Minimal global store (useSyncExternalStore) shared by every pane, so an action in the Farmer app
 * immediately updates the Command Center, Truck Pool Map, 3D Twin and Bank Portal.
 */

import { useSyncExternalStore } from "react";

import {
  api,
  ApiError,
  getSessionToken,
  hasSessionToken,
  setOnSessionExpired,
  setSessionToken,
  type AuthSession,
  type AuthUser,
  type ChamberTelemetry,
  type GradeCropResult,
  type PoolView,
  type QuotaResult,
  type SarFloodReport,
  type TraceConnection,
  type TraceEvent,
  type VoiceInteractResponse,
} from "../api/client";
import { navigate } from "../lib/router";

export type AlertTone = "info" | "success" | "warn" | "danger";

export interface AlertItem {
  id: number;
  tone: AlertTone;
  title: string;
  detail?: string;
}

export interface FocusChamber {
  facilityId: string;
  chamberId: string;
  district: string;
}

export type Lang = "en" | "bn";
/** The overview's colours: a fixed choice, or whatever the device is set to. */
export type Theme = "light" | "dark" | "device";

export interface AppState {
  backendLive: boolean | null;
  /** Counts from GET /health for the navbar status pill. */
  health: { mcpServers: number; tools: number; speechToText: boolean } | null;
  lang: Lang;
  theme: Theme;
  /** The logged-in demo account; authChecked turns true once a stored session has been confirmed or dropped. */
  user: AuthUser | null;
  authChecked: boolean;
  traceStatus: TraceConnection;
  offlineMode: boolean;
  traces: TraceEvent[];
  activeSessionId: string | null;
  lastVoice: VoiceInteractResponse | null;
  lastGrade: GradeCropResult | null;
  pools: PoolView[];
  focusPoolId: string;
  focusChamber: FocusChamber;
  telemetry: ChamberTelemetry | null;
  quota: QuotaResult | null;
  chamberAlarm: boolean;
  floodReport: SarFloodReport | null;
  reservationPulse: number;
  alerts: AlertItem[];
  /** GET /market/stream while an account is signed in: "open" is live; otherwise the seats poll every 8 s. */
  marketLive: "open" | "connecting" | "off";
  /** Bumped (debounced) by each market event; the seats on screen reload their lots, deliveries, ledger and disputes. */
  marketTick: number;
}

const MAX_TRACES = 600;
const LANG_KEY = "knx.lang";
/** index.html reads the same key before the first paint. */
const THEME_KEY = "knx.theme";
let alertSeq = 0;

/** The remembered language; with none, Bangla for a browser set to Bangla. Storage can throw (private mode, blocked). */
function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === "bn" || stored === "en") return stored;
  } catch {
    // Storage unavailable: fall through to the browser language.
  }
  return navigator.language?.toLowerCase().startsWith("bn") ? "bn" : "en";
}

function initialTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage unavailable: follow the device.
  }
  return "device";
}

let state: AppState = {
  backendLive: null,
  health: null,
  lang: initialLang(),
  theme: initialTheme(),
  user: null,
  authChecked: !hasSessionToken(),
  traceStatus: "connecting",
  offlineMode: false,
  traces: [],
  activeSessionId: null,
  lastVoice: null,
  lastGrade: null,
  pools: [],
  focusPoolId: "POOL-BOGURA-01",
  focusChamber: { facilityId: "BCSA-BOG-05", chamberId: "CH-01", district: "Bogura" },
  telemetry: null,
  quota: null,
  chamberAlarm: false,
  floodReport: null,
  reservationPulse: 0,
  alerts: [],
  marketLive: "off",
  marketTick: 0,
};

const listeners = new Set<() => void>();

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void {
  const next = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  if (next.lang !== state.lang || next.theme !== state.theme) {
    try {
      localStorage.setItem(LANG_KEY, next.lang);
      localStorage.setItem(THEME_KEY, next.theme);
    } catch {
      // Not persisted: the choice lasts for this visit only.
    }
  }
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Select a slice of state. Selectors must return existing references (derive with useMemo). */
export function useAppState<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export function pushTraces(events: TraceEvent[]): void {
  if (!events.length) return;
  setState((s) => {
    const seen = new Set(s.traces.map((e) => `${e.session_id}#${e.seq}`));
    const fresh = events.filter((e) => !seen.has(`${e.session_id}#${e.seq}`));
    if (!fresh.length) return {};
    const latest = fresh[fresh.length - 1];
    return { traces: [...s.traces, ...fresh].slice(-MAX_TRACES), activeSessionId: latest.session_id };
  });
}

export function pushAlert(tone: AlertTone, title: string, detail?: string): void {
  const id = ++alertSeq;
  setState((s) => ({ alerts: [...s.alerts, { id, tone, title, detail }].slice(-5) }));
  window.setTimeout(() => setState((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })), 7_000);
}

/** Keep a session from login or sign-up: the token for every request, the account for every pane. */
export function startSession(session: AuthSession): AuthUser {
  setSessionToken(session.token);
  setState({ user: session.user, authChecked: true });
  return session.user;
}

/** Log in with a password, or without one for the demo quick login. */
export async function loginAs(userId: string, password?: string): Promise<AuthUser> {
  return startSession(await api.login(userId, password));
}

export function logout(): void {
  setSessionToken(null);
  setState({ user: null, authChecked: true });
}

/** A request got a 401 on a live session (12 h expiry, or the demo reset while idle): back to the login page, once. */
setOnSessionExpired(() => {
  const bn = state.lang === "bn";
  logout();
  pushAlert(
    "warn",
    bn ? "সেশন শেষ হয়েছে" : "Your session ended",
    bn ? "ডেমো অলস থাকলে রিসেট হয়। আবার লগইন করুন।" : "The demo resets when it has been idle. Please log in again.",
  );
  navigate("/login");
});

/**
 * Confirm a stored session with the backend. Only a 401 or 403 logs out; while the server wakes (timeout, network, 5xx)
 * the token is kept and api.me() is retried for about 90 s. If it never answers the token stays for a later reload.
 */
export async function restoreSession(): Promise<void> {
  const token = getSessionToken();
  if (!token) return setState({ authChecked: true });
  const deadline = Date.now() + 90_000;
  for (;;) {
    try {
      const user = await api.me();
      if (getSessionToken() === token) setState({ user, authChecked: true });
      return;
    } catch (failure) {
      if (getSessionToken() !== token) return;
      if (failure instanceof ApiError && (failure.status === 401 || failure.status === 403)) return logout();
      if (Date.now() >= deadline) return setState({ authChecked: true });
      await new Promise((resolve) => window.setTimeout(resolve, 3_000));
    }
  }
}

// A refused call (429) or a bad reply is not an unhandled rejection: the data is simply not live.
export async function refreshPools(): Promise<void> {
  try {
    const result = await api.truckPools();
    setState({ pools: result.data, backendLive: result.live });
  } catch {
    setState({ backendLive: false });
  }
}

export async function refreshTelemetry(): Promise<void> {
  const { facilityId, chamberId } = state.focusChamber;
  try {
    const result = await api.chamberTelemetry(facilityId, chamberId);
    setState({
      telemetry: result.data,
      backendLive: result.live,
      chamberAlarm: result.data.power_source === "OUTAGE" || result.data.relative_humidity_pct > 95,
    });
  } catch {
    setState({ backendLive: false });
  }
}

export async function refreshQuota(): Promise<void> {
  try {
    const result = await api.coldStorageQuota(state.focusChamber.district);
    setState({ quota: result.data });
  } catch {
    setState({ backendLive: false });
  }
}
