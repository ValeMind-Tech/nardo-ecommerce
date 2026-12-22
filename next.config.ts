import type { NextConfig } from "next";

// Cabeçalhos básicos de segurança. Sem CSP por enquanto. HSTS fica no proxy da hospedagem, que entrega o HTTPS.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["better-sqlite3", "sharp"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
