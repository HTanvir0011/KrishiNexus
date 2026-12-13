// Build-time static generation, run after `vite build`: writes /team/ and /guide/ (each also in Bangla, under bn/),
// /team/team.json (the mobile app reads it), sitemap.xml and robots.txt into dist/.
// Why this and not a framework: moving the SPA to Next.js or Astro the day before judging would put every working route
// at risk, while two content pages only need complete HTML at build time. They are rendered from the same JSON the SPA
// reads (src/data/*.json), need no JavaScript, and serve.py and nginx already serve dist/team/index.html at /team/.

import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { ArrowRight, BriefcaseBusiness, Download, GitBranch, Globe, Mail, MessageCircle } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const team = read("src/data/team.json");
const guide = read("src/data/guide.json");
const site = read("src/data/site.json");
const ORIGIN = site.origin;
const today = new Date().toISOString().slice(0, 10);

const esc = (text) => String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
// The same lucide icons the SPA uses, as inline SVG.
const icon = (Icon, size = 16) => renderToStaticMarkup(createElement(Icon, { size, "aria-hidden": true }));
const bnDigits = (value) => String(value).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

// The SPA's self-hosted Anek Bangla faces (hashed /assets/ files), so these pages use the same type at no extra cost.
// The dev server (vite.config.ts) may run this before any build; the pages then fall back to the system font.
const builtCss = (existsSync(join(dist, "assets")) ? readdirSync(join(dist, "assets")) : []).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(dist, "assets", f), "utf8")).join("");
const fontFaces = (builtCss.match(/@font-face\{[^}]*\}/g) ?? []).filter((rule) => rule.includes("Anek Bangla")).join("");

const WORDMARK = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#006A4E"/><rect x="6" y="6" width="5" height="12" rx="1.2" fill="#fff"/><rect x="13" y="6" width="5" height="5" rx="1.2" fill="#EDB723"/><rect x="13" y="13" width="5" height="5" rx="1.2" fill="#6FA8B5"/></svg>`;
// The same mark, white tile on the deep-teal footer, at the footer's 108px.
const WORDMARK_ON_DEEP = `<svg viewBox="0 0 24 24" width="108" height="108" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#fff"/><rect x="6" y="6" width="5" height="12" rx="1.2" fill="#0b4a46"/><rect x="13" y="6" width="5" height="5" rx="1.2" fill="#EDB723"/><rect x="13" y="13" width="5" height="5" rx="1.2" fill="#6FA8B5"/></svg>`;
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='2' y='2' width='20' height='20' rx='5' fill='%23006A4E'/%3E%3Crect x='6' y='6' width='5' height='12' rx='1.2' fill='%23ffffff'/%3E%3Crect x='13' y='6' width='5' height='5' rx='1.2' fill='%23EDB723'/%3E%3Crect x='13' y='13' width='5' height='5' rx='1.2' fill='%236FA8B5'/%3E%3C/svg%3E";

// Design tokens: every --color-* declaration in index.css's @theme block, so the ramps never drift from the SPA.
const indexCss = readFileSync(join(root, "src/index.css"), "utf8");
// The block ends at the first unindented "}" (the keyframes inside it are indented).
const themeBlock = indexCss.slice(indexCss.indexOf("@theme"), indexCss.indexOf("\n}", indexCss.indexOf("@theme")));
const tokens = [...themeBlock.matchAll(/^\s*(--color-[\w-]+):\s*([^;]+);/gm)];
const TOKENS = tokens.map(([, name, value]) => `${name}:${value.trim()}`).join(";");

