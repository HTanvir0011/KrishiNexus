// Build-time static generation, run after `vite build`: writes /team/ and /guide/ (each also in Bangla, under bn/),
// /team/team.json (the mobile app reads it), sitemap.xml and robots.txt into dist/.
// Why this and not a framework: moving the SPA to Next.js or Astro the day before judging would put every working route
// at risk, while two content pages only need complete HTML at build time. They are rendered from the same JSON the SPA
// reads (src/data/*.json), need no JavaScript, and serve.py and nginx already serve dist/team/index.html at /team/.

import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { ArrowRight, BriefcaseBusiness, Download, GitBranch, Globe, Mail, MessageCircle, Moon } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const team = read("src/data/team.json");
const guide = read("src/data/guide.json");
const site = read("src/data/site.json");
const footerCopy = read("src/data/footer.json"); // shared with src/story/SiteFooter.tsx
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

const WORDMARK = `<svg width="32" height="32" aria-hidden="true" viewBox='0 0 32 32'><path transform='translate(1.3333 1.3333)' fill='var(--k-logo-field)' d='M0 3.4667C0 1.1556 1.1556 0 3.4667 0L5.8667 0C6.5778 0 6.9333.3556 6.9333 1.0667L6.9333 28.2667C6.9333 28.9778 6.5778 29.3333 5.8667 29.3333L3.4667 29.3333C1.1556 29.3333 0 28.1778 0 25.8667Z'/><path transform='translate(11.9333 1.3333)' fill='var(--k-logo-grain)' d='M0 1.0667C0 .3556.3556 0 1.0667 0L14.7333 0C15.7111 0 15.8.2822 15 .8467L.8733 10.7867C.2911 11.1956 0 11.0444 0 10.3333Z'/><path transform='translate(13.5 4.1035)' fill='var(--k-logo-leaf)' d='M15.7533.3698C16.6956-.3013 17.1667-.059 17.1667 1.0965L17.1667 22.6965C17.1667 23.8521 16.6956 24.0943 15.7533 23.4232L.4333 12.5165C-.1444 12.1032-.1444 11.6898.4333 11.2765Z'/><path transform='translate(11.9333 19.6561)' fill='var(--k-logo-water)' d='M0 .6772C0-.0339.2911-.185.8733.2239L15 10.1639C15.8 10.7284 15.7111 11.0106 14.7333 11.0106L1.0667 11.0106C.3556 11.0106 0 10.655 0 9.9439Z'/></svg>`;
// The same mark, white tile on the deep-teal footer, at the footer's 108px.
const WORDMARK_ON_DEEP = `<svg width="32" height="32" aria-hidden="true" viewBox='0 0 32 32'><path transform='translate(1.3333 1.3333)' fill='#fff' d='M0 3.4667C0 1.1556 1.1556 0 3.4667 0L5.8667 0C6.5778 0 6.9333.3556 6.9333 1.0667L6.9333 28.2667C6.9333 28.9778 6.5778 29.3333 5.8667 29.3333L3.4667 29.3333C1.1556 29.3333 0 28.1778 0 25.8667Z'/><path transform='translate(11.9333 1.3333)' fill='#edb723' d='M0 1.0667C0 .3556.3556 0 1.0667 0L14.7333 0C15.7111 0 15.8.2822 15 .8467L.8733 10.7867C.2911 11.1956 0 11.0444 0 10.3333Z'/><path transform='translate(13.5 4.1035)' fill='#aacfb8' d='M15.7533.3698C16.6956-.3013 17.1667-.059 17.1667 1.0965L17.1667 22.6965C17.1667 23.8521 16.6956 24.0943 15.7533 23.4232L.4333 12.5165C-.1444 12.1032-.1444 11.6898.4333 11.2765Z'/><path transform='translate(11.9333 19.6561)' fill='#6fa8b5' d='M0 .6772C0-.0339.2911-.185.8733.2239L15 10.1639C15.8 10.7284 15.7111 11.0106 14.7333 11.0106L1.0667 11.0106C.3556 11.0106 0 10.655 0 9.9439Z'/></svg>`;
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath transform='translate(1.3333 1.3333)' fill='%230b4a46' d='M0 3.4667C0 1.1556 1.1556 0 3.4667 0L5.8667 0C6.5778 0 6.9333.3556 6.9333 1.0667L6.9333 28.2667C6.9333 28.9778 6.5778 29.3333 5.8667 29.3333L3.4667 29.3333C1.1556 29.3333 0 28.1778 0 25.8667Z'/%3E%3Cpath transform='translate(11.9333 1.3333)' fill='%23edb723' d='M0 1.0667C0 .3556.3556 0 1.0667 0L14.7333 0C15.7111 0 15.8.2822 15 .8467L.8733 10.7867C.2911 11.1956 0 11.0444 0 10.3333Z'/%3E%3Cpath transform='translate(13.5 4.1035)' fill='%231d725f' d='M15.7533.3698C16.6956-.3013 17.1667-.059 17.1667 1.0965L17.1667 22.6965C17.1667 23.8521 16.6956 24.0943 15.7533 23.4232L.4333 12.5165C-.1444 12.1032-.1444 11.6898.4333 11.2765Z'/%3E%3Cpath transform='translate(11.9333 19.6561)' fill='%234e8c9b' d='M0 .6772C0-.0339.2911-.185.8733.2239L15 10.1639C15.8 10.7284 15.7111 11.0106 14.7333 11.0106L1.0667 11.0106C.3556 11.0106 0 10.655 0 9.9439Z'/%3E%3C/svg%3E";

