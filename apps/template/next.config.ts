import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: [
    "@barbershop/admin",
    "@barbershop/auth",
    "@barbershop/booking",
    "@barbershop/core",
    "@barbershop/database",
    "@barbershop/sections",
    "@barbershop/ui",
  ],
};

export default nextConfig;
