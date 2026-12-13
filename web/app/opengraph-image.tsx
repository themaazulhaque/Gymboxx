import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

/*
  Default Open Graph / Twitter card.

  Generated at build time from the brand assets that already ship with the
  site — the PWA icon in `public/assets/icons/` and the design-system colours in
  `public/assets/css/main.css` (--ink, --lime, --bone). No new logo, no new
  artwork, nothing drawn from outside the project.

  The words on the card are the brand facts the site already publishes in
  `app/layout.tsx` metadata and in the verified database content
  (name, tagline, locality). If the gym changes those in the admin panel, update
  the metadata strings below to match — see docs/SEO/STRUCTURED_DATA.md.
*/
export const alt = 'GYMBOXX Reloaded — gym in Okhla, New Delhi';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#07141d';
const LIME = '#c9f24f';
const BONE = '#f0ede4';

export default async function OgCard() {
  /* Geist ships with Next, so no font file and no dependency is added. */
  const font = await readFile(
    join(process.cwd(), 'node_modules', 'next', 'dist', 'compiled', '@vercel', 'og', 'Geist-Regular.ttf')
  );

  /* The existing app icon is the brand mark; it is reused, not redrawn.
     Satori only accepts an absolute URL, so the file is inlined as a data URI. */
  const icon = await readFile(join(process.cwd(), 'public', 'assets', 'icons', 'icon-512.png'));
  const iconSrc = `data:image/png;base64,${icon.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: INK,
          color: BONE,
          padding: '76px 80px',
          fontFamily: 'Geist'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '28px' }}>
          <img src={iconSrc} width={104} height={104} style={{ borderRadius: 24 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                fontSize: 68,
                fontWeight: 700,
                letterSpacing: '-0.03em',
                lineHeight: 1
              }}
            >
              GYMBOXX Reloaded
            </div>
            <div
              style={{
                fontSize: 26,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: LIME
              }}
            >
              Gym in Okhla, New Delhi
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            borderTop: `2px solid ${LIME}`,
            paddingTop: '34px'
          }}
        >
          <div style={{ fontSize: 46, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
            Strength, free weights, functional training, cardio and personal training.
          </div>
          <div style={{ fontSize: 30, color: 'rgba(240, 237, 228, 0.7)', lineHeight: 1.3 }}>
            Built for the work nobody sees.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: 'Geist', data: font, weight: 700 }]
    }
  );
}