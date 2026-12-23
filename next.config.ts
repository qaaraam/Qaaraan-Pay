import type { NextConfig } from "next";

// Every page is rendered fresh for each request, so who may see what is checked every time.
// Cache Components stay off on purpose: this is a private money app, not a public site.

// Content Security Policy: scripts, styles, images and connections only from this site.
// Next.js puts small inline scripts in each page, so 'unsafe-inline' stays for scripts for now
// (a nonce-based policy would make every page slower to build). Development also needs 'unsafe-eval'.
// 'wasm-unsafe-eval' lets the photo reader (public/reader) run; it does not allow eval of text.
// Forms may only go to this site and to Stripe's own pages (Chrome checks redirects after a form too).
const dev = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Proof files: up to 4 MB after the phone shrinks photos. Vercel refuses bodies above about 4.5 MB.
  // A page seen in the last 30 seconds opens again at once. Saving anything, or signing out, clears this.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" }, staleTimes: { dynamic: 30 } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
