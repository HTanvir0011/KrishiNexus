import type { Crop } from "../api/client";
import type { Lang } from "../state/store";

/** The server's names in the page's language. A name with no entry is shown as the server sent it. */
const CROP: Record<Crop, string> = {
  "Cardinal Potato": "কার্ডিনাল আলু", "Diamant Potato": "ডায়মন্ড আলু", "Green Chili": "কাঁচা মরিচ", Brinjal: "বেগুন", "Boro Rice": "বোরো ধান",
};
const PLACE: Record<string, string> = {
  Rangpur: "রংপুর", Mithapukur: "মিঠাপুকুর", Bogura: "বগুড়া", Shibganj: "শিবগঞ্জ", Sariakandi: "সারিয়াকান্দি", Munshiganj: "মুন্সিগঞ্জ",
  Tongibari: "টঙ্গীবাড়ী", Jessore: "যশোর", Jhikargacha: "ঝিকরগাছা", Thakurgaon: "ঠাকুরগাঁও", Ranisankail: "রাণীশংকৈল",
  Sunamganj: "সুনামগঞ্জ", Kishoreganj: "কিশোরগঞ্জ", Netrokona: "নেত্রকোনা",
};
/** Where the shared truck unloads (`SellingHub` names in backend/mcp_servers/dam_market_mcp.py). */
const HUB: Record<string, { en: string; bn: string }> = {
  "Sylhet Urban Retail Chain DC": { en: "the Sylhet Urban Retail Chain distribution centre", bn: "সিলেট আরবান রিটেইল চেইনের বিতরণ কেন্দ্রে" },
  "Tejgaon Urban Retail Chain DC": { en: "the Tejgaon Urban Retail Chain distribution centre", bn: "তেজগাঁও আরবান রিটেইল চেইনের বিতরণ কেন্দ্রে" },
  "Mirpur Supermarket Consolidation DC": { en: "the Mirpur supermarket distribution centre", bn: "মিরপুরের সুপারশপ বিতরণ কেন্দ্রে" },
};

/** "Cardinal Potato" as the page writes it: "Cardinal potato" or "কার্ডিনাল আলু". */
export const cropName = (crop: Crop, lang: Lang): string =>
  lang === "bn" ? CROP[crop] : crop.replace(/ (\w)/, (_, letter: string) => ` ${letter.toLowerCase()}`);
export const placeName = (place: string, lang: Lang): string => (lang === "bn" ? PLACE[place] ?? place : place);
export const hubName = (hub: string, lang: Lang): string => HUB[hub]?.[lang] ?? (lang === "bn" ? `${hub}-এ` : hub);
