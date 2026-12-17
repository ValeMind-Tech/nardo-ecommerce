import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["better-sqlite3", "sharp"],
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      // Vídeo de até 64 MB + capa de até 15 MB + campos do formulário.
      bodySizeLimit: "96mb",
    },
  },
};

export default nextConfig;
