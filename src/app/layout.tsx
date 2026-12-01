import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { StorageNotice } from "@/components/StorageNotice";
import { ThemeSync } from "@/components/ThemeSync";
import { themeScript } from "@/lib/theme/theme-script";
import { nastaliq, plex } from "./fonts";
import "./globals.css";
import { DEFAULT_LANGUAGE, LANGUAGES } from "./language";

export const metadata: Metadata = {
  title: { default: "Zakat", template: "%s · Zakat" },
  description:
    "Calculate your zakat, the right way. Follows the Hanafi fiqh, shows the source of every rule, and keeps your data on your device.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, dir } = LANGUAGES[DEFAULT_LANGUAGE];

  return (
    // The script sets data-theme before React loads, so <html> differs from
    // what the server sent.
    <html
      lang={lang}
      dir={dir}
      className={`${plex.variable} ${nastaliq.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeSync />
        <AppShell language={DEFAULT_LANGUAGE}>
          <StorageNotice />
          {children}
        </AppShell>
      </body>
    </html>
  );
}
