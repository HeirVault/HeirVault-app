import path from "node:path";

import type { NextConfig } from "next";

const sdkCspLoader = path.resolve(process.cwd(), "tools/heirvault-sdk-csp-loader.cjs");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.js": {
        condition: {
          path: /node_modules\/heirvault-sdk\/dist\/index\.js$/,
        },
        loaders: [sdkCspLoader],
      },
    },
  },
  webpack(config) {
    config.module.rules.push({
      test: /heirvault-sdk[\\/]dist[\\/]index\.js$/,
      use: [{ loader: sdkCspLoader }],
    });
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
