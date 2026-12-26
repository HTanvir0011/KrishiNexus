// Build-time static generation, run after `vite build`: writes /team/ and /guide/ (each also in Bangla, under bn/),
// /team/team.json (the mobile app reads it), sitemap.xml and robots.txt into dist/.
// Why this and not a framework: moving the SPA to Next.js or Astro the day before judging would put every working route
// at risk, while two content pages only need complete HTML at build time. They are rendered from the same JSON the SPA
// reads (src/data/*.json), need no JavaScript, and serve.py and nginx already serve dist/team/index.html at /team/.

import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { ArrowRight, ArrowUpRight, Check, Download, Menu, Moon, Sun, X } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const team = read("src/data/team.json");
const teamWords = read("src/data/team-page.json");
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

// The app's type styles (.t-display to .t-role), copied whole for the same reason.
const typeAt = indexCss.indexOf(".t-display {");
const TYPE = indexCss.slice(typeAt, indexCss.indexOf("\n}\n\nh1,", typeAt) + 2);

// The page's own short names, defined from those tokens.
const CSS = `
:root{${TOKENS};--script-scale:1;--nav-h:4.5rem}
${K_LIGHT}
${K_DARK}
${TYPE}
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
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.top{position:sticky;top:0;z-index:10;background:var(--k-page)}
.bar{display:flex;align-items:center;gap:.25rem;height:var(--nav-h)}
.brand{display:inline-flex;align-items:center;gap:.625rem;min-height:2.75rem;margin-right:auto;color:var(--k-ink);text-decoration:none;font-size:1.25rem;line-height:1.75rem;font-weight:700;letter-spacing:-.025em;white-space:nowrap}
[lang=bn] .brand{font-size:1.328125rem}
.brand b{color:var(--k-brand);font-weight:400}
.bar nav{display:flex;align-items:center;gap:.25rem}
.item{position:relative;display:inline-flex;align-items:center;gap:.5rem;min-height:2.75rem;padding:0 .75rem;border:0;background:none;border-radius:999px;color:var(--k-ink);font-weight:600;text-decoration:none;white-space:nowrap;cursor:pointer}
.item:hover{text-decoration:underline}
.bar nav .item[aria-current=page]::after{content:"";position:absolute;inset:auto .75rem 0;height:3px;border-radius:2px;background:var(--k-brand)}
.pill{display:inline-flex;align-items:center;justify-content:center;gap:.75rem;min-height:3rem;padding:0 1.5rem;border:1px solid var(--k-control);border-radius:999px;color:var(--k-ink);font-weight:600;text-decoration:none;white-space:nowrap}
.pill:hover{background:var(--k-soft)}
.langs{display:inline-flex;gap:.25rem;padding:.25rem;border-radius:999px;background:var(--k-track)}
.langs a{display:inline-flex;align-items:center;min-height:2.75rem;padding:0 1rem;border-radius:999px;color:var(--k-ink);font-weight:600;text-decoration:none}
.langs a:hover{text-decoration:underline}
.langs a[aria-current]{background:var(--k-deep);color:var(--k-on-deep);text-decoration:none}
summary{list-style:none}
summary::-webkit-details-marker{display:none}
[hidden]{display:none!important}
.drop{position:relative}
.drop-panel{position:absolute;top:calc(100% + .5rem);right:0;padding:.375rem;border:1px solid var(--k-line);border-radius:.875rem;background:var(--k-card);box-shadow:0 10px 15px -3px rgb(0 0 0/.1),0 4px 6px -4px rgb(0 0 0/.1)}
.themes{display:grid;gap:.25rem;min-width:11rem}
.themes button{display:flex;align-items:center;justify-content:space-between;gap:.75rem;min-height:2.75rem;padding:0 .75rem;border:0;border-radius:.625rem;background:none;color:var(--k-ink);font-family:inherit;text-align:left;cursor:pointer}
.themes button:hover{background:var(--k-soft)}
.themes button[aria-pressed=true]{background:var(--k-track);font-weight:600}
.themes button:not([aria-pressed=true]) svg{visibility:hidden}
.desk{display:none;align-items:center;gap:.25rem}
.desk .langs{margin:0 .75rem}
.desk .pill{margin-left:.5rem}
/* What takes focus stops below the sticky header. Not scroll-padding on html: that also moves the page for the header's own links. */
main,:is(main,.foot) :is(a,button,summary){scroll-margin-top:calc(var(--nav-h) + 8px)}
.phone{display:flex;align-items:center;gap:.25rem}
.phone details>summary{margin-right:-.75rem}
/* The open menu holds the language switch, so the header has room for the longer "Close"; the page behind stays put. */
.phone:has(details[open])>a{display:none}
@media (max-width:69.99rem){html:has(.phone details[open]){overflow:hidden}}
@media (max-width:24rem){.phone details[open]>summary{gap:.25rem}}
details[open]>summary .when-shut,details:not([open])>summary .when-open,:root:not([data-theme=dark]) .when-dark,:root[data-theme=dark] .when-light{display:none}
.sheet{position:absolute;inset:100% 0 auto;overscroll-behavior:contain;max-height:calc(100dvh - var(--nav-h));overflow-y:auto;border-top:1px solid var(--k-line);background:var(--k-page);box-shadow:0 12px 24px rgb(0 0 0/.18)}
.sheet .wrap{display:grid;gap:1.5rem;padding:.5rem 0 2rem}
.sheet nav{display:grid;gap:0}
.sheet nav a{display:flex;align-items:center;min-height:3.5rem;border-bottom:1px solid var(--k-line);color:var(--k-ink);font-weight:600;text-decoration:none}
.sheet nav a[aria-current=page]{color:var(--k-brand);text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:3px}
.sheet p{margin:0 0 .5rem;font-weight:600}
@media (min-width:70rem){:root{--nav-h:4.75rem}.desk{display:flex}.phone{display:none}}
/* High-contrast mode drops backgrounds, which mark the current page and language here. */
@media (forced-colors:active){.bar nav .item[aria-current=page]::after{background:LinkText;forced-color-adjust:none}.langs a[aria-current]{border:2px solid}.lime{border:1px solid}}
@media (width<22.5rem){.brand b{display:none}.bar .item{gap:.25rem;padding:0 .375rem}.phone details>summary{margin-right:-.375rem}}
main{padding-bottom:4rem}
h1{margin:1.5rem 0 0;font-size:2.25rem;line-height:2.75rem;font-weight:700}
@media (min-width:1024px){h1{margin-top:2.5rem;font-size:3.25rem;line-height:3.75rem}}
h2{margin:0;font-size:1.75rem;line-height:2.25rem;font-weight:700}
[lang=bn] h1,[lang=bn] h2{line-height:1.4}
.lede{margin:.75rem 0 0;max-width:44rem;color:var(--k-muted);font-size:1.1875rem;line-height:1.6}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1rem}
.app{margin-top:1rem}
.meta{color:var(--k-muted);font-size:.875rem}
.inline{display:inline-flex;align-items:center;gap:.5rem;min-height:44px;font-weight:600;text-decoration:none}
.inline:hover{text-decoration:underline}
footer{margin-top:2rem;background:var(--k-deep);color:var(--k-on-deep)}
.foot{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2rem 1.5rem;padding-top:3rem}
.foot-about{grid-column:1/-1;min-width:0}
.foot-about .name{display:flex;align-items:center;gap:.625rem;margin:0;font-size:1.25rem;font-weight:700;letter-spacing:-.025em;color:var(--k-on-deep)}
[lang=bn] .foot-about .name{font-size:1.328125rem}
.foot-about .name b{font-weight:400}
.foot-about p{margin:1rem 0 0;color:var(--k-on-deep-muted)}
.doodle{display:block;background:currentColor;-webkit-mask:var(--m) center/100% 100% no-repeat;mask:var(--m) center/100% 100% no-repeat}
.foot-village{margin-top:1.5rem;width:100%;aspect-ratio:2400/182;opacity:.75}
.foot h3{margin:0;font-size:1rem;font-weight:600}
.foot ul{list-style:none;margin:.25rem 0 0;padding:0;color:var(--k-on-deep-muted)}
.foot a{display:inline-flex;align-items:center;min-width:44px;min-height:44px;color:var(--k-on-deep);text-decoration:none}
.foot a:hover{text-decoration:underline}
.foot section:last-child{grid-column:1/-1}
@media (min-width:1024px){.foot{grid-template-columns:minmax(0,37.5rem) repeat(3,minmax(0,1fr));gap:0;padding-top:4rem}.foot-about{grid-column:auto;padding-right:2.5rem}.foot section:last-child{grid-column:auto}}
.foot-grass{margin-top:2rem;width:100%;aspect-ratio:2400/187;color:var(--k-ground)}
.rights{margin:-1px 0 0;padding:1.5rem 1.25rem 2rem;background:var(--k-ground);color:var(--k-ink);text-align:center;font-size:.875rem}
@media (max-width:639px){.foot-grass{aspect-ratio:auto;height:3.75rem;-webkit-mask-size:cover;mask-size:cover}}
`;

