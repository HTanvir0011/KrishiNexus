import { useEffect, useState } from "react";

/** The current time, re-read every `ms`, for labels such as "updated 30 s ago". */
export function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(timer);
  }, [ms]);
  return now;
}
