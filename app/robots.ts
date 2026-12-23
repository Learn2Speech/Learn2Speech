import type { MetadataRoute } from "next";

// tells search engines what they may read and where the list of pages is
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: "https://www.learn2speech.com/sitemap.xml" };
}
