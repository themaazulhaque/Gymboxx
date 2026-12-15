import Link from 'next/link';
import type { SiteCopy } from '@/lib/types';

export default function Footer({ content }: { content: SiteCopy['site'] }) {
  const youtube = content.youtube?.trim();
  /* The gym's own numbers, as dialable `tel:` targets. Whatever the admin has
     entered is shown verbatim — nothing is reformatted or invented here. */
  const phones = (content.phones ?? []).map(entry => entry.trim()).filter(Boolean);

  /* Google's keyless embed. It centres on the stored address, so the map is
     the gym's real location rather than a decorative stand-in, and it degrades
     to a link if the frame is ever blocked. */
  const mapQuery = encodeURIComponent(content.address || content.location);
  const mapEmbed = content.address
    ? `https://maps.google.com/maps?q=${mapQuery}&z=16&output=embed`
    : '';

  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__top">
          <div className="footer__brand">
            <Link className="footer__brand-link" href="/#home" aria-label="GYMBOXX Reloaded — back to top">
              {/* The same shared emblem the navbar uses (the root-level
                  `gemini-svg.svg` is byte-identical), so the footer lockup reads
                  emblem-first like the nav does. */}
              <img
                className="footer__mark"
                src="/assets/img/gymboxx-emblem.svg"
                alt=""
                width={54}
                height={54}
                loading="lazy"
                decoding="async"
              />
              <span className="footer__wordmark">
                GYMBO<span>XX</span>
              </span>
            </Link>
            <p>
              {content.tagline}.
              <br />
              Built for the work nobody sees.
            </p>
          </div>

          <nav className="footer__col" aria-label="Footer">
            <h2>Explore</h2>
            <Link href="/#about">Experience</Link>
            <Link href="/#training">Training</Link>
            <Link href="/#equipment">Equipment</Link>
            <Link href="/#trainers">Trainers</Link>
            <Link href="/#gallery">The room</Link>
            <Link href="/#reviews">Reviews</Link>
            <Link href="/#social">Social</Link>
            <Link href="/#membership">Membership</Link>
            <Link href="/about">About the gym</Link>
          </nav>

          <div className="footer__col">
            <h2>Connect</h2>
            {phones.length ? (
              <div className="footer__phones">
                {phones.map(number => (
                  <a key={number} href={`tel:${number}`}>
                    {number}
                  </a>
                ))}
              </div>
            ) : null}
            {content.instagram ? (
              <a href={content.instagram} target="_blank" rel="noopener">
                Instagram / {content.instagramHandle}
              </a>
            ) : null}
            {youtube ? (
              <a href={youtube} target="_blank" rel="noopener">
                YouTube / channel
              </a>
            ) : null}
            {content.email ? <a href={`mailto:${content.email}`}>{content.email}</a> : null}
          </div>

          <div className="footer__col">
            <h2>Visit</h2>
            <p>
              {content.location}
              {content.address ? (
                <>
                  <br />
                  <span>{content.address}</span>
                </>
              ) : null}
            </p>
            {content.hours || content.hoursNote ? (
              <p>
                {content.hours}
                {content.hoursNote ? (
                  <>
                    <br />
                    <span>{content.hoursNote}</span>
                  </>
                ) : null}
              </p>
            ) : null}
          </div>
        </div>

        {/* The map is the gym's own location, from the address the admin has
            stored. It waits until it is nearly on screen so the footer stays
            light on first paint. */}
        {mapEmbed ? (
          <div className="footer__map" data-reveal>
            <iframe
              className="footer__map-frame"
              src={mapEmbed}
              title={`Map of ${content.name} — ${content.address}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <a className="footer__map-link" href={content.mapUrl} target="_blank" rel="noopener">
              Open in Google Maps
              <svg className="icon" aria-hidden="true">
                <use href="#i-arrow" />
              </svg>
            </a>
          </div>
        ) : null}

        <div className="footer__bottom">
          <p>© {new Date().getFullYear()} {content.name}. All rights reserved.</p>
          {content.footerNote ? <p className="footer__note">{content.footerNote}</p> : null}
          <Link className="footer__top-link" href="/#home">
            Back to top
            <svg className="icon" aria-hidden="true">
              <use href="#i-arrow-up" />
            </svg>
          </Link>
        </div>
      </div>
    </footer>
  );
}
