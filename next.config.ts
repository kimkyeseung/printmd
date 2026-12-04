import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { locales } from "./lib/i18n/config";
import { OFFLINE_PAGE_URL, offlineShellUrl } from "./lib/pwa/offline";

const isProduction = process.env.NODE_ENV === "production";

// Files in public/ are served from the site root. @serwist/next precaches them
// on its own only while additionalPrecacheEntries is unset (and on Windows it
// writes their URLs with backslashes), so the list is built here.
function publicPrecacheEntries() {
  const publicDir = path.resolve("public");
  return readdirSync(publicDir, { recursive: true })
    .map((file) => String(file).split(path.sep).join("/"))
    // The worker itself, left by the previous build.
    .filter((file) => !/^(sw|swe-worker-[^/]*)\.js(\.map)?$/.test(file))
    .filter((file) => statSync(path.join(publicDir, file)).isFile())
    .map((file) => ({
      url: `/${file}`,
      revision: createHash("md5").update(readFileSync(path.join(publicDir, file))).digest("hex"),
    }));
}

// The pages the service worker falls back to offline (app/sw.ts). One
// revision per build, so every deployment replaces them.
function offlinePagePrecacheEntries() {
  const revision = randomUUID();
  return [OFFLINE_PAGE_URL, ...locales.map((locale) => offlineShellUrl(locale))].map(
    (url) => ({ url, revision })
  );
}

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: !isProduction,
  additionalPrecacheEntries: isProduction
    ? [...publicPrecacheEntries(), ...offlinePagePrecacheEntries()]
    : [],
});

const nextConfig: NextConfig = {
  turbopack: {},
  // 이미지 최적화
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // 압축 활성화
  compress: true,
  // 빌드 최적화
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["highlight.js", "zustand", "zundo"],
  },
  // 보안 헤더
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
