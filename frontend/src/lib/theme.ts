import { useSyncExternalStore } from "react";

import { useAppState } from "../state/store";

const deviceDark = () => window.matchMedia("(prefers-color-scheme: dark)");

function subscribe(listener: () => void): () => void {
  const query = deviceDark();
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** Whether the pages with a dark palette (overview, login, sign-up) are dark now: the visitor's choice, or the device's setting when they left it to the device. */
export function useDark(): boolean {
  const theme = useAppState((s) => s.theme);
  const device = useSyncExternalStore(subscribe, () => deviceDark().matches);
  return theme === "dark" || (theme === "device" && device);
}