// Design tokens: every --color-* declaration in index.css's @theme block, so the ramps never drift from the SPA.
const indexCss = readFileSync(join(root, "src/index.css"), "utf8");
// The block ends at the first unindented "}" (the keyframes inside it are indented).
const themeBlock = indexCss.slice(indexCss.indexOf("@theme"), indexCss.indexOf("\n}", indexCss.indexOf("@theme")));
const tokens = [...themeBlock.matchAll(/^\s*(--color-[\w-]+):\s*([^;]+);/gm)];
const TOKENS = tokens.map(([, name, value]) => `${name}:${value.trim()}`).join(";");
// The k-* palette the public pages use, light then dark, copied whole so the static pages follow the app's theme.
const lightAt = indexCss.indexOf(":root {\n  /* White paper");
const K_LIGHT = indexCss.slice(lightAt, indexCss.indexOf("\n}", lightAt) + 2);
const K_DARK = indexCss.slice(indexCss.indexOf("@media screen {", indexCss.indexOf("/* dark:start")), indexCss.indexOf("/* dark:end */"));

// The page's own short names, defined from those tokens.
const CSS = `
:root{${TOKENS};--script-scale:1;--nav-h:4.5rem}
${K_LIGHT}
${K_DARK}
*{box-sizing:border-box}
html{background:var(--k-page);font-size:clamp(16px,11.2px + .3333vw,20px);scrollbar-color:var(--k-control) transparent}
body{margin:0;background:var(--k-page);color:var(--k-ink);font:1rem/1.625 "Anek Bangla Variable","Anek Bangla",system-ui,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
[lang=bn]{line-height:1.76}
a{color:var(--k-brand);text-underline-offset:4px}
:focus-visible{outline:3px solid var(--k-focus);outline-offset:3px}
footer :focus-visible{outline-color:var(--k-action-hover)}
svg{flex-shrink:0}
.wrap{margin:0 auto;width:min(100% - 2.5rem,75rem)}
@media (min-width:640px){.wrap{width:min(100% - 4rem,75rem)}}
@media (min-width:1280px){.wrap{width:max(84%,min(100% - 4rem,75rem))}}
.skip{position:absolute;left:-9999px;top:8px;z-index:20;background:var(--k-card);padding:10px 14px;border-radius:8px}
.skip:focus{left:16px}
.top{position:sticky;top:0;z-index:10;background:var(--k-page)}
.bar{display:flex;align-items:center;gap:0 .25rem;min-height:var(--nav-h)}
.brand{display:inline-flex;align-items:center;gap:.625rem;min-height:44px;margin-right:auto;color:var(--k-ink);text-decoration:none;font-size:1.25rem;font-weight:700;letter-spacing:-.025em;white-space:nowrap}
.brand b{color:var(--k-brand);font-weight:400}
.bar nav{display:flex;align-items:center;gap:.25rem}
.item{display:inline-flex;align-items:center;gap:.5rem;min-height:44px;padding:0 .75rem;border:0;background:none;border-radius:999px;color:var(--k-ink);font:600 .875rem/1.375rem "Anek Bangla Variable","Anek Bangla",system-ui,sans-serif;text-decoration:none;white-space:nowrap;cursor:pointer}
.item:hover,.item[aria-current=page]{text-decoration:underline}
.item[hidden]{display:none}
.pill{display:inline-flex;align-items:center;justify-content:center;gap:.75rem;min-height:3rem;padding:0 1.5rem;border:1px solid var(--k-control);border-radius:999px;color:var(--k-ink);font-weight:600;text-decoration:none;white-space:nowrap}
.pill:hover{background:var(--k-soft)}
.bar .pill{margin-left:.5rem;font-size:.875rem}
@media (max-width:1023px){.bar{flex-wrap:wrap;padding-top:.75rem}.bar nav{order:9;width:100%;overflow-x:auto;margin:0 -.75rem}.bar .pill{display:none}.top{position:static}}
@media (max-width:639px){[data-theme-button] span{display:none}}
main{padding-bottom:4rem}
h1{margin:1.5rem 0 0;font-size:2.25rem;line-height:2.75rem;font-weight:700}
@media (min-width:1024px){h1{margin-top:2.5rem;font-size:3.25rem;line-height:3.75rem}}
h2{margin:0;font-size:1.75rem;line-height:2.25rem;font-weight:700}
[lang=bn] h1,[lang=bn] h2{line-height:1.4}
.lede{margin:.75rem 0 0;max-width:44rem;color:var(--k-muted);font-size:1.1875rem;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.5rem 1.25rem;margin:2.5rem 0 0;padding:0}
@media (min-width:768px){.grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:3rem 2rem}}
@media (max-width:419px){.grid{grid-template-columns:minmax(0,1fr)}}
.card{display:flex;flex-direction:column;min-width:0}
.card img{display:block;width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;object-position:50% 20%;border-radius:1.125rem;background:var(--k-track)}
@media (min-width:768px){.card img{aspect-ratio:1}}
.card .body{display:flex;flex:1;flex-direction:column;padding-top:1rem}
.card h3{margin:0;font-size:1.375rem;line-height:1.875rem;font-weight:600}
.card .role{margin:.125rem 0 0;font-weight:600;color:var(--k-brand)}
.card .bio{margin:.5rem 0 0;color:var(--k-muted)}
.links{display:flex;flex-wrap:wrap;gap:0 .5rem;list-style:none;margin:.25rem 0 0 -.75rem;padding:0}
.panel{display:grid;gap:1.5rem 4rem;margin-top:4rem;padding:2rem 1.25rem;background:var(--k-panel);border-radius:1.75rem}
@media (min-width:1024px){.panel{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:center;padding:3rem}}
.panel p{margin:.75rem 0 0;max-width:44rem}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1rem}
.btn{display:inline-flex;align-items:center;gap:.75rem;min-height:3.5rem;padding:0 1.5rem;border-radius:999px;background:var(--k-action);color:var(--k-on-action);text-decoration:none;font-size:1.0625rem;font-weight:600}
.btn:hover{background:var(--k-action-hover)}
.app{margin-top:1rem}
.meta{color:var(--k-muted);font-size:.875rem}
.inline{display:inline-flex;align-items:center;gap:.5rem;min-height:44px;font-weight:600;text-decoration:none}
.inline:hover{text-decoration:underline}
footer{margin-top:2rem;background:var(--k-deep);color:var(--k-on-deep)}
.foot{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2rem 1.5rem;padding-top:3rem}
.foot-about{grid-column:1/-1;min-width:0}
.foot-about .name{display:flex;align-items:center;gap:.625rem;margin:0;font-size:1.25rem;font-weight:700;letter-spacing:-.025em;color:var(--k-on-deep)}
.foot-about .name b{font-weight:400}
.foot-about p{margin:1rem 0 0;color:var(--k-on-deep-muted)}
.doodle{display:block;background:currentColor;-webkit-mask:var(--m) center/100% 100% no-repeat;mask:var(--m) center/100% 100% no-repeat}
.foot-village{margin-top:1.5rem;width:100%;aspect-ratio:2400/182;opacity:.75}
.foot h3{margin:0;font-size:1rem;font-weight:600}
.foot ul{list-style:none;margin:.25rem 0 0;padding:0;color:var(--k-on-deep-muted)}
.foot a{display:inline-flex;align-items:center;min-height:44px;color:var(--k-on-deep);text-decoration:none}
.foot a:hover{text-decoration:underline}
.foot section:last-child{grid-column:1/-1}
@media (min-width:1024px){.foot{grid-template-columns:minmax(0,37.5rem) repeat(3,minmax(0,1fr));gap:0;padding-top:4rem}.foot-about{grid-column:auto;padding-right:2.5rem}.foot section:last-child{grid-column:auto}}
.foot-grass{margin-top:2rem;width:100%;aspect-ratio:2400/187;color:var(--k-ground)}
.rights{margin:-1px 0 0;padding:1.5rem 1.25rem 2rem;background:var(--k-ground);color:var(--k-ink);text-align:center;font-size:.875rem}
@media (max-width:639px){.foot-grass{aspect-ratio:auto;height:3.75rem;-webkit-mask-size:cover;mask-size:cover}}
`;

