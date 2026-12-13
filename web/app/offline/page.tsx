import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Offline',
  description: 'You are offline. GYMBOXX Reloaded will be back as soon as the connection returns.',
  robots: { index: false, follow: false }
};

/*
  The offline fallback.

  It is a real route, not a bare string, so the service worker can precache it
  and the visitor sees GYMBOXX's own branding instead of the browser's dinosaur.
  Nothing private is rendered here: no enquiry, no account, no admin data —
  the page is static and identical for every visitor.
*/
export default function OfflinePage() {
  return (
    <main className="offline">
      <div className="offline__inner">
        <img
          className="offline__emblem"
          src="/assets/img/gymboxx-emblem.svg"
          alt=""
          width={128}
          height={128}
          decoding="async"
          aria-hidden="true"
        />
        <p className="offline__eyebrow">GYMBOXX Reloaded · Okhla</p>
        <h1 className="offline__title">
          The floor is <em>quiet</em>
        </h1>
        <p className="offline__lede">
          You are offline. The photographs and pages you have already seen are still on this
          device, but this part of the site needs the network.
        </p>
        <p className="offline__note">
          Nothing has been lost — reconnecting will bring everything back exactly as it was.
        </p>
        <div className="offline__actions">
          <a className="offline__retry" href="/">
            Try again
          </a>
          <a className="offline__ghost" href="/memberships">
            Memberships
          </a>
        </div>
      </div>
    </main>
  );
}