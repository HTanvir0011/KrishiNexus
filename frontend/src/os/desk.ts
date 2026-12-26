import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "../api/client";
import { latinDigits } from "../lib/format";
import { useMarketRefresh } from "../state/marketStream";
import { useAppState } from "../state/store";
import type { Problem } from "./kit";

export const problemOf = (error: unknown): Problem =>
  error instanceof ApiError && error.status < 500 ? { kind: "refused", why: error.message } : { kind: "unknown" };

/**
 * A list that follows the market. `data` is null until the first answer; `failed` is true while the last try got none,
 * so a page can keep the old list on screen and say so. `load` must be stable (a module function or a useCallback).
 */
export function useDesk<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    try {
      setData(await load());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [load]);
  useMarketRefresh(reload);
  return { data, failed, reload };
}

/** One action at a time: `busy` names it, `problem` says why the last one did not work. */
export function useAct() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const running = useRef(false);
  const run = async <T,>(key: string, action: () => Promise<T>, then?: (result: T) => void | Promise<void>): Promise<void> => {
    if (running.current) return;   // a second tap must not send the money twice
    running.current = true;
    setBusy(key);
    setProblem(null);
    try {
      const result = await action();   // on its own line: `then?.(await action())` skips the action when there is no `then`
      await then?.(result);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      running.current = false;
      setBusy(null);
    }
  };
  return { busy, problem, run, clear: () => setProblem(null) };
}

/** What was typed as a number, Bangla digits and commas included; NaN when it is not one. */
export const numberOf = (text: string): number => {
  const plain = latinDigits(text).replace(/,/g, "").trim();
  return /^[-−]?\d*\.?\d+$/.test(plain) ? Number(plain.replace("−", "-")) : Number.NaN;
};

/** Seconds left of a wait, for a button that says so. */
export function useCountdown(): [number, (seconds: number) => void] {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const timer = window.setTimeout(() => setLeft((s) => s - 1), 1_000);
    return () => window.clearTimeout(timer);
  }, [left]);
  return [left, setLeft];
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const read = () => setOnline(navigator.onLine);
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);
  return online;
}

/** Whose page a judge or an admin sees: the demo's own person for that role. */
const EXAMPLE = {
  farmer: { id: "FARM-RAN-001", name: "Rahim Mia", district: "Rangpur" },
  buyer: { id: "BUY-DHK-01", name: "Dhaka Fresh DC", district: "Dhaka" },
  driver: { id: "DRIVER-BOG-01", name: "Jalal Uddin", district: "Bogura" },
  coop: { id: "COOP-BOG-01", name: "Shibganj Union Co-op", district: "Bogura" },
  storage: { id: "HIMAGAR-BOG-05", name: "Shajahanpur Himagar", district: "Bogura" },
  bank: { id: "BANK-UCB-01", name: "UCB Agri Desk", district: "Dhaka" },
};
/** The person a role's page is about. `can` is false for a judge or an admin, who may look but not act. */
export function useSeat(role: keyof typeof EXAMPLE): { id: string; name: string; district: string; can: boolean } {
  const user = useAppState((s) => s.user);
  return user?.role === role ? { id: user.user_id, name: user.name, district: user.district, can: true } : { ...EXAMPLE[role], can: false };
}

/** Why a shared truck turned a lot down, from the server's sentence. */
export const turnedDown = (message: string): "far" | "grade" | "left" | "crop" =>
  /km from/.test(message) ? "far" : /Grade-C/.test(message) ? "grade" : /already dispatched/.test(message) ? "left" : "crop";
