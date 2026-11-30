import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stops the dev server from writing extra instruction files into the project.
  agentRules: false,
};

export default nextConfig;