/* The team page (Figma page "Team"). A person is a portrait with name, role and drawing beside it and the sentence below;
   from 80rem the sentence moves beside the portrait too. --h is a drawing's height, so its crop scales with it. */
const TEAM_CSS = `
main{padding:0}
footer{margin-top:0}
main p{margin:0}
main h1,main h2{margin:0}
.panel h2{text-wrap:balance}
.on-deep{background:var(--k-deep);color:var(--k-on-deep)}
.on-deep :focus-visible{outline-color:var(--k-action-hover)}
.band{overflow:hidden;padding-top:2.5rem}
.band p{max-width:37.5rem;margin-top:.75rem;color:var(--k-on-deep-muted);text-wrap:pretty}
.village{width:56.25rem;margin:2rem 0 0 calc(100% - 38.75rem);aspect-ratio:2400/182;opacity:.9}
.people{display:grid;align-items:start;gap:2.5rem;padding:3rem 0 3.5rem}
.person{--h:2.75rem;display:grid;grid-template:"photo who" auto "photo art" 1fr "about about" auto/7.5rem minmax(0,1fr);gap:.75rem 1rem}
.person img{grid-area:photo;display:block;width:100%;height:auto;aspect-ratio:4/5;border-radius:.875rem;background:var(--k-track);filter:var(--k-photo)}
.who{grid-area:who}
.who p{margin-top:.25rem;color:var(--k-brand);font-weight:600}
.about{grid-area:about}
/* A frame that crops its drawing. Cropping with the mask's own size and position breaks thin lines into dashes in Chrome. */
.art{grid-area:art;align-self:end;margin-top:-.5rem;overflow:hidden;width:calc(var(--h)*2.5);max-width:100%;height:var(--h);opacity:.75}
.art::before{content:"";display:block;height:100%;background:currentColor;-webkit-mask:var(--m) 0 0/contain no-repeat;mask:var(--m) 0 0/contain no-repeat}
.art-harvest::before{width:calc(var(--h)*6.875);height:calc(var(--h)*1.16);margin:calc(var(--h)*-.158) 0 0 calc(var(--h)*-2.47)}
.art-market::before{width:calc(var(--h)*4.25);margin-left:calc(var(--h)*-1.25)}
.art-store{opacity:.55}
.out{display:inline-flex;align-items:center;gap:.75rem;min-height:3rem;margin-top:.75rem;text-decoration:none}
.out:hover{text-decoration:underline}
.panel{position:relative;margin-bottom:4rem;padding:2rem 1.5rem;border-radius:1.25rem;overflow:hidden}
.panel .t-body{max-width:35rem;margin-top:1rem;color:var(--k-on-deep-muted);text-wrap:pretty}
.panel .actions{margin-top:1.5rem}
.panel .doodle{width:100%;max-width:36rem;margin:2rem 0 0 auto;aspect-ratio:1200/201;opacity:.9}
.lime{display:inline-flex;align-items:center;justify-content:space-between;gap:.75rem;min-height:3.5rem;padding:.5rem .5rem .5rem 1.5rem;border-radius:999px;background:var(--k-action);color:var(--k-on-action);text-decoration:none;transition:background-color .15s}
.lime:hover{background:var(--k-action-hover)}
.lime:active{background:var(--k-action-pressed)}
.lime span{display:grid;place-items:center;flex-shrink:0;width:2.5rem;height:2.5rem;border-radius:999px;background:var(--k-on-action);color:var(--k-action)}
.ghost{display:inline-flex;align-items:center;gap:.75rem;min-height:3.125rem;padding:.5rem 1.5rem;border:1px solid var(--k-line-deep);border-radius:999px;color:inherit;text-decoration:none}
.ghost:hover{background:rgb(255 255 255/.1)}
@media (max-width:22.75rem){.panel{padding:2rem 1.25rem}}
@media (min-width:30rem){.village{width:145.83vw;margin-left:-2.7vw}}
@media (min-width:40rem){.panel{padding:3rem}}
@media (min-width:48rem){.people{grid-template-columns:repeat(2,minmax(0,1fr));gap:3rem 2.5rem}}
@media (min-width:64rem){.band{padding-top:4rem}.band p{margin-top:1rem}.village{margin-top:0}.people{gap:4rem;padding:4.5rem 0 6rem}.person{--h:4rem;grid-template-columns:10rem minmax(0,1fr)}.panel{margin-bottom:6rem}}
@media (min-width:80rem){
.person{grid-template:"photo who" auto "photo about" auto "photo art" 1fr/15rem minmax(0,1fr);column-gap:1.5rem}
.who p{font-size:1rem;line-height:1.625rem}
[lang=bn] .who p{font-size:1.0625rem;line-height:1.875rem}
.panel{padding:4rem}
.panel .doodle{position:absolute;right:0;bottom:.5rem;width:48.2%;max-width:none;margin:0}
}
`;

