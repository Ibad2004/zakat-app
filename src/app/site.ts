// The address the app is served from, for the sitemap and robots file. Set
// SITE_URL, or let Vercel's production address be used. Nothing here is secret.
export function siteUrl(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const address = process.env.SITE_URL ?? (vercel ? `https://${vercel}` : "http://localhost:3000");
  return address.replace(/\/+$/, "");
}

/** The pages that have content of their own. The steps belong to one person. */
export const PUBLIC_PATHS = ["/", "/rules"] as const;

/** Pages for one person's entries, which search engines have no use for. */
export const PRIVATE_PATHS = ["/calculate", "/result", "/settings"] as const;

/**
 * The address to put in a calendar file: SITE_URL only, with no fallback, so a
 * calendar never links to a local or preview address. Empty when it is not set.
 */
export function calendarSiteUrl(): string {
  return (process.env.SITE_URL ?? "").trim().replace(/\/+$/, "");
}
