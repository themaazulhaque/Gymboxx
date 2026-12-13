/** @type {import('next').NextConfig} */

/* ---------------------------------------------------------------------------
   Where the API lives.

   Local development keeps the historical default (`http://localhost:4000`).
   A real deployment has no safe default: pointing a production build at
   localhost produces a site that loads and then cannot talk to anything, so on
   Vercel (VERCEL=1 is injected by the platform) a missing API_ORIGIN stops the
   build with a message that says exactly what to set.

   The same value is used server-side by `lib/api.ts` and by the rewrites below,
   so there is only one place to change.
--------------------------------------------------------------------------- */

const rawApiOrigin = (process.env.API_ORIGIN || '').trim();

if (!rawApiOrigin && process.env.VERCEL) {
  throw new Error(
    'API_ORIGIN is required on Vercel (Project -> Settings -> Environment Variables). ' +
      'Use the public URL of the Render API, for example https://gymboxx-api.onrender.com'
  );
}

const API_ORIGIN = (rawApiOrigin || 'http://localhost:4000').replace(/\/+$/, '');

if (!/^https?:\/\/[^/]+/i.test(API_ORIGIN)) {
  throw new Error(`API_ORIGIN must be an absolute http(s) URL, received "${API_ORIGIN}".`);
}

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  experimental: {
    // Admin videos may reach 100 MB. Next.js proxies `/api/upload`, so its
    // cloned-request buffer must not truncate uploads at the default 10 MB.
    proxyClientMaxBodySize: 100 * 1024 * 1024
  },

  // The browser only ever talks to the Next.js origin for ordinary traffic:
  // `/api/*` and `/uploads/*` are proxied to the Express + MongoDB backend, so
  // session cookies stay same-site and the API needs no CORS entry for the
  // normal flow. The API origin comes from `API_ORIGIN`, never from a
  // hardcoded host.
  //
  // `/socket.io/*` is proxied too. The admin panel's live enquiry channel uses
  // HTTP long-polling, which is ordinary HTTP and therefore travels through the
  // rewrite. Keeping it same-origin is what lets the httpOnly session cookie
  // authorise the handshake: a direct cross-site connection to the Render API
  // would not receive a cookie set on the Vercel host. `NEXT_PUBLIC_SOCKET_URL`
  // remains as an override for a deployment that terminates both on one host.
  //
  // The engine.io handshake is a request for the bare path with a trailing
  // slash, which Next would otherwise strip when rewriting — so that one URL is
  // listed explicitly and keeps the slash in the destination.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API_ORIGIN}/uploads/:path*` },
      { source: '/socket.io', destination: `${API_ORIGIN}/socket.io/` },
      { source: '/socket.io/:path*', destination: `${API_ORIGIN}/socket.io/:path*` }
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
