// What the app needs to be put online: security headers, page information, the
// files for search engines and the browser, and pages for a missing address or a failure.
import { readdirSync, readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REVIEW_NOTE } from "@/components/review-note";
import nextConfig, { contentSecurityPolicy, securityHeaders } from "../../next.config";
import ErrorPage from "./error";
import { metadata } from "./layout";
import manifest from "./manifest";
import NotFound from "./not-found";
import robots from "./robots";
import sitemap from "./sitemap";
import { PRIVATE_PATHS, PUBLIC_PATHS, siteUrl } from "./site";

// The fonts are fetched when the app is built, so they are not needed here.
vi.mock("./fonts", () => ({ plex: { variable: "" }, nastaliq: { variable: "" } }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const header = (name: string, development = false) =>
  securityHeaders(development).find((h) => h.key === name)?.value;

describe("security headers", () => {
  it("are sent for every path, with the content security policy first", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers.map((h) => h.key)).toEqual([
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "X-Frame-Options",
      "Permissions-Policy",
    ]);
  });

  it("has the fixed values", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(header("X-Frame-Options")).toBe("DENY");
    expect(header("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
  });

  it("allows only the app's own files, and no frames", () => {
    const policy = contentSecurityPolicy(false);
    const directives = Object.fromEntries(
      policy.split("; ").map((part) => [part.split(" ")[0], part.split(" ").slice(1)]),
    );
    expect(directives["default-src"]).toEqual(["'self'"]);
    expect(directives["frame-ancestors"]).toEqual(["'none'"]);
    expect(directives["object-src"]).toEqual(["'none'"]);
    expect(directives["base-uri"]).toEqual(["'self'"]);
    expect(directives["connect-src"]).toEqual(["'self'"]);
    expect(directives["style-src"]).toEqual(["'self'"]);
    // Nothing from another site, in any directive.
    expect(policy).not.toMatch(/https?:|\*/);
  });

  it("lets inline scripts run, for the theme script, but not eval, in production", () => {
    const script = contentSecurityPolicy(false)
      .split("; ")
      .find((part) => part.startsWith("script-src"))!;
    expect(script).toBe("script-src 'self' 'unsafe-inline'");
    expect(contentSecurityPolicy(true)).toContain("'unsafe-eval'");
  });

  it("uses the development policy only when not in production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(JSON.stringify(await nextConfig.headers!())).toContain("unsafe-eval");
    vi.stubEnv("NODE_ENV", "production");
    expect(JSON.stringify(await nextConfig.headers!())).not.toContain("unsafe-eval");
  });

  it("does not announce what the app is built with", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});

describe("page information", () => {
  it("has a title that other pages can add to, and a description", () => {
    expect(metadata.title).toEqual({ default: "Zakat", template: "%s · Zakat" });
    expect(String(metadata.description)).toContain("Calculate your zakat, the right way");
    expect(metadata.icons).toEqual({ icon: "/icon.svg" });
  });

  it("gives every page a short title of its own, with no brand repeated", () => {
    for (const file of ["result", "review", "setup", "rules", "settings"]) {
      const source = readFileSync(`src/app/${file}/page.tsx`, "utf8");
      expect(source, file).toMatch(/title: "[^"·]+"/);
    }
  });

  it("has an icon file that is the brand mark", () => {
    const icon = readFileSync("public/icon.svg", "utf8");
    expect(icon).toContain('transform="rotate(45 24 24)"');
    expect(icon).toContain('<circle cx="24" cy="24" r="6"');
  });

  it("has a manifest with the name, the icon and the spec's colours", () => {
    const spec = readFileSync("docs/zakat-design-spec.md", "utf8").toLowerCase();
    const result = manifest();
    expect(result).toMatchObject({ name: "Zakat", start_url: "/", display: "standalone", lang: "en" });
    expect(result.icons).toEqual([
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ]);
    expect(spec).toContain(result.theme_color!.toLowerCase());
    expect(spec).toContain(result.background_color!.toLowerCase());
  });
});

describe("robots and sitemap", () => {
  it("point at the configured address", () => {
    vi.stubEnv("SITE_URL", "https://zakat.example.org/");
    expect(siteUrl()).toBe("https://zakat.example.org");
    expect(robots().sitemap).toBe("https://zakat.example.org/sitemap.xml");
    expect(sitemap().map((page) => page.url)).toEqual([
      "https://zakat.example.org",
      "https://zakat.example.org/rules",
    ]);
  });

  it("use Vercel's production address when none is set", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "zakat-app.example.app");
    delete process.env.SITE_URL;
    expect(siteUrl()).toBe("https://zakat-app.example.app");
  });

  it("keep one person's entries out of search results", () => {
    expect(robots().rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: [...PRIVATE_PATHS],
    });
    expect(PUBLIC_PATHS).toEqual(["/", "/rules"]);
    const routes = readdirSync("src/app");
    for (const path of PRIVATE_PATHS) expect(routes).toContain(path.split("/")[1]);
  });
});

describe("the page for an address that does not exist", () => {
  it("says so in plain words and leads home", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("This page does not exist");
    expect(screen.getByRole("link", { name: "Go to the home page" }).getAttribute("href")).toBe("/");
  });
});

describe("the page for a failure", () => {
  it("says what happened, that entries are kept, and offers to try again", () => {
    const reset = vi.fn();
    render(<ErrorPage error={new Error("secret detail")} reset={reset} />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Something went wrong");
    expect(alert.textContent).toContain("kept on this device");
    // The error itself is not shown.
    expect(alert.textContent).not.toContain("secret detail");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Go to the home page" }).getAttribute("href")).toBe("/");
  });
});

describe("the review note and the readme", () => {
  const readme = readFileSync("README.md", "utf8");

  it("has the note word for word, and the status of the app", () => {
    expect(readme).toContain(REVIEW_NOTE);
  });

  it("no longer says the app is in early development", () => {
    expect(readme).not.toMatch(/early development|are being built|tracked in the repository issues/i);
  });

  it("says where data is kept and what is not used", () => {
    expect(readme).toMatch(/stays on your device/);
    expect(readme).toMatch(/No server stores your data/);
    expect(readme).toMatch(/no accounts, no cookies, no analytics and no third-party scripts/);
  });

  it("says how to run and test", () => {
    expect(readme).toContain("npm run dev");
    expect(readme).toContain("npm run build");
    expect(readme).toContain("npm run start");
    expect(readme).toContain("npm test");
    expect(readme).toContain("npm run check");
  });

  it("keeps the app free of scripts, cookies and analytics from other sites", () => {
    const files = (readdirSync("src", { recursive: true }) as string[]).filter(
      (file) => /\.(ts|tsx)$/.test(file) && !/\.test\./.test(file),
    );
    expect(files.length).toBeGreaterThan(50);
    for (const file of files) {
      const text = readFileSync(`src/${file}`, "utf8");
      expect(text, file).not.toMatch(/document\.cookie|gtag|googletagmanager|plausible|<script[^>]*src=/i);
    }
  });
});
