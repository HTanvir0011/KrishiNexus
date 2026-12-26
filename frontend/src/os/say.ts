import type { Crop, MarketBid, MarketLot } from "../api/client";
import { bnDigits, num, taka } from "../lib/format";
import type { Lang } from "../state/store";

/* How the workspace writes an amount, a weight, a time and a name, in both languages. */

/** "Tk 18.50" but "Tk 18": paisa only when there are some. */
export const money = (value: number, lang: Lang): string => taka(value, lang, Number.isInteger(Math.round(value * 100) / 100) ? 0 : 2);
export const aKilo = (value: number, lang: Lang): string => (lang === "bn" ? `কেজি ${money(value, lang)}` : `${money(value, lang)} a kilo`);
export const kilos = (value: number, lang: Lang): string => `${num(value, lang)} ${lang === "bn" ? "কেজি" : "kg"}`;
export const tonnes = (value: number, lang: Lang): string => `${num(value, lang, Number.isInteger(value) ? 0 : 1)} ${lang === "bn" ? "টন" : "t"}`;
export const percent = (value: number, lang: Lang, decimals = 0): string => `${num(value, lang, decimals)}%`;
export const trip = (km: number, hours: number, lang: Lang): string => {
  const h = Math.max(1, Math.round(hours));
  return lang === "bn" ? `${num(km, lang)} কিমি, প্রায় ${num(h, lang)} ঘণ্টা` : `${num(km, lang)} km, about ${h} hour${h === 1 ? "" : "s"}`;
};
export const dateOf = (iso: string, lang: Lang): string =>
  new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
export const clockOf = (iso: string, lang: Lang): string => {
  const text = new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return lang === "bn" ? new Date(iso).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : text;
};
export const digits = (value: string | number, lang: Lang): string => (lang === "bn" ? bnDigits(value) : String(value));

/** The Bangla "of": রহিম মিয়ার, ঢাকা ফ্রেশের. A name in Latin letters takes a hyphen. */
export const ofBn = (name: string): string => (/[A-Za-z0-9.]$/.test(name) ? `${name}-এর` : /[ািীুূেো]$|[অআইঈউঊএও]$/.test(name) ? `${name}র` : `${name}ের`);

/** "potatoes" where a sentence needs the crop in the plural, and the word that points back to it. */
export const cropWord = (crop: Crop, lang: Lang): string => ({
  "Cardinal Potato": ["potatoes", "আলু"], "Diamant Potato": ["potatoes", "আলু"], "Green Chili": ["chilies", "মরিচ"], Brinjal: ["brinjals", "বেগুন"], "Boro Rice": ["rice", "ধান"],
} satisfies Record<Crop, [string, string]>)[crop][lang === "bn" ? 1 : 0];
export const them = (crop: Crop): string => (crop === "Boro Rice" ? "it" : "them");
export const gradeBn = (grade: "A" | "B" | "C"): string => ({ A: "‘এ’", B: "‘বি’", C: "‘সি’" })[grade];
export const gradeName = (grade: "A" | "B" | "C", lang: Lang): string => (lang === "bn" ? `${gradeBn(grade)} গ্রেড` : `Grade ${grade}`);

/** The offers still standing, highest first. */
export const offersOn = (lot: MarketLot): MarketBid[] => lot.bids.filter((b) => b.status === "ACTIVE").sort((a, b) => b.price_tk_per_kg - a.price_tk_per_kg);
export const soldTo = (lot: MarketLot): MarketBid | undefined => lot.bids.find((b) => b.bid_id === lot.accepted_bid_id);
export const openReport = (lot: MarketLot) => lot.disputes.find((d) => d.status === "OPEN");
