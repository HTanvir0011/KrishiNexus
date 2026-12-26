/**
 * Minimal history router: `/` story, `/login`, `/signup`, `/guide`, `/docs` whitepaper, `/os` the judge's page,
 * `/os/<role>[/tab][/item][/step]` one role's workspace, `/admin[/section][/item][/step]`. What follows the role or the
 * section is `rest`: the page itself reads it, so Back on a phone and a shared link both land on the same item.
 * `/team/` is not a client route: it is a static page (scripts/prerender.mjs).
 */

import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";

export type OsView = "judge" | "farmer" | "buyer" | "coop" | "store" | "driver" | "bank";
/** Addresses from before 26 December 2026; os/OsPage.tsx sends each to its page today. */
export type OldView = "field" | "himagar" | "trade" | "market";
export type AdminSection = "overview" | "approvals" | "accounts" | "pools" | "escrows" | "anomalies" | "activity" | "feedback";
export type Route = { page: "story" } | { page: "login" } | { page: "signup" } | { page: "guide" } | { page: "admin"; section: AdminSection; rest: string[] } | { page: "os"; view: OsView | OldView; rest: string[] } | { page: "docs" };

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

const currentLocation = () => `${location.pathname.replace(/\/+$/, "") || "/"}${location.hash}`;

export function useLocation(): string {
  return useSyncExternalStore(subscribe, currentLocation);
}

/** "/LOT-1/accept" as ["LOT-1", "accept"]; a part that is not valid text (a stray %) stays as it was typed. */
const parts = (text: string): string[] => text.split("/").filter(Boolean).map((part) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
});

export function routeOf(locationText: string): Route {
  const [path, hash = ""] = locationText.split("#");
  if (path === "/docs" || hash === "docs") return { page: "docs" };
  if (path === "/login") return { page: "login" };
  if (path === "/signup") return { page: "signup" };
  if (path === "/guide" || path === "/guide/bn") return { page: "guide" };
  if (path === "/admin") return { page: "admin", section: "overview", rest: [] };
  const admin = /^\/admin\/(approvals|accounts|pools|escrows|anomalies|activity|feedback)((?:\/[^/]+)*)$/.exec(path);
  if (admin) return { page: "admin", section: admin[1] as AdminSection, rest: parts(admin[2]) };
  if (path === "/os") return { page: "os", view: "judge", rest: [] };
  const os = /^\/os\/(judge|farmer|buyer|coop|store|driver|bank|field|himagar|trade|market)((?:\/[^/]+)*)$/.exec(path);
  if (os) return { page: "os", view: os[1] as OsView | OldView, rest: parts(os[2]) };
  return { page: "story" };
}

export function navigate(to: string): void {
  if (currentLocation() === to) return;
  history.pushState(null, "", to);
  notify();
  const hash = to.split("#")[1];
  if (hash) requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth" }));
  else window.scrollTo({ top: 0 });
}

/** Go somewhere without leaving a step behind: an old address, or a finished check page Back must not reopen. */
export function replace(to: string): void {
  if (currentLocation() === to) return;
  history.replaceState(null, "", to);
  notify();
  window.scrollTo({ top: 0 });
}

/** A real link (open-in-new-tab still works) that navigates in place on a plain click. */
export function Link({ to, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const handle = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={handle} {...props} />;
}
