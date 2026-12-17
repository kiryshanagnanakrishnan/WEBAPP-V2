import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bascule, simulateur d'études et de métiers", short_name: "Bascule", lang: "fr",
    description: "Comparez deux parcours d'études et testez votre budget ville par ville.",
    start_url: "/", display: "standalone", background_color: "#f5f5f7", theme_color: "#f5f5f7",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-masque.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
