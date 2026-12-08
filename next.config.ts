import type { NextConfig } from "next";
import { construireReglesEnTetes } from "./src/shared/config/en-tetes-http";

const nextConfig: NextConfig = {
  transpilePackages: ["@gouvfr/dsfr"],
  // unzipper 0.12 (via exceljs) charge le SDK AWS à la demande : webpack échoue à le résoudre.
  serverExternalPackages: ["exceljs"],
  // « X-Powered-By: Next.js » annonce la pile technique sans rien apporter.
  poweredByHeader: false,
  images: {
    qualities: [25, 50, 85, 95],
  },
  async headers() {
    return construireReglesEnTetes();
  },
};

export default nextConfig;