const GUIDE_CSS = `
.guide{display:grid;gap:0 4rem;align-items:start}
@media (min-width:1024px){.guide{grid-template-columns:15rem minmax(0,1fr)}.toc{position:sticky;top:calc(var(--nav-h) + 24px);grid-row:1/span 2;padding-top:2.5rem}}
.guide header{grid-column:-2/-1;border-bottom:1px solid var(--k-line);padding-bottom:1.5rem}
.toc h2{margin:1.5rem 0 .5rem;font-size:1rem;line-height:1.5}
.toc ol{list-style:none;margin:0;padding:0;border-left:1px solid var(--k-line)}
.toc a{display:flex;align-items:center;min-height:44px;padding:4px 1rem;color:var(--k-muted);text-decoration:none;font-size:.875rem;font-weight:500}
.toc a:hover{color:var(--k-ink);text-decoration:underline}
.content{grid-column:-2/-1}
.content section{padding-top:3rem;scroll-margin-top:calc(var(--nav-h) + 24px)}
.content p,.content li,.content dd{max-width:66ch;font-size:1.125rem}
.content p{margin:1rem 0 0}
.content .meta{font-size:.875rem}
.content .actions{margin-top:1rem}
.content ol,.content ul{margin:1rem 0 0;padding-left:1.5rem}
.content li{margin:.625rem 0 0;padding-left:.25rem}
.content li::marker{color:var(--k-brand);font-weight:600}
.faq{margin:.25rem 0 0}
.faq dt{margin:1.5rem 0 0;font-weight:600;font-size:1.125rem}
.faq dd{margin:.25rem 0 0}
@media print{
  .top,.toc,footer,.skip,.actions,.no-print{display:none!important}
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
    nav: { docs: "Whitepaper", guide: "User guide", team: "Team" },
    app: "Get the Android app", appMeta: `About ${site.apk_size_mb} MB · Android ${site.android_min} or newer`, older: "For older phones (32-bit)",
    open: "Open KrishiNexus OS", theme: "Dark theme", login: "Log in",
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
    nav: { docs: "শ্বেতপত্র", guide: "ব্যবহার নির্দেশিকা", team: "দল" },
    app: "অ্যান্ড্রয়েড অ্যাপ নিন", appMeta: `প্রায় ${bnDigits(site.apk_size_mb)} এমবি · অ্যান্ড্রয়েড ${bnDigits(site.android_min)} বা নতুন`, older: "পুরোনো ফোনের জন্য (৩২-বিট)",
    open: "কৃষিনেক্সাস ওএস খুলুন", theme: "গাঢ় থিম", login: "লগইন",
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

const brand = (lang) => (lang === "bn" ? "কৃষিনেক্সাস <b>ওএস</b>" : "KrishiNexus <b>OS</b>");

/** The static twin of src/story/SiteFooter.tsx; both read their words from src/data/footer.json. */
function footer(lang) {
  const c = COPY[lang];
  const f = footerCopy[lang];
  const group = (title, items) => `<section aria-label="${esc(title)}"><h3>${esc(title)}</h3><ul>${items.join("")}</ul></section>`;
  const a = (href, text) => `<li><a href="${esc(href)}">${esc(text)}</a></li>`;
  return `<footer>