// The page's own short names, defined from those tokens.
const CSS = `
:root{${TOKENS};--nav-h:51px;--deep:#073d3d;--cream:#f0f2dd;--canvas:var(--color-canvas);--em7:var(--color-emerald-700);--em8:var(--color-emerald-800);--em50:var(--color-emerald-50);--s9:var(--color-slate-900);--s7:var(--color-slate-700);--s6:var(--color-slate-600);--s5:var(--color-slate-500);--s3:var(--color-slate-300);--s2:var(--color-slate-200);--s1:var(--color-slate-100);--card:0 1px 2px color-mix(in srgb,var(--color-slate-900) 5%,transparent),0 6px 18px color-mix(in srgb,var(--color-slate-900) 6%,transparent)}
*{box-sizing:border-box}
html{background:var(--canvas);scrollbar-color:var(--s3) transparent}
body{margin:0;background:var(--canvas);color:var(--s9);font:15px/1.55 "Anek Bangla Variable","Anek Bangla",system-ui,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
[lang=bn]{line-height:1.7}
a{color:var(--em7);text-underline-offset:3px}
a:hover{color:var(--em8)}
:focus-visible{outline:2px solid var(--em7);outline-offset:2px}
::selection{background:var(--color-emerald-100);color:var(--color-emerald-900)}
svg{flex-shrink:0}
.wrap{margin:0 auto;padding:0 5%}
.strip{background:var(--deep);color:#fff;font-size:13px}
.strip .wrap{display:flex;align-items:center;gap:12px;min-height:36px}
.strip b{flex-shrink:0;padding:2px 10px;border-radius:999px;background:var(--cream);color:var(--deep);font-size:12px}
.strip span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.skip{position:absolute;left:-9999px;top:8px;z-index:20;background:#fff;padding:10px 14px;border-radius:8px}
.skip:focus{left:16px}
.top{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.88);backdrop-filter:blur(12px);border-bottom:1px solid color-mix(in srgb,var(--color-slate-200) 80%,transparent)}
.bar{display:flex;align-items:center;gap:0 12px;min-height:var(--nav-h)}
.brand{display:inline-flex;align-items:center;gap:8px;min-height:44px;color:var(--s9);text-decoration:none;font-size:16px;font-weight:600;letter-spacing:-.01em}
.brand b{color:var(--em7);font-weight:600}
.explore{position:relative;margin-left:auto}
.explore summary{list-style:none;cursor:pointer}
.explore summary::-webkit-details-marker{display:none}
.explore summary::after{content:"";width:6px;height:6px;margin:-3px 0 0 8px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
.explore[open] summary::after{margin-top:3px;transform:rotate(-135deg)}
.explore nav{position:absolute;right:0;top:calc(100% + 6px);z-index:20;display:grid;width:224px;padding:6px;background:#fff;border:1px solid var(--s2);border-radius:12px;box-shadow:var(--card)}
.explore summary,.explore nav a,.lang{display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:0 12px;border-radius:8px;color:var(--s7);text-decoration:none;font-size:14px;font-weight:500;white-space:nowrap}
.explore summary:hover,.explore nav a:hover,.lang:hover{color:var(--s9);background:var(--s1)}
.explore nav a[aria-current=page]{color:var(--deep);background:var(--cream)}
.lang{box-shadow:inset 0 0 0 1px var(--s3);background:#fff}
main{padding-bottom:64px}
h1{margin:44px 0 0;font-size:32px;line-height:1.2;font-weight:700;color:var(--deep)}
@media (min-width:640px){h1{font-size:44px}}
@media (min-width:1280px){h1{margin-top:90px;font-size:56px}}
[lang=bn] h1,[lang=bn] h2{letter-spacing:0;line-height:1.32}
h2{margin:0;font-size:24px;line-height:1.25;letter-spacing:-.02em;font-weight:600}
.lede{margin:12px 0 0;max-width:46rem;color:var(--s6);font-size:17px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:32px 0 0;padding:0}
@media (min-width:768px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (min-width:1280px){.grid{grid-template-columns:repeat(6,minmax(0,1fr))}}
.card{display:flex;flex-direction:column;min-width:0;overflow:hidden;background:#fff;border:1px solid var(--s2);border-radius:12px}
.card img{display:block;width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;background:var(--s1)}
.card .body{display:flex;flex:1;flex-direction:column;padding:14px}
.card h3{margin:0;font-size:16px;line-height:1.35;font-weight:600}
.card .role{margin:2px 0 0;font-size:13px;font-weight:500;color:var(--em8)}
.card .bio{margin:8px 0 0;font-size:13px;line-height:1.6;color:var(--s6)}
.links{display:flex;flex-wrap:wrap;gap:4px;list-style:none;margin:auto 0 0 -8px;padding:8px 0 0}
.links a{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 8px;border-radius:8px;color:var(--s7);text-decoration:none;font-size:13px;font-weight:500}
.links a:hover{background:var(--s1);color:var(--s9)}
.panel{margin-top:48px;padding:20px;background:#fff;border:1px solid var(--s2);border-radius:12px;box-shadow:var(--card)}
.panel p{margin:8px 0 0;max-width:48rem;color:var(--s6)}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;margin-top:16px}
.btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:8px;background:var(--em7);color:#fff;text-decoration:none;font-size:15px;font-weight:600;box-shadow:0 1px 2px color-mix(in srgb,var(--color-slate-900) 8%,transparent)}
.btn:hover{background:var(--em8);color:#fff}
.btn.quiet{background:#fff;color:var(--s9);box-shadow:inset 0 0 0 1px var(--s3)}
.btn.quiet:hover{background:var(--s1)}
.meta{color:var(--s6);font-size:13px}
.inline{display:inline-flex;align-items:center;gap:6px;min-height:44px;font-weight:600;text-decoration:none}
footer{margin-top:40px;background:var(--deep);color:#fff}
.foot{display:grid;gap:40px;padding:40px 5% 0}
.foot-about{display:flex;flex-direction:column;min-width:0}
.foot-about hr{width:100%;max-width:600px;margin:20px 0;border:0;border-top:1px solid rgba(255,255,255,.25)}
.foot-about h2{margin:0;font-size:32px;line-height:1.375;font-weight:700;color:#fff}
.foot-about p{margin:16px 0 0;max-width:600px;font-size:16px;line-height:24px}
.doodle{display:block;background:currentColor;-webkit-mask:var(--m) center/100% 100% no-repeat;mask:var(--m) center/100% 100% no-repeat}
.foot-village{margin-top:40px;width:100%;max-width:600px;aspect-ratio:2400/182;color:rgba(255,255,255,.85)}
.foot-cols{display:grid;align-content:start;gap:40px 28px;padding-bottom:40px}
.foot-cols h3{margin:0;font-size:16px;line-height:24px;font-weight:700;letter-spacing:.8px;text-transform:uppercase}
.foot-cols ul{display:grid;gap:9px;list-style:none;margin:12px 0 0;padding:0;font-size:15px;line-height:24px;color:rgba(255,255,255,.9)}
.foot-cols a{color:#fff;text-decoration:none}
.foot-cols a:hover{color:#bdec3c;text-decoration:underline}
.foot-cols .small{font-size:12px;line-height:19.5px;color:rgba(255,255,255,.85)}
.foot-cols a.apk{display:inline-flex;align-items:center;gap:8px;margin-top:4px;padding:8px 12px;border:1px solid rgba(255,255,255,.3);border-radius:8px;background:#000;font-size:14px;font-weight:600;text-decoration:none}
.foot-cols a.apk:hover{background:rgba(0,0,0,.8);color:#fff}
.foot-grass{margin-top:-12px;width:100%;aspect-ratio:2400/187;color:var(--cream)}
.rights{margin:-1px 0 0;padding:20px 16px;background:var(--cream);color:var(--s9);text-align:center;font-size:13px}
@media (max-width:639px){.foot-grass{aspect-ratio:auto;height:40px;-webkit-mask-size:cover;mask-size:cover}}
@media (min-width:500px){.foot-cols{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:640px){.foot-about h2{font-size:44px}}
@media (min-width:800px){.foot-cols{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (min-width:1200px){.foot{grid-template-columns:3fr 5fr}.foot-village{margin-top:auto}.foot-cols{padding-bottom:5vw}}
`;

