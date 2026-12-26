import { ArrowRight, CircleCheck, Download } from "lucide-react";

import site from "../data/site.json";
import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { Link } from "../lib/router";
import { useDark } from "../lib/theme";
import { useAppState } from "../state/store";
import { Doodle } from "./Doodles";
import { LimeButton, SECTION } from "./parts";

const COPY = {
  en: {
    title: "Take KrishiNexus to the field",
    lede: "The Android app uses the same account as the website, so a farmer can start on one and carry on with the other.",
    points: ["Ask in Bangla or a regional dialect, by voice", "Grade a crop with the phone’s camera", "Sell to a buyer, book the truck and get paid (demo payments)", "Made to work offline from a union kiosk, once one is set up"],
    get: "Get the Android app",
    meta: (mb: string, android: string) => `About ${mb} MB, Android ${android} or newer`,
    guide: "How to install it, step by step", older: "For older phones (32-bit)",
    screen: "The app’s first screen: a large microphone button, a field to type in, and example questions.",
  },
  bn: {
    title: "কৃষিনেক্সাস মাঠে নিয়ে যান",
    lede: "অ্যান্ড্রয়েড অ্যাপে ওয়েবসাইটের একই অ্যাকাউন্ট চলে, তাই কৃষক একটিতে শুরু করে অন্যটিতে চালিয়ে যেতে পারেন।",
    points: ["মুখে বাংলায় বা আঞ্চলিক ভাষায় প্রশ্ন", "ফোনের ক্যামেরায় ফসলের মান যাচাই", "ক্রেতার কাছে বিক্রি, ট্রাক বুকিং আর টাকা পাওয়া (ডেমো লেনদেন)", "ইউনিয়ন কিয়স্ক চালু হলে সেখান থেকে ইন্টারনেট ছাড়াও চলবে"],
    get: "অ্যান্ড্রয়েড অ্যাপ নিন",
    meta: (mb: string, android: string) => `প্রায় ${mb} এমবি, অ্যান্ড্রয়েড ${android} বা নতুন`,
    guide: "কীভাবে ইনস্টল করবেন, ধাপে ধাপে", older: "পুরোনো ফোনের জন্য (৩২-বিট)",
    screen: "অ্যাপের প্রথম পর্দা: বড় মাইক্রোফোন বোতাম, লেখার ঘর আর নমুনা প্রশ্ন।",
  },
};

const LINK = "t-button inline-flex min-h-12 items-center gap-3 text-k-on-deep no-underline underline-offset-4 hover:underline";

/**
 * The Android app: the words, and a phone standing on a ledge in front of the farmer. The phone is grounded by four soft
 * shapes: the shade behind it, the light it throws, its cast shadow and the dark line where it touches the ledge.
 */
export function AppPanel() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const dark = useDark();
  const screen = lang === "bn" ? "app-bn" : dark ? "app-en-dark" : "app-en";
  return (
    <section aria-labelledby="app-title" className={SECTION}>
      <div className="on-deep reveal relative overflow-hidden rounded-[1.125rem] bg-k-deep text-k-on-deep wide:h-[41.5rem]">
        <div className="relative h-[23.75rem] overflow-hidden wide:absolute wide:inset-0 wide:h-auto">
          <img src="/photos/farmer-rahim.webp" alt="" loading="lazy" draggable={false}
            className="k-photo absolute inset-0 size-full object-cover object-[50%_20%] wide:left-[44.625rem] wide:w-[30.375rem]" />
          <span aria-hidden className="absolute top-[3.25rem] left-[34.25rem] h-[33.875rem] w-[16.625rem] rounded-[2.25rem] bg-k-shadow opacity-60 blur-[2.75rem] max-wide:hidden" />
          <span aria-hidden className="absolute inset-x-0 top-[22.5rem] h-[1.25rem] border-t-2 border-k-ledge-edge bg-k-ledge-top wide:top-[37.25rem] wide:h-[1.375rem]" />
          <span aria-hidden className="absolute top-[22.6875rem] left-[9rem] h-3 w-[9.375rem] rounded-full bg-(--k-pool) blur-[0.5rem] wide:top-[37.375rem] wide:left-[50.25rem] wide:h-4 wide:w-[16.25rem]" />
          <span aria-hidden className="absolute top-[22.75rem] left-[-2.625rem] h-3 w-48 rounded-full bg-k-shadow opacity-60 blur-[0.5rem] wide:top-[37.5625rem] wide:left-[29.25rem] wide:h-[0.9375rem] wide:w-[21rem]" />
          <span aria-hidden className="absolute top-[23.0625rem] left-[1.625rem] h-[0.4375rem] w-[8.75rem] rounded-full bg-k-shadow opacity-90 blur-[0.25rem] wide:top-[37.9375rem] wide:left-[37.5rem] wide:h-[0.5625rem] wide:w-[15.75rem]" />
          <span className="absolute top-[2.75rem] left-[1.125rem] block h-[20.5625rem] w-[9.75rem] rounded-[1.25rem] bg-k-bezel p-[0.3125rem] ring-1 ring-k-on-deep/30 wide:top-[1.875rem] wide:left-[36.75rem] wide:h-[36.375rem] wide:w-[17.25rem] wide:rounded-[2.1875rem] wide:p-2">
            <img src={`/photos/${screen}.webp`} alt={c.screen} loading="lazy" draggable={false} className="size-full rounded-[0.9375rem] object-cover object-top wide:rounded-[1.75rem]" />
          </span>
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2.875rem] bg-k-ledge-face max-wide:hidden" />
          <span aria-hidden className="absolute top-[34.75rem] left-[24.5rem] h-[7.1875rem] w-[10.5rem] overflow-hidden max-wide:hidden">
            <Doodle name="plants" className="w-[15.625rem] text-k-on-deep/75" />
          </span>
        </div>

        <div className="relative px-5 pt-7 pb-6 sm:px-8 wide:w-[34rem] wide:py-0 wide:pr-0 wide:pl-16 wide:pt-[3.5rem]">
          <h2 id="app-title" className="t-h2 m-0 text-balance">{c.title}</h2>
          <p className="t-body m-0 mt-4 text-pretty text-k-on-deep-muted wide:max-w-[30rem]">{c.lede}</p>
          <ul className="t-body m-0 mt-6 grid list-none gap-3 p-0">
            {c.points.map((point) => (
              <li key={point} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3"><CircleCheck className="mt-0.5 size-5" aria-hidden /> {point}</li>
            ))}
          </ul>
          <LimeButton href={site.apk} icon={Download} className="mt-6">{c.get}</LimeButton>
          <p className="t-small m-0 mt-2 text-k-on-deep-muted">{c.meta(num(site.apk_size_mb, lang), num(Number(site.android_min), lang))}</p>
          <div className="mt-2 flex flex-col items-start">
            <Link to={lang === "bn" ? "/guide/bn" : "/guide"} className={LINK}>{c.guide} <ArrowRight className="size-5" aria-hidden /></Link>
            <a href={site.apk_armv7} className={cn(LINK, "wide:max-w-[20rem]")}>{c.older} <Download className="size-5" aria-hidden /></a>
          </div>
        </div>
      </div>
    </section>
  );
}
