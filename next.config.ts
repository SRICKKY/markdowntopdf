import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pandoc-wasm"],
};

export default nextConfig;
