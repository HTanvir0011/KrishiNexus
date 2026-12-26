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
  Tahirpur: "তাহিরপুর", Pirgachha: "পীরগাছা", Dhaka: "ঢাকা", Sylhet: "সিলেট", Kurigram: "কুড়িগ্রাম", "Dhaka Karwan Bazar": "কারওয়ান বাজার, ঢাকা", "Dhaka Mirpur": "মিরপুর, ঢাকা",
  "Mokamtala Union": "মোকামতলা ইউনিয়ন", "Ranipukur Union": "রানীপুকুর ইউনিয়ন", "Dighirpar Union": "দিঘিরপাড় ইউনিয়ন",
  "Gadkhali Union": "গদখালী ইউনিয়ন", "Kutubpur Union": "কুতুবপুর ইউনিয়ন",
};
/** Districts a crop can be sold from: those the server knows a road and a cost for (backend/mcp_servers/bd_geo.py). */
export const DISTRICTS = ["Bogura", "Jessore", "Kishoreganj", "Kurigram", "Munshiganj", "Netrokona", "Rangpur", "Sunamganj", "Sylhet", "Thakurgaon"];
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
/** "Dhaka Karwan Bazar" as people write it: the market, then the city. */
export const townName = (place: string, lang: Lang): string =>
  lang === "en" ? place.replace(/^Dhaka (.+)$/, "$1, Dhaka") : placeName(place, lang);
/** "Mokamtala Union" without the word Union, for a short line. */
export const unionName = (union: string, lang: Lang): string => placeName(union, lang).replace(/ (Union|ইউনিয়ন)$/, "");
export const plainCrop = (crop: string, lang: Lang): string => (crop in CROP ? cropName(crop as Crop, lang) : crop);

/** The demo's own people, buyers and stores, as a Bangla page writes them. Anyone who signed up keeps the name they typed. */
const NAME: Record<string, string> = {
  "Rahim Mia": "রহিম মিয়া", "Abdul Karim": "আব্দুল করিম", "Jamila Begum": "জমিলা বেগম", "Jalal Uddin": "জালাল উদ্দিন",
  "Dhaka Fresh DC": "ঢাকা ফ্রেশ", "Bogura Agro Traders": "বগুড়া অ্যাগ্রো ট্রেডার্স", "Shibganj Union Co-op": "শিবগঞ্জ ইউনিয়ন সমবায়",
  "Shajahanpur Himagar": "শাজাহানপুর হিমাগার", "UCB Agri Desk": "ইউসিবি কৃষি ডেস্ক", "Kahaloo Union Co-op": "কাহালু ইউনিয়ন সমবায়", "Congress Judge": "বিচারক", "Platform Admin": "প্ল্যাটফর্ম অ্যাডমিন",
  "Sylhet Urban Retail Chain DC": "সিলেট আরবান রিটেইল চেইন", "Tejgaon Urban Retail Chain DC": "তেজগাঁও আরবান রিটেইল চেইন",
  "Mirpur Supermarket Consolidation DC": "মিরপুর সুপারমার্কেট ডিপো", "Karwan Bazar Wholesale Arat": "কারওয়ান বাজার পাইকারি আড়ত",
  "Mirpur-1 Wholesale Arat": "মিরপুর-১ পাইকারি আড়ত", "Mahasthangarh Haat Arat": "মহাস্থানগড় হাটের আড়ত", "Rangpur City Bazar Arat": "রংপুর সিটি বাজার আড়ত",
  "Barinagar Haat Arat": "বারীনগর হাটের আড়ত", "Mirkadim Potato Arat": "মিরকাদিম আলুর আড়ত", "Kazir Bazar Arat": "কাজির বাজার আড়ত",
  "Munshiganj Potato Flakes and Starch Plant": "মুন্সীগঞ্জ আলু প্রক্রিয়াজাত কারখানা", "Bogura Potato Chips Processor": "বগুড়া আলুর চিপস কারখানা",
  "Tejgaon Chili Paste and Powder Processor": "তেজগাঁও মরিচ গুঁড়া কারখানা", "Kishoreganj Auto Rice Mill": "কিশোরগঞ্জ অটো রাইস মিল",
  "Mirkadim Riverside Himagar": "মিরকাদিম রিভারসাইড হিমাগার", "Tongibari Krishi Himagar": "টঙ্গীবাড়ী কৃষি হিমাগার", "Sirajdikhan Cold Storage": "সিরাজদিখান কোল্ড স্টোরেজ",
  "Sreenagar Agro Cold Storage": "শ্রীনগর অ্যাগ্রো কোল্ড স্টোরেজ", "Lohajang Padma Himagar": "লৌহজং পদ্মা হিমাগার", "Rangpur Uttara Himagar": "রংপুর উত্তরা হিমাগার",
  "Mithapukur Cold Storage": "মিঠাপুকুর কোল্ড স্টোরেজ", "Badarganj Agro Himagar": "বদরগঞ্জ অ্যাগ্রো হিমাগার", "Kaunia Teesta Cold Storage": "কাউনিয়া তিস্তা কোল্ড স্টোরেজ",
  "Shibganj Mahasthan Himagar": "শিবগঞ্জ মহাস্থান হিমাগার", "Sherpur Krishi Cold Storage": "শেরপুর কৃষি কোল্ড স্টোরেজ", "Kahaloo Agro Himagar": "কাহালু অ্যাগ্রো হিমাগার",
  "Gabtali Cold Storage": "গাবতলী কোল্ড স্টোরেজ", "Thakurgaon Sadar Himagar": "ঠাকুরগাঁও সদর হিমাগার", "Ranisankail Cold Storage": "রাণীশংকৈল কোল্ড স্টোরেজ",
  "Baliadangi Agro Himagar": "বালিয়াডাঙ্গী অ্যাগ্রো হিমাগার", "Haripur Krishi Himagar": "হরিপুর কৃষি হিমাগার",
};
export const whoName = (name: string, lang: Lang): string => (lang === "bn" ? NAME[name] ?? name : name);
/** A cold store without the "Ltd." of its register entry. */
export const storeName = (name: string, lang: Lang): string => whoName(name.replace(/ Ltd\.?$/, ""), lang);
export const walletName = (wallet: string, lang: Lang): string =>
  lang === "bn" ? ({ bKash: "বিকাশ", Nagad: "নগদ", Rocket: "রকেট", Upay: "উপায়" } as Record<string, string>)[wallet] ?? wallet : wallet;
