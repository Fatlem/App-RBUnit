import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ["exceljs", "mammoth", "unpdf", "postgres"],
  webpack: (config) => {
    config.externals = config.externals || [];
    config.externals.push("node:sqlite");
    return config;
  },
};

export default nextConfig;
