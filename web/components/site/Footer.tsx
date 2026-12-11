import Link from 'next/link';
import type { SiteCopy } from '@/lib/types';

export default function Footer({ content }: { content: SiteCopy['site'] }) {
  const youtube = content.youtube?.trim();

  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__top">
          <div className="footer__brand">
            <Link className="footer__wordmark" href="/#home" aria-label="GYMBOXX Reloaded — back to top">
              GYMBO<span>XX</span>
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
