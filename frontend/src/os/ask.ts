import { useRef, useState } from "react";

import { api, type VoiceInteractBody, type VoiceInteractResponse } from "../api/client";
import { refusalOf } from "../lib/answer";
import { listenOnce, recordOnce, speechRecognitionSupported } from "../lib/speech";
import { getState, refreshPools, refreshQuota, refreshTelemetry, setState, useAppState } from "../state/store";
import { STORY_PRESETS } from "../story/presets";
import { useCountdown } from "./desk";

/** A question: one of the five recorded ones, someone's own words, or their own voice for the kiosk's Whisper to hear. */
export type Question = { preset: string } | { text: string } | { audio: string };

/** Where a recorded question comes from: "Mithapukur, Rangpur" as the server takes it. */
const placeOf = (preset: string) => {
  const [upazila, district] = (STORY_PRESETS.find((p) => p.id === preset) ?? STORY_PRESETS[0]).place.split(", ");
  return { district, upazila };
};

export type AskFailure = { kind: "busy" | "refused" | "silent"; why: string };

/** One conversation with the advisor: ask, wait, answer, be asked back, fail and try again. */
export function useAsk() {
  const user = useAppState((s) => s.user);
  const me = user?.role === "farmer" ? user : null;
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<AskFailure | null>(null);
  const [wait, setWait] = useCountdown();
  const [last, setLast] = useState<Question | null>(null);
  const [asked, setAsked] = useState<{ at: number; sessionId: string; ms: number | null }>({ at: 0, sessionId: "", ms: null });
  // The question a follow-up asked about: the reply completes it, so the first words (the price, the crop) are not lost.
  const before = useRef<string | null>(null);
  const running = useRef(false);

  const ask = async (question: Question): Promise<VoiceInteractResponse | null> => {
    if (running.current) return null;
    running.current = true;
    const first = before.current;
    const words = "text" in question ? (first ? `${first} ${question.text}` : question.text) : null;
    before.current = null;
    setLast(question);
    setBusy(true);
    setFailure(null);
    const sessionId = `KNX-UI-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    const started = performance.now();
    setAsked({ at: started, sessionId, ms: null });
    setState({ activeSessionId: sessionId, lastVoice: null });
    const home = me?.district ? { district: me.district, upazila: STORY_PRESETS.map((p) => placeOf(p.id)).find((p) => p.district === me.district)?.upazila } : placeOf(STORY_PRESETS[0].id);
    const body: VoiceInteractBody = {
      ...("preset" in question ? { preset_id: question.preset } : "audio" in question ? { audio_base64: question.audio, ...home } : { text: words ?? "", ...home }),
      offline_mode: getState().offlineMode, session_id: sessionId, farmer_id: me?.user_id,
    };
    // A photo of the farmer's own crop goes with their own question, so the answer uses the grade it was given.
    const grade = getState().lastGrade;
    if (!("preset" in question) && grade?.source === "uploaded_image") body.edge_certificate_id = grade.digital_certificate.cert_id;
    try {
      const response = await api.voiceInteract(body);
      // The stand-in for a question that never arrived is not advice: the question is kept, to be sent again.
      if (response.data.unsent) {
        before.current = first;
        setFailure({ kind: "silent", why: "" });
        setState({ backendLive: false });
        return null;
      }
      if (response.data.status === "NEEDS_CLARIFICATION") before.current = words ?? response.data.transcription.raw_transcript;
      setAsked({ at: started, sessionId, ms: response.live ? performance.now() - started : null });
      setState({ lastVoice: response.data, backendLive: response.live });
      const plan = response.data.orchestration?.state;
      const pool = plan?.syndicate_bypass_plan?.pool;
      const store = plan?.cold_storage_arbitrage_plan?.facility;
      if (pool) setState({ focusPoolId: pool.pool_id });
      if (plan && store) setState({ focusChamber: { facilityId: store.facility_id, chamberId: "CH-01", district: plan.district } });
      // Only a decision moves trucks, chambers and space; an answer from the library changes none of them.
      if (plan) void Promise.all([refreshPools(), refreshTelemetry(), refreshQuota()]);
      return response.data;
    } catch (error) {
      const why = refusalOf(error);
      before.current = first;
      if (why.waitS !== null) setWait(why.waitS);
      setFailure({ kind: why.waitS === null ? "refused" : "busy", why: getState().lang === "bn" ? why.bn : why.en });
      return null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return { ask, busy, failure, wait, last, asked, again: () => (last ? ask(last) : Promise.resolve(null)), forget: () => { before.current = null; setFailure(null); setState({ lastVoice: null }); } };
}

export type MicProblem = "blocked" | "none" | "failed";

/** The microphone: the browser's own speech service, or the union kiosk's Whisper offline and where there is none. */
export function useMic(onQuestion: (question: Question) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [problem, setProblem] = useState<MicProblem | null>(null);
  const stop = useRef<() => void>(() => undefined);
  const start = () => {
    const offline = getState().offlineMode;
    const kiosk = getState().health?.speechToText ?? false;   // unknown until /health answers: do not assume it
    const browser = speechRecognitionSupported();
    setHeard("");
    setProblem(null);
    if (!kiosk && !browser) return setProblem("none");
    const failed = (message: string) => setProblem(/block|denied|permission|not-allowed|allow/i.test(message) ? "blocked" : "failed");
    setListening(true);
    stop.current = (offline || !browser) && kiosk
      ? recordOnce((audio) => onQuestion({ audio }), failed, () => setListening(false))
      : listenOnce("bn-BD", (text) => onQuestion({ text }), failed, () => setListening(false), setHeard);
  };
  return { listening, heard, problem, toggle: () => (listening ? stop.current() : start()) };
}

/** The farmer's consent before their own voice or photo is used (the recorded questions need none); kept on this device. */
const CONSENT_KEY = "knx.consent.v1";
export function useConsent() {
  const [given, setGiven] = useState(() => {
    try {
      return localStorage.getItem(CONSENT_KEY) !== null;
    } catch {
      return false;
    }
  });
  const [waiting, setWaiting] = useState<(() => void) | null>(null);
  return {
    asking: waiting !== null,
    /** Run something that uses their own voice or photo, asking first the first time. */
    before: (action: () => void) => (given ? action() : setWaiting(() => action)),
    agree: () => {
      try {
        localStorage.setItem(CONSENT_KEY, new Date().toISOString());
      } catch {
        // Not kept: consent lasts for this visit only.
      }
      setGiven(true);
      const action = waiting;
      setWaiting(null);
      action?.();   // still inside the tap, so the microphone or the file picker may open
    },
    decline: () => setWaiting(null),
  };
}
