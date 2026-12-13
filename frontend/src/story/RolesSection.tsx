import { useId } from "react";

import { cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";

type RoleId = "farmers" | "buyers" | "drivers" | "desks";
const ROLES: RoleId[] = ["farmers", "buyers", "drivers", "desks"];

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

// Gemini-generated illustrative scenes, except haat-market (a real photo, Unsplash License); see public/photos/CREDITS.txt.
const PHOTO: Record<RoleId, string> = {
  farmers: "/photos/farmer-rahim.webp",
  buyers: "/photos/haat-market.webp",
  drivers: "/photos/cold-storage.webp",
  desks: "/photos/potato-grading.webp",
};

/** Sage shapes on a cream tile with 16-unit corners, drawn for this band: arcs (tall), slanted capsules (wide) and
 *  dots beside pills (taller). The viewBox sets the tile's shape, so each sizes itself from its width. */
const PATTERNS = {
  arcs: { box: "0 0 114 165", shapes: <>
    <circle cx="57" cy="-6" r="48" /><circle cx="118" cy="82" r="40" /><circle cx="6" cy="171" r="52" />
  </> },
  capsules: { box: "0 0 400 141", shapes: <>
    {[-40, 50, 140, 230, 320, 410].map((x) => <rect key={x} x={x} y="-15" width="48" height="170" rx="24" transform={`rotate(-38 ${x + 24} 70)`} />)}
  </> },
  dots: { box: "0 0 120 215", shapes: <>
    {[30, 107, 184].map((y) => <circle key={y} cx="31" cy={y} r="24" />)}
    {[-24, 52, 128, 204].map((y) => <rect key={y} x="66" y={y} width="46" height="64" rx="23" />)}
  </> },
};

function Pattern({ kind }: { kind: keyof typeof PATTERNS }) {
  const clip = useId();
  const { box, shapes } = PATTERNS[kind];
  const [, , w, h] = box.split(" ");
  return (
    <svg viewBox={box} aria-hidden className="block w-full">
      <clipPath id={clip}><rect width={w} height={h} rx="16" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width={w} height={h} fill="#f0f2dd" />
        <g fill="#86ac91">{shapes}</g>
      </g>
    </svg>
  );
}

const IMG = "block w-full rounded-[20px] object-cover transition-opacity hover:opacity-80";

/** The tiles above each role, in the band's four layouts: photo beside a tall pattern, wide photo over a pattern,
 *  photo beside a taller pattern, pattern over a wide photo. Beside-layouts take their height from the pattern. */
function Tiles({ id, layout }: { id: RoleId; layout: 0 | 1 | 2 | 3 }) {
  const photo = PHOTO[id];
  if (layout === 0 || layout === 2) {
    return (
      <div className="grid grid-cols-5 gap-[16px]">
        <div className="relative col-span-3">
          <img src={photo} alt="" loading="lazy" className={cn(IMG, "absolute inset-0 h-full")} />
        </div>
        <div className="col-span-2"><Pattern kind={layout === 0 ? "arcs" : "dots"} /></div>
      </div>
    );
  }
  return (
    <div className={cn("flex flex-col gap-[16px]", layout === 3 && "flex-col-reverse")}>
      <img src={photo} alt="" loading="lazy" className={cn(IMG, "aspect-[400/217]")} />
      <Pattern kind="capsules" />
    </div>
  );
}

/** The four roles on a teal band under a slanted top edge: tiles, then the role's name and line in white. Each opens
 *  its section of the user guide. The heading is for screen readers; the band shows none. */
export function RolesSection() {
  const c = useCopy(COPY);
  return (
    <section aria-labelledby="roles-title" className="on-brand my-6">
      <div aria-hidden className="h-[40px] w-full bg-brand-deep [clip-path:polygon(7%_0,100%_90%,100%_100%,0_100%,0_80%)]" />
      <div className="-mt-px bg-brand-deep px-[5%] py-[55px]">
        <h2 id="roles-title" className="sr-only">{c.title}</h2>
        <ul className="reveal-group m-0 grid list-none grid-cols-1 gap-x-[20px] gap-y-[40px] p-0 sm:grid-cols-2 xl:grid-cols-4">
          {ROLES.map((id, i) => (
            <li key={id} className="min-w-0">
              <Link to={`/guide#${id}`} className="block text-white no-underline">
                <Tiles id={id} layout={i as 0 | 1 | 2 | 3} />
                <h3 className="m-0 mt-[24px] text-[22px] leading-[33px] font-medium text-white">{c.roles[id].name}</h3>
                <p className="m-0 mt-[12px] text-[16px] leading-[24px] text-white">{c.roles[id].line}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
