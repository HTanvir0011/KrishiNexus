import { Component, lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from "react";

import { api, connectAgentTrace } from "./api/client";
import { Navbar } from "./components/Navbar";
import { Button } from "./components/ui";
import { Alerts } from "./components/shell/Alerts";
import { useCopy } from "./lib/i18n";
import { homeOf } from "./lib/roles";
import { useDark } from "./lib/theme";
import { Link, routeOf, useLocation, type Route } from "./lib/router";
import { connectMarketStream } from "./state/marketStream";
import { getState, pushTraces, refreshPools, refreshQuota, refreshTelemetry, restoreSession, setState, useAppState } from "./state/store";
import { SiteFooter } from "./story/SiteFooter";

// Each page is its own chunk: only the live OS loads Three.js (the cold-storage twin).
const StoryPage = lazy(() => import("./story/StoryPage"));
const OsPage = lazy(() => import("./os/OsPage"));
const DocsShell = lazy(() => import("./os/DocsShell"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const GuidePage = lazy(() => import("./pages/GuidePage"));
const AdminPage = lazy(() => import("./admin/AdminPage"));

const TITLES: Record<Route["page"], string> = {
  story: "KrishiNexus OS: fair prices, open cold storage and flood alerts for Bangladeshi farmers",
  os: "KrishiNexus OS · live operations workspace",
  docs: "KrishiNexus OS · technical whitepaper",
  login: "KrishiNexus OS · log in",
  signup: "KrishiNexus OS · create an account",
  guide: "KrishiNexus OS · user guide",
  admin: "KrishiNexus OS · admin panel",
};

/** Health and the live agent trace everywhere; the OS also polls pools, chambers and quota. */
function useBackendBootstrap(page: Route["page"]) {
  useEffect(() => {
    void restoreSession();
    const stopTrace = connectAgentTrace(pushTraces, (traceStatus) => setState({ traceStatus }));
    const health = () =>
      api.health()
        .then((h) => setState({ backendLive: true, health: { mcpServers: h.mcp_servers, tools: h.tools, speechToText: h.speech_to_text ?? true } }))
        .catch(() => setState({ backendLive: false }));
    void health();
    // A hidden tab skips its ticks (a phone's battery, a free host's quota) and checks once when it is shown again.
    const timer = window.setInterval(() => document.hidden || void health(), 10_000);
    const onShow = () => document.hidden || void health();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      stopTrace();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);

  useEffect(() => {
    if (page !== "os") return;
    void refreshPools();
    void refreshTelemetry();
    void refreshQuota();
    const timers = [
      window.setInterval(() => document.hidden || void refreshTelemetry(), 6_000),
      window.setInterval(() => document.hidden || void refreshPools(), 9_000),
    ];
    const onShow = () => {
      if (document.hidden) return;
      void refreshTelemetry();
      void refreshPools();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      timers.forEach((t) => window.clearInterval(t));
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [page]);
}

const COPY = {
  en: { loading: "Loading…", adminOnly: "The admin panel is for admin accounts.", toHome: "Go to my workspace", skip: "Skip to content" },
  bn: { loading: "লোড হচ্ছে…", adminOnly: "অ্যাডমিন প্যানেল শুধু অ্যাডমিন অ্যাকাউন্টের জন্য।", toHome: "আমার কাজের জায়গা", skip: "মূল অংশে যান" },
};

function PageLoading() {
  const c = useCopy(COPY);
  return <div className="grid min-h-[60vh] place-items-center text-base text-slate-500" role="status">{c.loading}</div>;
}

/** Move focus to the page's main region (the heading on a page with none), so a screen reader announces where it is. */
function focusMain() {
  const target = document.querySelector<HTMLElement>("main") ?? document.querySelector<HTMLElement>("h1");
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

let landed = false;

/** Mounts with each page once it has rendered: a route change moves focus, the first load does not. */
function MainFocus() {
  useEffect(() => {
    if (landed) focusMain();
    landed = true;
  }, []);
  return null;
}

/** A thrown render error or a failed lazy chunk (network, HTTP 429) shows a reload prompt, not a blank page. */
class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const bn = getState().lang === "bn";
    return (
      <main id="main" role="alert" className="mx-auto grid max-w-[640px] justify-items-center gap-3 px-4 pt-16 text-center">
        <p className="m-0 text-base text-slate-700">{bn ? "পেজটি লোড হয়নি। আবার লোড করুন।" : "This page failed to load. Please reload it."}</p>
        <Button variant="primary" onClick={() => location.reload()}>{bn ? "আবার লোড করুন" : "Reload"}</Button>
      </main>
    );
  }
}

/** The workspace and the admin panel need a logged-in account; the admin panel needs the admin role. */
function Gate({ adminOnly = false, children }: { adminOnly?: boolean; children: ReactNode }) {
  const c = useCopy(COPY);
  const user = useAppState((s) => s.user);
  const authChecked = useAppState((s) => s.authChecked);
  if (!authChecked) return <PageLoading />;
  if (!user) return <LoginPage />;
  if (adminOnly && user.role !== "admin") {
    return (
      <main id="main" className="mx-auto max-w-[640px] px-4 pt-16 text-center">
        <p className="m-0 text-base text-slate-700">{c.adminOnly}</p>
        <Link to={homeOf(user.role)} className="mt-3 inline-block text-sm font-semibold text-emerald-700">{c.toHome}</Link>
      </main>
    );
  }
  return <>{children}</>;
}

export default function App() {
  const route = routeOf(useLocation());
  const lang = useAppState((s) => s.lang);
  const skip = useCopy(COPY).skip;
  const userId = useAppState((s) => s.user?.user_id);
  const user = useAppState((s) => s.user);
  const authChecked = useAppState((s) => s.authChecked);
  const workspace = route.page === "os" || route.page === "admin";
  useBackendBootstrap(route.page);

  // Live market events for a signed-in account (the stream is public, but only an account has lots, bids or jobs).
  useEffect(() => (userId ? connectMarketStream() : undefined), [userId]);

  useEffect(() => {
    document.title = TITLES[route.page];
  }, [route.page]);

  useEffect(() => {
    document.documentElement.lang = lang === "bn" ? "bn" : "en";
  }, [lang]);

  // The overview, login and sign-up have a dark palette; every other page stays light. A visitor who opens the workspace
  // without an account sees the login page there. index.html does the same for the first three before first paint.
  const dark = useDark() && (route.page === "story" || route.page === "login" || route.page === "signup" || (workspace && authChecked && !user));
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (dark) root.dataset.theme = "dark";
    else delete root.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--k-page").trim());
  }, [dark]);

  return (
    <>
      <a href="#main" onClick={(event) => { event.preventDefault(); focusMain(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3.5 focus:py-2.5 print:hidden">{skip}</a>
      {/* The workspace has its own shell (rail and bars). Until the session check ends it is assumed, so a reload does not flash the navbar. */}
      {!(workspace && (user || !authChecked)) && <Navbar />}
      <PageBoundary key={route.page}>
        <Suspense fallback={<PageLoading />}>
          <MainFocus />
          {route.page === "story" && <StoryPage />}
          {route.page === "login" && <LoginPage />}
          {route.page === "signup" && <SignupPage />}
          {route.page === "guide" && <GuidePage />}
          {route.page === "os" && <Gate><OsPage view={route.view} /></Gate>}
          {route.page === "admin" && <Gate adminOnly><AdminPage section={route.section} /></Gate>}
          {route.page === "docs" && <DocsShell />}
        </Suspense>
      </PageBoundary>
      {(route.page === "story" || route.page === "guide" || route.page === "docs") && <SiteFooter />}
      <Alerts />
    </>
  );
}
