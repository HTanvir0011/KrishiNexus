import { lazy, Suspense, useEffect } from "react";

import { api } from "../api/client";
import { WorkspaceShell } from "../components/AccountControls";
import { SampleDataNotice, Spinner } from "../components/ui";
import { useCopy } from "../lib/i18n";
import { homeOf, ROLE_VIEWS } from "../lib/roles";
import { Link, type OsView } from "../lib/router";
import { useAppState } from "../state/store";

// Each seat is its own chunk, so a driver does not download the co-op desk or the Three.js twin.
const BankDesk = lazy(() => import("../pages/BankDesk").then((m) => ({ default: m.BankDesk })));
const BuyerBankPortal = lazy(() => import("../pages/BuyerBankPortal").then((m) => ({ default: m.BuyerBankPortal })));
const CommandCenter = lazy(() => import("../pages/CommandCenter").then((m) => ({ default: m.CommandCenter })));
const CoopDesk = lazy(() => import("../pages/CoopDesk").then((m) => ({ default: m.CoopDesk })));
const FarmerZeroUIApp = lazy(() => import("../pages/FarmerZeroUIApp").then((m) => ({ default: m.FarmerZeroUIApp })));
const DriverSeat = lazy(() => import("../pages/DriverSeat").then((m) => ({ default: m.DriverSeat })));
const HimagarConsole = lazy(() => import("../pages/HimagarConsole").then((m) => ({ default: m.HimagarConsole })));
const MarketplaceSeat = lazy(() => import("../pages/MarketplaceSeat").then((m) => ({ default: m.MarketplaceSeat })));

const COPY = {
  en: {
    title: "Live operations workspace",
    lede: "One backend, seven seats: the farmer's phone, the co-op desk, the himagar (cold storage), the direct market, the truck driver, and the buyer and bank desk. An action in one updates the others.",
    notAllowed: "This seat is not part of your role's workspace.",
    toHome: "Go to my workspace",
    loading: "Loading",
  },
  bn: {
    title: "লাইভ অপারেশনস ওয়ার্কস্পেস",
    lede: "একই ব্যাকএন্ড, সাতটি আসন: কৃষকের ফোন, সমবায় ডেস্ক, হিমাগার, সরাসরি বাজার, ট্রাকচালক, আর ক্রেতা ও ব্যাংক ডেস্ক। এক জায়গার কাজ অন্যগুলোতেও দেখা যায়।",
    notAllowed: "এই আসনটি আপনার ভূমিকার কাজের জায়গায় নেই।",
    toHome: "আমার কাজের জায়গা",
    loading: "লোড হচ্ছে",
  },
};

/** The live workspace for the logged-in account: only the seats its role may open (lib/roles.ts). The seat links, account and
 *  connection live in the shell (components/AccountControls.tsx). */
export function OsPage({ view }: { view: OsView }) {
  const c = useCopy(COPY);
  const user = useAppState((s) => s.user);
  const backendLive = useAppState((s) => s.backendLive);
  // The model servers sleep when idle: wake them as the workspace opens, before the first question.
  useEffect(() => api.warm(), []);
  if (!user) return null;
  const allowed = ROLE_VIEWS[user.role];
  return (
    <WorkspaceShell current={view}>
      <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        {backendLive === false && <SampleDataNotice className="mb-4" />}
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-ink lg:text-3xl">{c.title}</h1>
        <p className="m-0 mt-1 max-w-[52rem] text-sm text-pretty text-muted">{c.lede}</p>

        {/* Each seat fades in when you switch to it. */}
        <div key={view} className="mt-5 animate-fade-in">
          {!allowed.includes(view) && (
            <p className="m-0 rounded-xl border border-line bg-slate-50 p-4 text-sm text-slate-700">
              {c.notAllowed} <Link to={homeOf(user.role)} className="font-semibold text-emerald-700">{c.toHome}</Link>
            </p>
          )}
          <Suspense fallback={<Spinner label={c.loading} />}>
            {allowed.includes(view) && view === "judge" && (
              <div className="grid gap-5 lg:grid-cols-12">
                <FarmerZeroUIApp className="lg:sticky lg:top-5 lg:col-span-5 lg:max-h-[calc(100vh_-_40px)] xl:col-span-4 [&>div]:lg:max-h-[calc(100vh_-_40px)]" />
                <CommandCenter className="lg:col-span-7 xl:col-span-8" />
              </div>
            )}
            {allowed.includes(view) && view === "field" && <FarmerZeroUIApp className="mx-auto max-w-[440px]" />}
            {allowed.includes(view) && view === "coop" && <CoopDesk />}
            {allowed.includes(view) && view === "himagar" && <HimagarConsole />}
            {allowed.includes(view) && view === "trade" && <MarketplaceSeat />}
            {allowed.includes(view) && view === "driver" && <DriverSeat />}
            {allowed.includes(view) && view === "market" && <BuyerBankPortal />}
            {allowed.includes(view) && view === "bank" && <BankDesk />}
          </Suspense>
        </div>
      </main>
    </WorkspaceShell>
  );
}

export default OsPage;
