import type { NextConfig } from 'next';

const config: NextConfig = {
  // Build Docker: BUILD_STANDALONE=1 gera servidor autocontido.
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  transpilePackages: ['@af/shared'],
  poweredByHeader: false,
  // A API é acessada via proxy de mesma origem em src/app/api/[...path]/route.ts (API_URL em tempo de execução).
  async headers() {
    return [
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
      {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
      },
    ];
  },
};
export default config;
