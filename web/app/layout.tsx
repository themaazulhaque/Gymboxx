import type { Metadata, Viewport } from 'next';

/* The original design system is served as a static stylesheet so the exact
   look of the site is preserved. `site.css` only carries the fixes and the
   additions made for the dynamic build. The admin panel loads its own
   stylesheet from `app/admin/layout.tsx`. */
const DESIGN_CSS = '/assets/css/main.css';
const SITE_CSS = '/assets/css/site.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'GYMBOXX Reloaded — Premium Gym in Okhla',
    template: '%s — GYMBOXX Reloaded'
  },
  description:
    'GYMBOXX Reloaded is a premium training floor in Okhla, New Delhi. Strength, free weights, functional training, cardio and personal training — built around the work nobody sees.',
  openGraph: {
    type: 'website',
    title: 'GYMBOXX Reloaded — Premium Gym in Okhla',
    description: 'A premium training floor in Okhla, New Delhi. Built for the work nobody sees.',
    images: ['/assets/img/hero-poster.jpg']
  },
  twitter: { card: 'summary_large_image' },
  icons: { icon: '/assets/favicon.svg' }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#07141d'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="js">
      <head>
        <link rel="stylesheet" href={DESIGN_CSS} />
        <link rel="stylesheet" href={SITE_CSS} />
        <link
          rel="preload"
          href="/assets/fonts/archivo-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/assets/fonts/instrument-serif-italic.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
