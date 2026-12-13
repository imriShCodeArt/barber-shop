import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Development invocation logs otherwise include Server Action arguments.
  logging: { serverFunctions: false },
};

export default nextConfig;