const GUIDE_CSS = `
.guide{display:grid;gap:0 48px;align-items:start}
@media (min-width:1024px){.guide{grid-template-columns:220px minmax(0,1fr)}.toc{position:sticky;top:calc(var(--nav-h) + 24px);grid-row:1/span 2}}
.guide header{grid-column:-2/-1;border-bottom:1px solid var(--s2);padding-bottom:24px}
.guide .lede{max-width:66ch;font-size:18px}
.toc h2{margin:24px 0 8px;font-size:14px;letter-spacing:0;color:var(--s9)}
.toc ol{list-style:none;margin:0;padding:0;border-left:1px solid var(--s2)}
.toc a{display:flex;align-items:center;min-height:44px;padding:4px 16px;margin-left:-1px;border-left:2px solid transparent;color:var(--s6);text-decoration:none;font-size:14px;font-weight:500}
.toc a:hover{color:var(--s9);border-left-color:var(--s3)}
.content{grid-column:-2/-1}
.content section{padding-top:48px;scroll-margin-top:calc(var(--nav-h) + 24px)}
.content p,.content li,.content dd{max-width:66ch;color:var(--s9);font-size:18px}
.content p{margin:16px 0 0}
.content ol,.content ul{margin:16px 0 0;padding-left:24px}
.content li{margin:10px 0 0;padding-left:4px}
.content li::marker{color:var(--em7);font-weight:600}
.faq{margin:4px 0 0}
.faq dt{margin:24px 0 0;font-weight:600;font-size:18px}
.faq dd{margin:4px 0 0}
@media print{
  .strip,.top,.toc,footer,.skip,.actions,.no-print{display:none!important}
  html,body{background:#fff}
  body{color:#000;font-size:11pt}
  .guide{display:block}
  .content{max-width:none}
  .content section{padding-top:16px;break-inside:avoid-page}
  .content p,.content li,.content dd{color:#000;font-size:11pt}
  a{color:#000}
  .content a[href^="http"]::after,.content a[href^="/"]::after{content:" (" attr(href) ")";font-size:9pt;color:#444}
  h1{margin-top:0;font-size:22pt}
}
`;

