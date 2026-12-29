import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { collectOfflineFiles, isOfflineAsset, type CompilationLike } from "./lib/pwa/precache";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // 기본값은 public/ 전체라 첫 방문자가 업데이트 내역 스크린샷까지 모두 내려받는다.
  // 스크린샷은 업데이트 내역 페이지를 열 때만 받도록 프리캐시에서 뺀다.
  globPublicPatterns: ["*", "!(changelog)/**/*"],
  // 편집기에 필요한 파일만 미리 받는다. 나머지는 처음 쓸 때 저장한다(app/sw.ts).
  manifestTransforms: [
    async (entries, compilation) => {
      const offlineFiles = collectOfflineFiles(compilation as CompilationLike);
      return {
        manifest: entries.filter((entry) => isOfflineAsset(entry.url, offlineFiles)),
        warnings: [],
      };
    },
  ],
  disable: process.env.NODE_ENV !== "production",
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
