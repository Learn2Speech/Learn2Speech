import type { MetadataRoute } from "next";
import { TIPS } from "@/lib/tips/tips";

// the pages anyone can open without an account; add new public pages here so search engines find them
const PAGES = ["", "/about", "/demo", "/how-to-stop-saying-um", "/tips", ...TIPS.map((tip) => `/tips/${tip.slug}`), "/warm-up", "/timer", "/no-um", "/contact", "/support", "/accessibility", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: `https://www.learn2speech.com${page}` }));
}
