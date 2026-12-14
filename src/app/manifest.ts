import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Crypto Trade Journal",
    short_name: "Trade Journal",
    description:
      "Personal crypto trading journal with emotion tracking, money management and performance analytics.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    orientation: "portrait-primary",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any maskable",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "any maskable",
      },
    ],
    screenshots: [
      {
        src: "/icons/screenshot-600x1200.svg",
        sizes: "600x1200",
        type: "image/svg+xml",
        label: "Crypto Trade Journal dashboard",
      },
    ],
  };
}