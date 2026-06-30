import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['firebase-admin'],
  reactCompiler: true,
  productionBrowserSourceMaps: false,
  experimental: {
    // Small runner: cap at 8 workers to avoid OOMKilled (runner reports 31+ CPUs)
    cpus: 8,
    staticGenerationMaxConcurrency: 4,
    staticGenerationMinPagesPerWorker: 25,
    webpackMemoryOptimizations: true,
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default withNextIntl(nextConfig);
