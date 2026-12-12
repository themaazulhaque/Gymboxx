/** @type {import('next').NextConfig} */

const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  experimental: {
    // Admin videos may reach 100 MB. Next.js proxies `/api/upload`, so its
    // cloned-request buffer must not truncate uploads at the default 10 MB.
    proxyClientMaxBodySize: 100 * 1024 * 1024
  },

  // The browser only ever talks to the Next.js origin. `/api/*` and `/uploads/*`
  // are proxied to the Express + MongoDB backend, so session cookies stay
  // same-site and no CORS configuration is needed in production.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API_ORIGIN}/uploads/:path*` }
    ];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' }
        ]
      }
    ];
  }
};

export default nextConfig;
