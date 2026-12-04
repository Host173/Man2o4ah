import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT_STANDALONE === '1' ? 'standalone' : undefined,
  env: { APP_RELEASE_SHA: process.env.DEPLOY_SHA ?? 'local' },
  // Cache Components stay off: the team uses route segment config (revalidate/dynamic) — frontend.md §1, §6.
};

export default nextConfig;
