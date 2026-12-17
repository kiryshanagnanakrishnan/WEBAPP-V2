import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Serveur autonome : l'image Docker n'embarque que le strict nécessaire.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
