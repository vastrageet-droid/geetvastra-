import type { MetadataRoute } from "next";

/** Lets shoppers "Add to home screen" on Android / iOS. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GeetVastra — Designer Salwar Suits",
    short_name: "GeetVastra",
    description: "Designer salwar suits, sharara sets and anarkalis, made to your size.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF6EF",
    theme_color: "#3A0F1B",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