const COPY = {
  en: {
    skip: "Skip to content", other: "বাংলা", otherLang: "bn",
    nav: { docs: "Whitepaper", guide: "User guide", team: "Team" }, explore: "Explore", latest: "Latest",
    foot: { name: "KrishiNexus OS", use: "Use it", read: "Read", agents: "The agents", tools: "Tool servers", showcase: "Showcase", appTitle: "Android app", appLine: "Same account as the website", login: "Log in", os: "Live workspace", rights: "© 2026 KrishiNexus OS. Built in Bangladesh by Team Heat Wave.",
      lede: "Fair prices, cold storage and flood warnings for Bangladeshi smallholders, asked and answered in Bangla.",
      agentNames: ["Optical grader", "Market agent", "Cold-chain agent", "Flood and credit agent"], servers: ["Market and syndicate", "Cold chain and storage", "Weather and flood"] },
    app: "Get the Android app", appMeta: `About ${site.apk_size_mb} MB · Android ${site.android_min} or newer`, older: "For older phones (32-bit)",
    congress: "International AI Builders Congress 2026 · AgriSphere AI track, FarmMarket · Showcase on 26 December 2026 at Daffodil International University.",
    open: "Open KrishiNexus OS",
    teamTitle: "Team Heat Wave · the people behind KrishiNexus OS",
    teamLede: "The people building KrishiNexus OS: five builders in Bangladesh and an advisor who joins online.",
    teamDescription: "Team Heat Wave builds KrishiNexus OS, an AI system that helps Bangladeshi farmers sell at a fair price, find cold storage and harvest before floods.",
    aboutTitle: "What we are building",
    about: "KrishiNexus OS listens to a farmer's question in their own dialect and answers with a decision: grade the crop, sell on a shared truck past the middlemen, keep it in cold storage with credit, or harvest before a flood. Buyers bid in the open, drivers deliver, and the bank holds the payment until delivery.",
    portrait: (name) => `Portrait of ${name}`, on: (name, network) => `${name} on ${network}`,
    guideDescription: "How to use KrishiNexus, step by step, for farmers, buyers, truck drivers, co-ops, cold stores and banks: accounts and data, live tracking, and the Android app.",
  },
  bn: {
    skip: "মূল অংশে যান", other: "English", otherLang: "en",
    nav: { docs: "শ্বেতপত্র", guide: "ব্যবহার নির্দেশিকা", team: "দল" }, explore: "ঘুরে দেখুন", latest: "সর্বশেষ",
    foot: { name: "কৃষিনেক্সাস ওএস", use: "ব্যবহার করুন", read: "পড়ুন", agents: "এজেন্ট", tools: "টুল সার্ভার", showcase: "প্রদর্শনী", appTitle: "অ্যান্ড্রয়েড অ্যাপ", appLine: "ওয়েবসাইটের একই অ্যাকাউন্ট", login: "লগ ইন", os: "লাইভ ওয়ার্কস্পেস", rights: "© ২০২৬ কৃষিনেক্সাস ওএস। বাংলাদেশে তৈরি করেছে টিম হিট ওয়েভ।",
      lede: "ছোট কৃষকের জন্য ন্যায্য দাম, হিমাগার আর বন্যার আগাম খবর, প্রশ্ন ও উত্তর বাংলায়।",
      agentNames: ["অপটিক্যাল গ্রেডার", "বাজার এজেন্ট", "কোল্ড-চেইন এজেন্ট", "বন্যা ও ঋণ এজেন্ট"], servers: ["বাজার ও সিন্ডিকেট", "কোল্ড চেইন ও হিমাগার", "আবহাওয়া ও বন্যা"] },
    app: "অ্যান্ড্রয়েড অ্যাপ নিন", appMeta: `প্রায় ${bnDigits(site.apk_size_mb)} এমবি · অ্যান্ড্রয়েড ${bnDigits(site.android_min)} বা নতুন`, older: "পুরোনো ফোনের জন্য (৩২-বিট)",
    congress: "ইন্টারন্যাশনাল এআই বিল্ডার্স কংগ্রেস ২০২৬ · এগ্রিস্ফিয়ার এআই ট্র্যাক, ফার্মমার্কেট · প্রদর্শনী ২৬ ডিসেম্বর ২০২৬, ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি।",
    open: "কৃষিনেক্সাস ওএস খুলুন",
    teamTitle: "টিম হিট ওয়েভ · কৃষিনেক্সাস ওএসের পেছনের মানুষেরা",
    teamLede: "কৃষিনেক্সাস ওএস যাঁরা তৈরি করছেন: বাংলাদেশে পাঁচজন নির্মাতা, আর অনলাইনে যুক্ত একজন উপদেষ্টা।",
    teamDescription: "টিম হিট ওয়েভ কৃষিনেক্সাস ওএস তৈরি করছে: একটি এআই ব্যবস্থা, যা বাংলাদেশের কৃষককে ন্যায্য দামে বেচতে, হিমাগারে জায়গা পেতে আর বন্যার আগে ফসল তুলতে সাহায্য করে।",
    aboutTitle: "আমরা যা তৈরি করছি",
    about: "কৃষিনেক্সাস ওএস কৃষকের নিজের ভাষায় প্রশ্ন শোনে আর সিদ্ধান্ত দেয়: ফসল গ্রেড, মধ্যস্বত্বভোগী এড়িয়ে যৌথ ট্রাকে বিক্রি, ঋণসহ হিমাগারে রাখা, বা বন্যার আগে ধান কাটা। ক্রেতারা খোলাখুলি দর দেন, চালক পৌঁছে দেন, আর ডেলিভারি পর্যন্ত ব্যাংক টাকা আটকে রাখে।",
    portrait: (name) => `${name}-এর প্রতিকৃতি`, on: (name, network) => `${network}-এ ${name}`,
    guideDescription: "কৃষিনেক্সাস ধাপে ধাপে ব্যবহারের নিয়ম: কৃষক, ক্রেতা, ট্রাকচালক, সমবায়, হিমাগার ও ব্যাংকের জন্য; অ্যাকাউন্ট ও তথ্য, লাইভ ট্র্যাকিং আর অ্যান্ড্রয়েড অ্যাপ।",
  },
};

