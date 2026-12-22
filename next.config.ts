import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.DEV_ORIGIN ? [process.env.DEV_ORIGIN] : [],
  // Bundle pre-baked static Sulafat showcase MP3s with /api/speech/say in serverless deployments.
  outputFileTracingIncludes: {
    "/api/speech/say": ["./public/wall-audio/*.mp3"],
  },
  // Keep `*.vercel.app` copies of the site out of search results; `quarktutor.org` stays indexable.
  async headers() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: ".*\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  // Keep Node-only native bindings out of browser bundles for @huggingface/transformers WebGPU workers.
  serverExternalPackages: ["sharp", "onnxruntime-node"],
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        sharp$: false,
        "onnxruntime-node$": false,
      };
    }
    return config;
  },
  turbopack: {
    resolveAlias: {
      sharp: { browser: "./kernel/speech/empty-module.ts" },
      "onnxruntime-node": { browser: "./kernel/speech/empty-module.ts" },
    },
  },
};

export default nextConfig;