<div class="wrap foot">
<div class="foot-about">
<p class="name">${WORDMARK_ON_DEEP}<span>${brand(lang)}</span></p>
<p>${esc(f.lede)}</p>
<span class="doodle foot-village" style="--m:url(/doodles/village.webp)" aria-hidden="true"></span>
</div>
${group(f.use, [a("/os", f.os), a("/login", f.login), a(site.apk, c.app)])}
${group(f.read, [a("/docs", c.nav.docs), a(pathFor("/guide/", lang), c.nav.guide), a("/docs#agents", f.agents), a(pathFor("/team/", lang), c.nav.team)])}
${group(f.showcase, [`<li>${esc(f.event)}</li>`])}
</div>
<span class="doodle foot-grass" style="--m:url(/doodles/grass.webp)" aria-hidden="true"></span>
<p class="rights">${esc(f.rights)}</p>
</footer>`;
}

function page({ lang, base, current, title, description, jsonLd = "", css = "", main }) {
  const c = COPY[lang];
  const url = `${ORIGIN}${pathFor(base, lang)}`;
  const image = `${ORIGIN}/icons/Icon-512.png`;
  const nav = [[pathFor("/guide/", lang), c.nav.guide], ["/docs", c.nav.docs], [pathFor("/team/", lang), c.nav.team]];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<script src="/theme.js"></script>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${ORIGIN}${base}">
<link rel="alternate" hreflang="bn" href="${ORIGIN}${base}bn/">
<link rel="alternate" hreflang="x-default" href="${ORIGIN}${base}">
<meta name="theme-color" content="#f0f2dd">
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
<header class="top"><div class="wrap bar">
<a class="brand" href="/" aria-label="KrishiNexus OS, overview">${WORDMARK}<span>${brand(lang)}</span></a>
<nav aria-label="Main">${nav.map(([href, label]) => `<a class="item" href="${href}"${href === pathFor(current, lang) ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>
<a class="item" href="${pathFor(base, c.otherLang)}" hreflang="${c.otherLang}" lang="${c.otherLang}">${c.other}</a>
<button class="item" type="button" data-theme-button hidden aria-label="${esc(c.theme)}">${icon(Moon, 20)}<span>${esc(c.theme)}</span></button>
<a class="pill" href="/login">${esc(c.login)}</a>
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
  return `<div class="actions app"><a class="pill" href="${site.apk}">${icon(Download)} ${esc(c.app)}</a><span class="meta">${esc(c.appMeta)} · <a class="inline" href="${site.apk_armv7}">${esc(c.older)}</a></span></div>`;
};