const LINKS = {
  github: { icon: GitBranch, label: "GitHub" },
  linkedin: { icon: BriefcaseBusiness, label: "LinkedIn" },
  facebook: { icon: MessageCircle, label: "Facebook" },
  website: { icon: Globe, label: "Website" },
  email: { icon: Mail, label: "Email" },
};

/** /team/ and /team/bn/ (or the guide's pair): English at the base path, Bangla under bn/. */
const pathFor = (base, lang) => (lang === "bn" ? `${base}bn/` : base);

/** The static twin of src/story/SiteFooter.tsx: keep the two in step. */
function footer(lang) {
  const c = COPY[lang];
  const f = c.foot;
  const group = (title, items) => `<section aria-label="${esc(title)}"><h3>${esc(title)}</h3><ul>${items.join("")}</ul></section>`;
  const a = (href, text) => `<li><a href="${esc(href)}">${esc(text)}</a></li>`;
  return `<footer>
<div class="foot">
<div class="foot-about">
${WORDMARK_ON_DEEP}
<hr>
<h2>${esc(f.name)}</h2>
<p>${esc(f.lede)}</p>
<span class="doodle foot-village" style="--m:url(/doodles/village.webp)" aria-hidden="true"></span>
</div>
<div class="foot-cols">
${group(f.use, [a("/os", f.os), a("/login", f.login), a(site.apk, c.app)])}
${group(f.read, [a("/docs", c.nav.docs), a(pathFor("/guide/", lang), c.nav.guide), a(pathFor("/team/", lang), c.nav.team)])}
${group(f.agents, f.agentNames.map((n) => a("/#agents-title", n)))}
${group(f.tools, f.servers.map((n) => a("/#tools-title", n)))}
${group(f.showcase, c.congress.split(" · ").map((line) => `<li>${esc(line.replace(/[.।]$/, ""))}</li>`))}
${group(f.appTitle, [`<li class="small">${esc(f.appLine)}</li>`, `<li><a class="apk" href="${site.apk}">${icon(Download)} ${esc(c.app)}</a></li>`])}
</div>
</div>
<span class="doodle foot-grass" style="--m:url(/doodles/grass.webp)" aria-hidden="true"></span>
<p class="rights">${esc(f.rights)}</p>
</footer>`;
}

