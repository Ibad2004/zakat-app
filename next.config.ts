import type { NextConfig } from "next";

/**
 * The app loads nothing from another site, and sends nothing anywhere. These
 * are the only places it may load from.
 *
 * Scripts may be inline. The pages are built once, ahead of time, and a nonce
 * is made for each request, so a nonce cannot be used with them. Next.js writes
 * its own small inline scripts into every page, and they differ from page to
 * page, so a fixed list of hashes cannot cover them either. The theme script is
 * one of these inline scripts. A remote script is still refused. Styles come
 * only from the app's own files. The development server also needs eval, for
 * its error pages.
 */
export function contentSecurityPolicy(development: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(development: boolean) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(development) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}

const nextConfig: NextConfig = {
  // Stops the dev server from writing extra instruction files into the project.
  agentRules: false,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(process.env.NODE_ENV !== "production") }];
  },
};

export default nextConfig;
