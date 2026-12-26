import { ArrowRight, CircleAlert } from "lucide-react";
import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from "react";

import { api, type Role } from "../api/client";
import { useCopy } from "../lib/i18n";
import { homeOf, ROLE_VIEWS } from "../lib/roles";
import { navigate, replace, type OldView, type OsView } from "../lib/router";
import { useAppState } from "../state/store";
import { Loading, Main, Note } from "./kit";
import { Page, Shell } from "./Shell";

type View = LazyExoticComponent<ComponentType<{ rest: string[] }>>;
// Each role's pages are their own chunk, so a driver does not download the co-op's pages or the 3D cold store.
const VIEWS: Record<OsView, View> = {
  judge: lazy(() => import("./judge")), farmer: lazy(() => import("./farmer")), buyer: lazy(() => import("./buyer")), coop: lazy(() => import("./coop")),
  store: lazy(() => import("./store")), driver: lazy(() => import("./driver")), bank: lazy(() => import("./bank")),
};
const FarmerSales: View = lazy(() => import("./farmerSales"));

const COPY = {
  en: { title: "Your workspace", other: "This page is for another role", otherMore: "Go back to your own workspace to carry on.", mine: "Go to my page" },
  bn: { title: "আপনার কাজের পাতা", other: "এই পাতা অন্যদের জন্য", otherMore: "কাজ চালিয়ে যেতে নিজের পাতায় ফিরুন।", mine: "আমার পাতায় যান" },
};

/** Where an address from before 26 December 2026 leads today. */
function today(view: OldView, role: Role): string {
  if (view === "field") return "/os/farmer";
  if (view === "himagar") return "/os/store";
  if (view === "trade") return role === "farmer" ? "/os/farmer/sales" : "/os/buyer";
  return role === "bank" ? "/os/bank/loans" : "/os/buyer/trucks";
}
const isOld = (view: OsView | OldView): view is OldView => !(view in VIEWS);

/** The live workspace of the logged-in account: only the pages its role may open (lib/roles.ts). */
export function OsPage({ view, rest }: { view: OsView | OldView; rest: string[] }) {
  const c = useCopy(COPY);
  const role = useAppState((s) => s.user?.role);
  // The model servers sleep when idle: wake them as the workspace opens, before the first question.
  useEffect(() => api.warm(), []);
  const moved = role && isOld(view) ? today(view, role) : null;
  useEffect(() => {
    if (moved) replace(moved);
  }, [moved]);
  if (!role || isOld(view)) return null;
  if (!ROLE_VIEWS[role].includes(view)) {
    return (
      <Shell>
        <Page title={c.title}>
          <div className="grid max-w-[45rem] gap-5">
            <Note tone="warning" icon={CircleAlert} title={c.other}>{c.otherMore}</Note>
            <Main icon={ArrowRight} className="justify-self-start" onClick={() => navigate(homeOf(role))}>{c.mine}</Main>
          </div>
        </Page>
      </Shell>
    );
  }
  const sales = view === "farmer" && rest[0] === "sales";
  const View = sales ? FarmerSales : VIEWS[view];
  return (
    <Suspense fallback={<Shell><Page title={c.title} bare><Loading /></Page></Shell>}>
      <View key={sales ? "sales" : view} rest={sales ? rest.slice(1) : rest} />
    </Suspense>
  );
}

export default OsPage;