function page({ lang, base, current, title, description, jsonLd = "", css = "", main }) {
  const c = COPY[lang];
  const url = `${ORIGIN}${pathFor(base, lang)}`;
  const image = `${ORIGIN}/icons/Icon-512.png`;
  const nav = [["/docs", c.nav.docs], [pathFor("/guide/", lang), c.nav.guide], [pathFor("/team/", lang), c.nav.team]];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${ORIGIN}${base}">
<link rel="alternate" hreflang="bn" href="${ORIGIN}${base}bn/">
<link rel="alternate" hreflang="x-default" href="${ORIGIN}${base}">
<meta name="theme-color" content="#006A4E">
<link rel="icon" type="image/svg+xml" href="${FAVICON}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/Icon-192.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="KrishiNexus OS">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:locale" content="${lang === "bn" ? "bn_BD" : "en_US"}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
${jsonLd ? `<script type="application/ld+json">${jsonLd}</script>\n` : ""}<style>${fontFaces}${CSS}${css}</style>
</head>
<body>
<a class="skip" href="#main">${esc(c.skip)}</a>
<div class="strip"><div class="wrap"><b>${esc(c.latest)}</b><span>${esc(c.congress)}</span></div></div>
<header class="top"><div class="wrap bar">
<a class="brand" href="/" aria-label="KrishiNexus OS, overview">${WORDMARK}<span>KrishiNexus <b>OS</b></span></a>
<details class="explore"><summary>${esc(c.explore)}</summary><nav aria-label="Main">${nav.map(([href, label]) => `<a href="${href}"${href === pathFor(current, lang) ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav></details>
<a class="lang" href="${pathFor(base, c.otherLang)}" hreflang="${c.otherLang}" lang="${c.otherLang}">${c.other}</a>
</div></header>
<main id="main" class="wrap">
${main}
</main>
${footer(lang)}
</body>
</html>
`;
}

const appButtons = (lang) => {
  const c = COPY[lang];
  return `<div class="actions"><a class="btn" href="${site.apk}">${icon(Download)} ${esc(c.app)}</a><span class="meta">${esc(c.appMeta)} · <a class="inline" href="${site.apk_armv7}">${esc(c.older)}</a></span></div>`;
};

function teamPage(lang) {
  const c = COPY[lang];
  const other = lang === "bn" ? "en" : "bn";
  const cards = team.members.map((m) => {
    const name = m.name[lang];
    const links = m.links.map((link) => {
      const kind = LINKS[link.type] ?? LINKS.website;
      return `<li><a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(c.on(name, kind.label))}">${icon(kind.icon)} ${kind.label}</a></li>`;
    }).join("");
    return `<article class="card">
<img src="${m.photo_small}" srcset="${m.photo_small} 320w, ${m.photo} 640w" sizes="(min-width: 1280px) 192px, (min-width: 768px) 30vw, 46vw" width="640" height="800" loading="lazy" decoding="async" alt="${esc(c.portrait(name))}">
<div class="body"><h3>${esc(name)}</h3><p class="role">${esc(m.role[lang])}</p><p class="bio">${esc(m.bio[lang])}</p>${links ? `<ul class="links">${links}</ul>` : ""}</div>
</article>`;
  }).join("\n");
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: team.team,
    url: `${ORIGIN}/team/`,
    description: c.teamDescription,
    member: team.members.map((m) => ({
      "@type": "Person",
      name: m.name[lang],
      alternateName: m.name[other],
      jobTitle: m.role[lang],
      image: `${ORIGIN}${m.photo}`,
      sameAs: m.links.map((link) => link.url),
    })),
  }).replace(/</g, "\\u003c");
  const main = `<section aria-labelledby="team-heading">
<h1 id="team-heading">${esc(lang === "bn" ? "টিম হিট ওয়েভ" : team.team)}</h1>
<p class="lede">${esc(c.teamLede)}</p>
<div class="grid">
${cards}
</div>
</section>
<section class="panel" aria-labelledby="about-heading">
<h2 id="about-heading">${esc(c.aboutTitle)}</h2>
<p>${esc(c.about)}</p>
<div class="actions"><a class="btn quiet" href="/">${esc(c.open)} ${icon(ArrowRight)}</a></div>
${appButtons(lang)}
</section>`;
  return page({ lang, base: "/team/", current: "/team/", title: c.teamTitle, description: c.teamDescription, jsonLd, main });
}

