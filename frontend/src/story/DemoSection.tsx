import { Play } from "lucide-react";
import { useRef, useState } from "react";

import { bnDigits, cn } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { useAppState } from "../state/store";
import { Head, SECTION } from "./parts";

/** Where each chapter starts in public/video/krishinexus-demo.mp4, in seconds. */
const STARTS = [21.64, 51.28, 68.8, 93.04, 103.28, 120.92, 146.96];

const COPY = {
  en: {
    title: "Watch the demo",
    lede: "Three minutes on the live site: a farmer asks in their dialect, the agents advise, a buyer bids, a driver delivers and a demo payment is released.",
    play: "Play the demo", label: "KrishiNexus demo video", chapters: "Chapters",
    failed: "The video could not be loaded. Check your connection and press a chapter to try again.",
    names: ["Why farmers sell at a loss", "Rahim asks in his dialect", "Potatoes graded from a photo", "Shared trucks and cold stores", "Bids, delivery and payment", "Credit from the bank", "The Android app"],
  },
  bn: {
    title: "ডেমো দেখুন",
    lede: "চালু সাইটে তিন মিনিট: কৃষক নিজের আঞ্চলিক ভাষায় প্রশ্ন করেন, এআই সহকারীরা পরামর্শ দেয়, ক্রেতা দর দেন, চালক পৌঁছে দেন, আর কৃষক টাকা পান (ডেমো লেনদেন)।",
    play: "ডেমো চালান", label: "কৃষিনেক্সাসের ডেমো ভিডিও", chapters: "ভিডিওর অংশ",
    failed: "ভিডিওটি আনা যায়নি। ইন্টারনেট সংযোগ দেখে নিচের একটি অংশ আবার চাপুন।",
    names: ["কৃষক কেন লোকসানে বেচেন", "রহিমের প্রশ্ন, নিজের ভাষায়", "ছবি দেখে আলুর মান যাচাই", "যৌথ ট্রাক ও হিমাগার", "দর, ডেলিভারি ও টাকা পাওয়া", "ব্যাংকের ঋণ", "অ্যান্ড্রয়েড অ্যাপ"],
  },
};

const clock = (seconds: number) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`;

/** The demo recording. Nothing loads until it is played; each chapter starts the video at its own time. */
export function DemoSection() {
  const c = useCopy(COPY);
  const lang = useAppState((s) => s.lang);
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  const playFrom = (seconds: number) => {
    const player = video.current;
    if (!player) return;
    if (failed) player.load();
    setFailed(false);
    setStarted(true);
    // Before the metadata is in, this sets the start position; after it, it seeks.
    player.currentTime = seconds;
    // A play() that a newer seek interrupts rejects; a file that cannot load is reported by the video's own error event.
    void player.play().catch(() => undefined);
    player.focus({ preventScroll: true });
    player.scrollIntoView({ block: "nearest" });
  };

  return (
    <section aria-labelledby="demo-title" className={SECTION}>
      <Head id="demo-title" title={c.title} lede={c.lede} sketch="sunrise" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[22.5rem_minmax(0,1fr)] lg:gap-12">
        <div className="reveal relative overflow-hidden rounded-[1.125rem] bg-k-deep max-lg:aspect-video lg:order-2 lg:min-h-[28rem]">
          <video ref={video} preload="none" playsInline controls={started} tabIndex={started ? 0 : -1} aria-label={c.label} aria-hidden={!started}
            onError={() => setFailed(true)} className="absolute inset-0 size-full object-contain">
            <source src="/video/krishinexus-demo.mp4" type="video/mp4" onError={() => setFailed(true)} />
            <track kind="captions" src="/video/krishinexus-demo.en.vtt" srcLang="en" label="English" default />
          </video>
          {!started && (
            <>
              <img src="/photos/potato-grading.webp" alt="" loading="lazy" draggable={false} className="k-photo absolute inset-0 size-full object-cover" />
              <span aria-hidden className="absolute inset-0 bg-k-shadow/25" />
              <button type="button" onClick={() => playFrom(0)}
                className="t-button absolute bottom-4 left-4 inline-flex min-h-14 items-center gap-3 rounded-full bg-k-paper py-2 pr-2 pl-6 text-k-paper-ink sm:bottom-6 sm:left-6">
                {c.play} <span aria-hidden className="grid size-10 place-items-center rounded-full bg-k-on-action text-k-action"><Play className="size-5" /></span>
              </button>
            </>
          )}
        </div>
        <div className="reveal">
          {failed && <p role="alert" className="t-body m-0 mb-4 text-k-danger">{c.failed}</p>}
          <ol aria-label={c.chapters} className="m-0 list-none border-t border-k-line p-0">
            {STARTS.map((at, i) => (
              <li key={at} className="border-b border-k-line last:border-0">
                <button type="button" onClick={() => playFrom(at)} className={cn("t-body grid min-h-12 w-full grid-cols-[2.5rem_minmax(0,1fr)_1.25rem] items-center gap-3 text-left font-semibold lg:min-h-16", "hover:text-k-brand hover:underline underline-offset-4")}>
                  <span className="t-small tabular-nums text-k-muted">{lang === "bn" ? bnDigits(clock(at)) : clock(at)}</span>
                  {c.names[i]}
                  <Play className="size-5" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
