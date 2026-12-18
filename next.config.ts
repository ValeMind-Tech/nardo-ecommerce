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
      // O vídeo (até 64 MB) vai por streaming em /api/admin/videos; aqui fica só a capa (até 15 MB).
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
