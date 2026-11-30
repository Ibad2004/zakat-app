// next/font downloads these at build time and serves them with the app.
import { IBM_Plex_Sans, Noto_Nastaliq_Urdu } from "next/font/google";

export const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex",
  display: "swap",
});

export const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "600"],
  variable: "--font-nastaliq",
  display: "swap",
  // Fetched only when Urdu text is on the page.
  preload: false,
});
