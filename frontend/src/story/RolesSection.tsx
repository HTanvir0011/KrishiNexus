import { ArrowRight, Landmark, Sprout, Store, Truck, type LucideIcon } from "lucide-react";

import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";

const ROLES: { id: "farmers" | "buyers" | "drivers" | "desks"; icon: LucideIcon }[] = [
  { id: "farmers", icon: Sprout },
  { id: "buyers", icon: Store },
  { id: "drivers", icon: Truck },
  { id: "desks", icon: Landmark },
];

const COPY = {
  en: {
    title: "Who uses KrishiNexus",
    roles: {
      farmers: { name: "Farmers", line: "Ask in Bangla, compare payouts and sell directly." },
      buyers: { name: "Buyers", line: "Bid on graded lots. Your money is held until delivery." },
      drivers: { name: "Drivers", line: "Take a job when a lot sells and confirm delivery on arrival." },
      desks: { name: "Co-op, cold store and bank desks", line: "Pool lots, run cold chambers, hold payments and settle disputes." },
    },
  },
  bn: {
    title: "কারা ব্যবহার করেন",
    roles: {
      farmers: { name: "কৃষক", line: "বাংলায় প্রশ্ন করুন, দাম মিলিয়ে দেখুন, সরাসরি বেচুন।" },
      buyers: { name: "ক্রেতা", line: "গ্রেড করা লটে দর দিন। ডেলিভারি পর্যন্ত টাকা আটকে থাকে।" },
      drivers: { name: "চালক", line: "লট বিক্রি হলে কাজ নিন, পৌঁছে ডেলিভারি নিশ্চিত করুন।" },
      desks: { name: "সমবায়, হিমাগার ও ব্যাংকের ডেস্ক", line: "লট মেলান, হিমাগার চালান, টাকা আটকে রাখুন, অভিযোগ মেটান।" },
    },
  },
};

/** Four roles as one white sheet with dividers (not four cards); each entry opens its section of the user guide. */
export function RolesSection() {
  const c = useCopy(COPY);
  return (
    <section aria-labelledby="roles-title" className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
      <h2 id="roles-title" className="m-0 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{c.title}</h2>
      <div className="surface mt-6 overflow-hidden">
        {/* The 1 px gaps over a line-coloured ground draw the dividers in every layout. */}
        <ul className="m-0 grid list-none gap-px bg-line p-0 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map(({ id, icon: Icon }) => (
            <li key={id} className="min-w-0 bg-white">
              <Link to={`/guide#${id}`} className="flex h-full min-h-11 flex-col gap-1.5 p-5 no-underline hover:bg-emerald-50">
                <div className="flex items-center gap-2">
                  <Icon className="size-5 shrink-0 text-brand" aria-hidden />
                  <h3 className="m-0 min-w-0 text-lg font-semibold text-ink">{c.roles[id].name}</h3>
                  <ArrowRight className="ml-auto size-4 shrink-0 text-brand" aria-hidden />
                </div>
                <p className="m-0 text-sm text-muted">{c.roles[id].line}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
