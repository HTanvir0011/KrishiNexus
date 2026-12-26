import type { Role } from "../api/client";
import type { OsView } from "./router";

const EVERY: OsView[] = ["judge", "farmer", "buyer", "driver", "coop", "store", "bank"];

/** Which role pages each demo role may open; the first is where it lands after login. Judges and admins see them all, to look. */
export const ROLE_VIEWS: Record<Role, OsView[]> = {
  farmer: ["farmer"], coop: ["coop"], storage: ["store"], buyer: ["buyer"], bank: ["bank"], driver: ["driver"], judge: EVERY, admin: EVERY,
};

export function homeOf(role: Role): string {
  if (role === "admin") return "/admin";
  const first = ROLE_VIEWS[role][0];
  return first === "judge" ? "/os" : `/os/${first}`;
}

export const ROLE_LABEL: Record<"en" | "bn", Record<Role, string>> = {
  en: { farmer: "Farmer", coop: "Co-op / cold chain", storage: "Himagar (cold storage)", buyer: "Buyer / trader", bank: "Bank", driver: "Truck driver", judge: "Judge", admin: "Admin" },
  bn: { farmer: "কৃষক", coop: "সমবায় / কোল্ড চেইন", storage: "হিমাগার", buyer: "ক্রেতা / ব্যবসায়ী", bank: "ব্যাংক", driver: "ট্রাক চালক", judge: "বিচারক", admin: "অ্যাডমিন" },
};

/** The same roles in one or two words, for the workspace. */
export const ROLE_NAME: Record<"en" | "bn", Record<Role, string>> = {
  en: { farmer: "Farmer", coop: "Co-op", storage: "Cold store", buyer: "Buyer", bank: "Bank", driver: "Truck driver", judge: "Judge", admin: "Admin" },
  bn: { farmer: "কৃষক", coop: "সমবায়", storage: "হিমাগার", buyer: "ক্রেতা", bank: "ব্যাংক", driver: "ট্রাকচালক", judge: "বিচারক", admin: "অ্যাডমিন" },
};
