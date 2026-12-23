import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Security headers sent with every page. They tell the browser to:
  // - never show our pages inside another site's frame (stops "clickjacking" tricks),
  // - not guess file types (stops a file being run as something it isn't),
  // - send only our domain, not full page addresses, when users follow links to other sites,
  // - block the camera, microphone and location, which the app never uses.
  // The demo has no accounts, so old account and legal links go somewhere useful
  async redirects() {
    return [
      { source: "/login", destination: "/", permanent: false },
      { source: "/signup", destination: "/", permanent: false },
      { source: "/privacy", destination: "https://www.learn2speech.com/privacy", permanent: false },
      { source: "/terms", destination: "https://www.learn2speech.com/terms", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
