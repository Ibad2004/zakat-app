import type { MetadataRoute } from "next";

// The colours are the design spec's: --ground for the background, --kashi for the toolbar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zakat",
    short_name: "Zakat",
    description: "Calculate your zakat, the right way",
    lang: "en",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F7F8",
    theme_color: "#1C3D74",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
