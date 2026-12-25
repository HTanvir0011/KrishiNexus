import { ArrowRight, Landmark, ShoppingBasket, Sprout, Truck, type LucideIcon } from "lucide-react";

import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { Doodle } from "./Doodles";
import { OUTLINE, SECTION } from "./parts";

const COPY = {
  en: {
    title: "Who KrishiNexus is for",
    roles: [
      ["Farmers", "Ask in Bangla, compare payouts and sell directly."],
      ["Buyers", "Bid on graded lots. Your money is held until delivery."],
      ["Drivers", "Take a job when a lot sells and confirm delivery on arrival."],
      ["Co-op, cold store and bank desks", "Pool lots, run cold chambers, hold payments and settle disputes."],
    ],
    demo: "This is a demonstration. Payments are simulated and no real money moves.",
    open: "Open the live workspace",
  },
  bn: {
    title: "কৃষিনেক্সাস কাদের জন্য",
    roles: [
      ["কৃষক", "বাংলায় প্রশ্ন করুন, দাম মিলিয়ে দেখুন, সরাসরি বেচুন।"],
      ["ক্রেতা", "গ্রেড করা লটে দর দিন। ডেলিভারি না হওয়া পর্যন্ত আপনার টাকা আটকে থাকে।"],
      ["চালক", "লট বিক্রি হলে কাজ নিন, পৌঁছে ডেলিভারি নিশ্চিত করুন।"],
      ["সমবায়, হিমাগার ও ব্যাংকের ডেস্ক", "লট একত্র করুন, হিমাগার চালান, ডেলিভারি পর্যন্ত ক্রেতার টাকা আটকে রাখুন, অভিযোগ মেটান।"],
    ],
    demo: "এটি ডেমো। টাকার লেনদেন শুধু দেখানোর জন্য, আসল টাকা লেনদেন হয় না।",
    open: "লাইভ ওয়ার্কস্পেস খুলুন",
  },
};

/** The drawing beside each role. The market strip is cropped to its stall. */
const ROLE: { icon: LucideIcon; sketch: "plants" | "market" | "truck" | "store"; size: string }[] = [
  { icon: Sprout, sketch: "plants", size: "w-full text-k-ink/80" },
  { icon: ShoppingBasket, sketch: "market", size: "w-[240%] text-k-ink/80" },
  { icon: Truck, sketch: "truck", size: "w-full text-k-ink/80" },
  { icon: Landmark, sketch: "store", size: "w-[85%] text-k-ink/75" },
];

/** Who uses KrishiNexus and what each of them does here. */
export function RolesSection() {
  const c = useCopy(COPY);
  return (
    <section aria-labelledby="roles-title" className={cn(SECTION, "grid gap-8 lg:grid-cols-[minmax(0,486fr)_minmax(0,658fr)] lg:gap-14")}>
      <img src="/photos/cold-storage.webp" alt="" loading="lazy" draggable={false}
        className="k-photo reveal h-60 w-full rounded-[1.125rem] object-cover sm:h-80 lg:h-full lg:max-h-[45.125rem] lg:object-[42%_50%]" />
      <div>
        <h2 id="roles-title" className="t-h2 reveal m-0">{c.title}</h2>
        <ul className="reveal-group m-0 mt-6 list-none p-0">
          {c.roles.map(([name, line], i) => {
            const { icon: Icon, sketch, size } = ROLE[i];
            return (
              <li key={name} className="grid grid-cols-[minmax(0,1fr)_5.75rem] items-center gap-4 border-t border-k-line py-4 sm:grid-cols-[1.5rem_minmax(0,1fr)_11rem] lg:min-h-[8.3125rem]">
                <Icon className="size-6 max-sm:hidden" aria-hidden />
                <div>
                  <h3 className="t-role m-0">{name}</h3>
                  <p className="t-body m-0 mt-1 text-pretty text-k-muted">{line}</p>
                </div>
                <span className="grid h-16 justify-items-center overflow-hidden sm:h-26 [&>*]:self-center"><Doodle name={sketch} className={size} /></span>
              </li>
            );
          })}
        </ul>
        <p className="t-small m-0 mt-4 text-k-muted">{c.demo}</p>
        <Link to="/os" className={cn(OUTLINE, "mt-5")}>{c.open} <ArrowRight className="size-5" aria-hidden /></Link>
      </div>
    </section>
  );
}
