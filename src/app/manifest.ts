import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Learnix",
    short_name: "Learnix",
    description: "AI-Powered Academic Learning Platform",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    theme_color: "#20B89A",
    background_color: "#F6F6F6",
    scope: "/",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
    categories: ["education", "productivity"],
    lang: "en",
    dir: "ltr",
    prefer_related_applications: false,
    screenshots: [],
    shortcuts: [],
  };
}
