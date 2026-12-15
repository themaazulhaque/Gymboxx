import type { ReactNode } from 'react';
import type { Offer, SiteCopy } from '@/lib/types';
import SiteHeader, { type NavLink } from './SiteHeader';
import OffersStrip from './OffersStrip';
import MotionObserver from './MotionObserver';
import Sprite from './Sprite';
import Footer from './Footer';
import InstallApp from './InstallApp';
import PwaRegistrar from './PwaRegistrar';
import ContactDock from './ContactDock';

export const HOME_LINKS: NavLink[] = [
  { href: '/#home', label: 'Home', sectionId: 'home' },
  { href: '/#about', label: 'Experience', sectionId: 'about' },
  { href: '/#trainers', label: 'Trainers', sectionId: 'trainers' },
  { href: '/#gallery', label: 'Gallery', sectionId: 'gallery' },
  { href: '/#reviews', label: 'Reviews', sectionId: 'reviews' },
  { href: '/#social', label: 'Social', sectionId: 'social' },
  { href: '/#membership', label: 'Membership', sectionId: 'membership' },
  { href: '/about', label: 'About' }
];

export const ABOUT_LINKS: NavLink[] = [
  { href: '/', label: 'Home' },
  { href: '/#about', label: 'Experience' },
  { href: '/#trainers', label: 'Trainers' },
  { href: '/#gallery', label: 'Gallery' },
  { href: '/#reviews', label: 'Reviews' },
  { href: '/#social', label: 'Social' },
  { href: '/#membership', label: 'Membership' },
  { href: '/about', label: 'About', active: true }
];

export const MEMBERSHIP_LINKS: NavLink[] = [
  { href: '/', label: 'Home' },
  { href: '/#about', label: 'Experience' },
  { href: '/#trainers', label: 'Trainers' },
  { href: '/#gallery', label: 'Gallery' },
  { href: '/#reviews', label: 'Reviews' },
  { href: '/#social', label: 'Social' },
  { href: '/memberships', label: 'Membership', active: true },
  { href: '/about', label: 'About' }
];

/**
 * The page frame.
 *
 * The ticker is the first thing inside the shell and the navigation follows
 * it, overlapping the hero. That is what removes the blank band above the
 * ticker — the shell's bone background is never visible at the top.
 */
export default function SiteShell({
  children,
  offers,
  content,
  links = HOME_LINKS,
  edgeLeft = 'GYMBOXX RELOADED — OKHLA',
  edgeRight = 'PREMIUM GYM — NEW DELHI'
}: {
  children: ReactNode;
  offers: Offer[];
  content: SiteCopy;
  links?: NavLink[];
  edgeLeft?: string;
  edgeRight?: string;
}) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <Sprite />

      <div className="ambient" aria-hidden="true" />
      <div className="edge edge--left" aria-hidden="true">
        <span>{edgeLeft}</span>
      </div>
      <div className="edge edge--right" aria-hidden="true">
        <span>{edgeRight}</span>
      </div>

      <div className="shell">
        <OffersStrip offers={offers} />
        <SiteHeader
          links={links}
          joinHref="/#join"
          location={content.site.location}
          address={content.site.address}
          email={content.site.email}
        />
        {children}

        {/* One install CTA for the whole site, above the footer. */}
        <InstallApp />

        <Footer content={content.site} />
      </div>

      {/* One service worker registration for the whole site. */}
      <PwaRegistrar />

      {/* WhatsApp and a direct call, fixed to the right edge on every public
          page. The numbers are the membership card's own — `site.whatsapp`
          and `site.phone` — so the two can never drift apart. It sits outside
          `.shell` so the frame's `overflow: clip` cannot cut it off, and it is
          part of this shell alone, which is why it never reaches /admin. */}
      <ContactDock
        whatsapp={content.site.whatsapp}
        whatsappMessage={content.membership.whatsappMessage}
        phone={content.site.phone}
      />

      <MotionObserver />
    </>
  );
}