function teamPage(lang) {
  const c = COPY[lang];
  const other = lang === "bn" ? "en" : "bn";
  const cards = team.members.map((m) => {
    const name = m.name[lang];
    const links = m.links.map((link) => {
      const kind = LINKS[link.type] ?? LINKS.website;
      return `<li><a class="item" href="${esc(link.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(c.on(name, kind.label))}">${icon(kind.icon)} ${kind.label}</a></li>`;
    }).join("");
    return `<article class="card">
<img src="${m.photo_small}" srcset="${m.photo_small} 320w, ${m.photo} 640w" sizes="(min-width: 768px) 28vw, (min-width: 420px) 46vw, 92vw" width="640" height="800" loading="lazy" decoding="async" alt="${esc(c.portrait(name))}">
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
<div><h2 id="about-heading">${esc(c.aboutTitle)}</h2>
<p>${esc(c.about)}</p></div>
<div><div class="actions"><a class="btn" href="/">${esc(c.open)} ${icon(ArrowRight, 20)}</a></div>
${appButtons(lang)}</div>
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
assert.ok(K_LIGHT.includes("--k-page: #f0f2dd") && K_DARK.includes("--k-page: #0e211a") && K_DARK.trimEnd().endsWith("}"), "the light or dark k-* palette was not found in src/index.css");
assert.ok(tokens.length > 0, "no --color-* tokens found in src/index.css @theme");
const known = new Set(tokens.map(([, name]) => name));
for (const [, name] of (CSS + GUIDE_CSS).matchAll(/var\((--color-[\w-]+)\)/g)) assert.ok(known.has(name), `inline CSS uses ${name}, which is not defined in src/index.css @theme`);
// The dev server prerenders before any build exists; there the font check has nothing to read, so it applies to builds only.
if (builtCss) assert.ok(fontFaces.includes("Anek Bangla"), "no Anek Bangla @font-face found in dist/assets");
assert.deepEqual(JSON.parse(readFileSync(join(dist, "team/team.json"), "utf8")), team);
console.log(`prerender: ${Object.keys(written).length} files and team/team.json written to dist/`);
