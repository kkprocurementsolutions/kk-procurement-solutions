import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/blog", destination: "/tools", permanent: true }];
  },
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/portal/staff": ["./node_modules/@fontsource/noto-sans/files/noto-sans-latin-{400,700}-normal.woff"],
    "/portal/workspace/\\[organizationId\\]/savings/\\[id\\]": [
      "./node_modules/@fontsource/noto-sans/files/noto-sans-latin-{400,700}-normal.woff",
    ],
    "/portal/workspace/\\[organizationId\\]/draft/\\[draftId\\]/report": [
      "./node_modules/@fontsource/noto-sans/files/noto-sans-latin-{400,700}-normal.woff",
    ],
  },
  async headers() {
    return [{
      source: "/products/order",
      headers: [
        { key: "Cache-Control", value: "private, no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex" },
      ],
    }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
    ],
  },
};

export default nextConfig;
