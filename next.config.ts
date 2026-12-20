import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  async redirects() {
    return [
      { source: "/solutions", destination: "/product/solutions", permanent: true },
      { source: "/solutions/:slug", destination: "/product/solutions/:slug", permanent: true },
      { source: "/compare", destination: "/product/compare", permanent: true },
      { source: "/compare/:slug", destination: "/product/compare/:slug", permanent: true },
    ];
  },
};

export default nextConfig;
