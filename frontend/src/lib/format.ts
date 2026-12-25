import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function bnDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** Bangla digits typed into a number field (০-৯) become 0-9; anything else is left for the validator. */
export function latinDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/** The masked identity line of a self-registered account: "bKash 017••••5678 · NID …1234". */
export function kycLine(kyc: { wallet_provider: string; wallet_masked: string; nid_last4: string }): string {
  return `${kyc.wallet_provider} ${kyc.wallet_masked} · NID …${kyc.nid_last4}`;
}

export function tk(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return `Tk ${value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** A number in the page's language: Indian grouping, Bangla digits on Bangla pages. */
export function num(value: number, lang: "en" | "bn", decimals = 0): string {
  const text = value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return lang === "bn" ? bnDigits(text) : text;
}

/** An amount in the page's language: "Tk 4,800" or "৪,৮০০ টাকা". */
export function taka(value: number, lang: "en" | "bn", decimals = 0): string {
  return lang === "bn" ? `${num(value, lang, decimals)} টাকা` : `Tk ${num(value, lang, decimals)}`;
}

export function kg(value: number): string {
  return `${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })} kg`;
}

export function pct(value: number | null | undefined, decimals = 1): string {
  return value === null || value === undefined ? "-" : `${value.toFixed(decimals)}%`;
}

export function shortHash(hash: string, size = 10): string {
  return hash.length > size * 2 ? `${hash.slice(0, size)}…${hash.slice(-6)}` : hash;
}

export function timeOf(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString("en-GB", { hour12: false });
}