const GUIDE_CSS = `
.guide{display:grid;gap:0 4rem;align-items:start}
@media (min-width:1024px){.guide{grid-template-columns:15rem minmax(0,1fr)}.toc{position:sticky;top:calc(var(--nav-h) + 24px);grid-row:1/span 2;padding-top:2.5rem}}
.guide header{grid-column:-2/-1;border-bottom:1px solid var(--k-line);padding-bottom:1.5rem}
.toc h2{margin:1.5rem 0 .5rem;font-size:1rem;line-height:1.625}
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
    skip: "Skip to content",
    nav: { docs: "Whitepaper", guide: "User guide", team: "Team" },
    app: "Get the Android app", appMeta: `About ${site.apk_size_mb} MB · Android ${site.android_min} or newer`, older: "For older phones (32-bit)",
    login: "Log in", home: "KrishiNexus OS, overview", main: "Main", menu: "Menu", close: "Close", language: "Language",
    theme: "Theme", themes: { light: "Light", dark: "Dark", device: "Same as device" },
    teamTitle: "Team Heat Wave · the people behind KrishiNexus OS",
    teamDescription: "Team Heat Wave builds KrishiNexus OS, an AI system that helps Bangladeshi farmers sell at a fair price, find cold storage and harvest before floods.",
    portrait: (name) => `Portrait of ${name}`, on: (name, network) => `${name} on ${network}`, newTab: "opens in a new tab",
    guideDescription: "How to use KrishiNexus, step by step, for farmers, buyers, truck drivers, co-ops, cold stores and banks: accounts and data, live tracking, and the Android app.",
  },
  bn: {
    skip: "মূল অংশে যান",
    nav: { docs: "শ্বেতপত্র", guide: "ব্যবহার নির্দেশিকা", team: "দল" },
    app: "অ্যান্ড্রয়েড অ্যাপ নিন", appMeta: `প্রায় ${bnDigits(site.apk_size_mb)} এমবি · অ্যান্ড্রয়েড ${bnDigits(site.android_min)} বা নতুন`, older: "পুরোনো ফোনের জন্য (৩২-বিট)",
    login: "লগইন", home: "কৃষিনেক্সাস ওএস, প্রথম পাতা", main: "প্রধান", menu: "মেনু", close: "বন্ধ করুন", language: "ভাষা",
    theme: "থিম", themes: { light: "হালকা", dark: "গাঢ়", device: "ডিভাইস অনুযায়ী" },
    teamTitle: "টিম হিট ওয়েভ · কৃষিনেক্সাস ওএসের পেছনের মানুষেরা",
    teamDescription: "টিম হিট ওয়েভ কৃষিনেক্সাস ওএস তৈরি করছে: একটি এআই ব্যবস্থা, যা বাংলাদেশের কৃষককে ন্যায্য দামে বেচতে, হিমাগারে জায়গা পেতে আর বন্যার আগে ফসল তুলতে সাহায্য করে।",
    portrait: (name) => `${name}-এর প্রতিকৃতি`, on: (name, network) => `${network}-এ ${name}`, newTab: "নতুন ট্যাবে খোলে",
    guideDescription: "কৃষিনেক্সাস ধাপে ধাপে ব্যবহারের নিয়ম: কৃষক, ক্রেতা, ট্রাকচালক, সমবায়, হিমাগার ও ব্যাংকের জন্য; অ্যাকাউন্ট ও তথ্য, লাইভ ট্র্যাকিং আর অ্যান্ড্রয়েড অ্যাপ।",
  },
};

const NETWORKS = { github: "GitHub", linkedin: "LinkedIn", facebook: "Facebook", website: "Website", email: "Email" };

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

const LANGS = [["bn", "বাংলা"], ["en", "English"]];

/** The static twin of src/components/Navbar.tsx. The menus are <details>, so they open without JavaScript; public/theme.js
 *  shows the theme choices, closes a menu on Escape or a press outside, and remembers the language. */
function header(lang, base) {
  const c = COPY[lang];
  const [other, otherName] = LANGS.find(([code]) => code !== lang);
  const nav = [[pathFor("/guide/", lang), c.nav.guide], ["/docs", c.nav.docs], [pathFor("/team/", lang), c.nav.team]];
  const links = (cls) => `<nav aria-label="${esc(c.main)}">${nav.map(([href, label]) => `<a${cls} href="${href}"${href === pathFor(base, lang) ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>`;
  const langs = `<div class="langs t-small" role="group" aria-label="${esc(c.language)}">${LANGS.map(([code, name]) => `<a href="${pathFor(base, code)}" hreflang="${code}" lang="${code}"${code === lang ? ' aria-current="true"' : ""}>${name}</a>`).join("")}</div>`;
  const themes = `<div class="themes" role="group" aria-label="${esc(c.theme)}">${Object.entries(c.themes).map(([value, label]) => `<button class="t-small" type="button" data-theme-choice value="${value}">${esc(label)} ${icon(Check)}</button>`).join("")}</div>`;
  const swap = (cls, Icon) => icon(Icon, 20).replace('class="', `class="${cls} `);
  return `<header class="top"><div class="wrap bar">
<a class="brand" href="/" aria-label="${esc(c.home)}">${WORDMARK}<span>${brand(lang)}</span></a>
<div class="desk">${links(' class="item t-small"')}${langs}
<details class="drop" data-themes hidden><summary class="item t-small">${swap("when-light", Sun)}${swap("when-dark", Moon)}${esc(c.theme)}</summary><div class="drop-panel">${themes}</div></details>
<a class="pill t-small" href="/login">${esc(c.login)}</a></div>
<div class="phone"><a class="item t-small" href="${pathFor(base, other)}" hreflang="${other}" lang="${other}">${otherName}</a>
<details><summary class="item t-small"><span class="when-shut">${esc(c.menu)}</span><span class="when-open">${esc(c.close)}</span>${swap("when-shut", Menu)}${swap("when-open", X)}</summary>
<div class="sheet"><div class="wrap">${links("")}
<a class="pill" href="/login">${esc(c.login)}</a>
<div><p class="t-small">${esc(c.language)}</p>${langs}</div>
<div data-themes hidden><p class="t-small">${esc(c.theme)}</p>${themes}</div></div></div></details></div>
</div></header>`;
}

function page({ lang, base, title, description, jsonLd = "", css = "", mainClass = "", main }) {
  const c = COPY[lang];
  const url = `${ORIGIN}${pathFor(base, lang)}`;
  const image = `${ORIGIN}/icons/Icon-512.png`;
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
${header(lang, base)}
<main id="main"${mainClass && ` class="${mainClass}"`}>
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
  const people = team.members.map((m, i) => {
    const words = teamWords.members[m.slug];
    const links = m.links.map((link) => `<a class="out t-button" href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${esc(words.links?.[link.type]?.[lang] ?? c.on(m.name[lang], NETWORKS[link.type] ?? link.type))}${icon(ArrowUpRight, 20)}<span class="sr"> (${esc(c.newTab)})</span></a>`).join("");
    return `<article class="person">
<img src="${m.photo_small}" srcset="${m.photo_small} 320w, ${m.photo} 640w" sizes="(min-width: 80rem) 17vw, (min-width: 64rem) 10rem, 7.5rem" width="640" height="800"${i > 1 ? ' loading="lazy"' : ""} decoding="async" alt="${esc(c.portrait(m.name[lang]))}">
<div class="who"><h2 class="t-h3">${esc(m.name[lang])}</h2><p class="t-small">${esc(words.role[lang])}</p></div>
<div class="about"><p class="t-body">${esc(words.about[lang])}</p>${links}</div>
<span class="art art-${words.drawing}" style="--m:url(/doodles/${words.drawing}.webp)" aria-hidden="true"></span>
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
      jobTitle: teamWords.members[m.slug].role[lang],
      image: `${ORIGIN}${m.photo}`,
      sameAs: m.links.map((link) => link.url),
    })),
  }).replace(/</g, "\\u003c");
  const main = `<section class="band on-deep" aria-labelledby="team-heading">
<div class="wrap"><h1 id="team-heading" class="t-display">${esc(lang === "bn" ? "টিম হিট ওয়েভ" : team.team)}</h1>
<p class="t-lead">${esc(teamWords.lede[lang])}</p>
<span class="doodle village" style="--m:url(/doodles/village.webp)" aria-hidden="true"></span></div>
</section>
<div class="wrap">
<div class="people">
${people}
</div>
<section class="panel on-deep" aria-labelledby="about-heading">
<h2 id="about-heading" class="t-h2">${esc(teamWords.aboutTitle[lang])}</h2>
<p class="t-body">${esc(teamWords.about[lang])}</p>
<div class="actions"><a class="lime t-button" href="/#run-title">${esc(teamWords.run[lang])}<span aria-hidden="true">${icon(ArrowRight, 20)}</span></a>
<a class="ghost t-button" href="/docs">${esc(teamWords.docs[lang])}${icon(ArrowRight, 20)}</a></div>
<span class="doodle" style="--m:url(/doodles/harvest.webp)" aria-hidden="true"></span>
</section>
</div>`;
  return page({ lang, base: "/team/", title: c.teamTitle, description: c.teamDescription, jsonLd, css: TEAM_CSS, main });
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
  return page({ lang, base: "/guide/", title: `${g.title} · KrishiNexus OS`, description: c.guideDescription, css: GUIDE_CSS, mainClass: "wrap", main });
}

const written = {};
function write(rel, text) {
  mkdirSync(dirname(join(dist, rel)), { recursive: true });
  writeFileSync(join(dist, rel), text);
  written[rel] = text;
}

assert.deepEqual(Object.keys(teamWords.members), team.members.map((m) => m.slug), "team-page.json and team.json list different people");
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
  assert.equal((html.match(/<article class="person">/g) ?? []).length, team.members.length);
}
assert.ok(K_LIGHT.includes("--k-page: #f0f2dd") && K_DARK.includes("--k-page: #0e211a") && K_DARK.trimEnd().endsWith("}"), "the light or dark k-* palette was not found in src/index.css");
assert.ok(TYPE.includes(".t-role") && TYPE.split("{").length === TYPE.split("}").length, "the type styles were not copied whole from src/index.css");
for (const { drawing } of Object.values(teamWords.members)) assert.ok(existsSync(join(root, "public/doodles", `${drawing}.webp`)), `no drawing called ${drawing}`);
assert.ok(tokens.length > 0, "no --color-* tokens found in src/index.css @theme");
const css = CSS + TEAM_CSS + GUIDE_CSS;
const defined = new Set(["--m", ...[...css.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name)]); // --m is set inline, one drawing each
for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(defined.has(name), `inline CSS uses ${name}, which is not defined in src/index.css`);
for (const [, name] of Object.values(written).join("").matchAll(/[" ](t-[\w-]+)(?=[" ][^<]*>)/g)) assert.ok(TYPE.includes(`.${name} {`), `a page uses the type style ${name}, which is not defined in src/index.css`);
// The dev server prerenders before any build exists; there the font check has nothing to read, so it applies to builds only.
if (builtCss) assert.ok(fontFaces.includes("Anek Bangla"), "no Anek Bangla @font-face found in dist/assets");
assert.deepEqual(JSON.parse(readFileSync(join(dist, "team/team.json"), "utf8")), team);
console.log(`prerender: ${Object.keys(written).length} files and team/team.json written to dist/`);
