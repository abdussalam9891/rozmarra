import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Rozmarra",
    short_name: "Rozmarra",
    description: "Roz ka hisaab — ghar ka kharcha, ek jagah.",
    lang: "en-IN",
    start_url: "/add",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FCF9EE",
    theme_color: "#15803d",
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