function guidePage(lang) {
  const c = COPY[lang];
  const g = guide[lang];
  const block = (b) => {
    if (b.p) return `<p>${esc(b.p)}</p>`;
    if (b.ul) return `<ul>${b.ul.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
    if (b.ol) return `<ol>${b.ol.map((item) => `<li>${esc(item)}</li>`).join("")}</ol>`;
    if (b.faq) return `<dl class="faq">${b.faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl>`;
    if (b.link) return `<p><a class="inline" href="${esc(b.link.href)}">${esc(b.link.text)} ${icon(ArrowRight)}</a></p>`;
    if (b.app) return appButtons(lang);
    throw new Error(`Unknown guide block: ${JSON.stringify(b)}`);
  };
  const main = `<article class="guide">
<header><h1>${esc(g.title)}</h1><p class="lede">${esc(g.lede)}</p><p class="meta">${esc(g.updated)} ${guide.updated}</p></header>
<nav class="toc" aria-labelledby="toc-heading"><h2 id="toc-heading">${esc(g.contents)}</h2><ol>${g.sections.map((s) => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join("")}</ol></nav>
<div class="content">
${g.sections.map((s) => `<section id="${s.id}" aria-labelledby="${s.id}-heading"><h2 id="${s.id}-heading">${esc(s.title)}</h2>${s.blocks.map(block).join("")}</section>`).join("\n")}
</div>
</article>`;
  return page({ lang, base: "/guide/", current: "/guide/", title: `${g.title} · KrishiNexus OS`, description: c.guideDescription, css: GUIDE_CSS, main });
}

const written = {};
function write(rel, text) {
  mkdirSync(dirname(join(dist, rel)), { recursive: true });
  writeFileSync(join(dist, rel), text);
  written[rel] = text;
}

for (const lang of ["en", "bn"]) {
  write(`${pathFor("team/", lang)}index.html`, teamPage(lang));
  write(`${pathFor("guide/", lang)}index.html`, guidePage(lang));
}
copyFileSync(join(root, "src/data/team.json"), join(dist, "team/team.json"));

// Only pages with their own HTML: /docs and /signup are JS-only shells with the same head as "/", so they are left out.
const pages = [["/", null], ["/team/", "/team/bn/"], ["/guide/", "/guide/bn/"]];
const alternates = (en, bn) => (bn
  ? `<xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}${en}"/><xhtml:link rel="alternate" hreflang="bn" href="${ORIGIN}${bn}"/>`
  : "");
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.flatMap(([en, bn]) => (bn ? [en, bn] : [en]).map((loc) => `<url><loc>${ORIGIN}${loc}</loc><lastmod>${today}</lastmod>${alternates(en, bn)}</url>`)).join("\n")}
</urlset>
`);
write("robots.txt", `User-agent: *
Allow: /
Disallow: /os
Disallow: /admin
Disallow: /api/

Sitemap: ${ORIGIN}/sitemap.xml
`);

// Self-check: every page is complete, the structured data parses, and nothing rendered "undefined".
for (const [rel, html] of Object.entries(written).filter(([rel]) => rel.endsWith(".html"))) {
  for (const needle of ["<h1", 'rel="canonical"', 'property="og:title"', 'href="/"', 'href="/docs"', site.apk]) assert.ok(html.includes(needle), `${rel} lacks ${needle}`);
  assert.ok(!/undefined|\[object Object\]/.test(html), `${rel} rendered a missing value`);
}
for (const lang of ["en", "bn"]) {
  const html = written[`${pathFor("team/", lang)}index.html`];
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(ld["@type"], "Organization");
  assert.equal(ld.member.length, team.members.length);
  assert.equal((html.match(/<article class="card">/g) ?? []).length, team.members.length);
}
assert.ok(tokens.length > 0, "no --color-* tokens found in src/index.css @theme");
const known = new Set(tokens.map(([, name]) => name));
for (const [, name] of (CSS + GUIDE_CSS).matchAll(/var\((--color-[\w-]+)\)/g)) assert.ok(known.has(name), `inline CSS uses ${name}, which is not defined in src/index.css @theme`);
assert.ok(fontFaces.includes("Anek Bangla"), "no Anek Bangla @font-face found in dist/assets");
assert.deepEqual(JSON.parse(readFileSync(join(dist, "team/team.json"), "utf8")), team);
console.log(`prerender: ${Object.keys(written).length} files and team/team.json written to dist/`);
