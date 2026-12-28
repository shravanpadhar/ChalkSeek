import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  // Next.js puts small inline scripts in static pages, which rules out a nonce.
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "frame-src https://www.youtube-nocookie.com",
  // archive.org redirects downloads to one of its storage hosts.
  "media-src https://archive.org https://*.archive.org",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const data = ["./data/index/**", "./data/demo/**"];

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
  outputFileTracingIncludes: {
    "/api/*": data,
    "/": [...data, "./data/results/**"],
    "/ask": data,
    "/lectures": data,
    "/lectures/*": data,
    "/results": ["./data/results/**"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // YouTube refuses to embed without a referrer, so never use no-referrer here.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};
export default config;
