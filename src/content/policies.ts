import { policies as vi } from "./policies.vi";
import { policies as en } from "./policies.en";
import type { PolicyDoc } from "./policy-types";

export type Lang = "vi" | "en";
export const SLUGS = ["privacy", "terms", "account-deletion", "support", "partner-terms"] as const;
export type PolicySlug = (typeof SLUGS)[number];
export const docs: Record<Lang, PolicyDoc> = { vi, en };
export const parseLang = (v: unknown): Lang => (v === "en" ? "en" : "vi");
export const ui = {
  vi: { toc: "Mục lục", lang: "Ngôn ngữ", home: "Vừa Ngon Vừa Hời", soon: "Sắp có trên App Store & Google Play", policies: "Chính sách & điều khoản", support: "Liên hệ hỗ trợ" },
  en: { toc: "Contents", lang: "Language", home: "Vừa Ngon Vừa Hời", soon: "Coming soon to the App Store & Google Play", policies: "Policies & terms", support: "Contact support" },
} as const;
