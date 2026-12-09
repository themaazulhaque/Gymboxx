'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/**
 * Graceful degradation: if the API is down the public pages cannot render, and
 * this boundary says so honestly instead of showing a stack trace.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[gymboxx] page error:', error);
  }, [error]);

  return (
    <div className="shell">
      <main id="main" className="section intro">
        <div className="wrap">
          <p className="label">
            <span className="dot" />
            Something went wrong
          </p>
          <h1 className="h2">
            The site could not be <em>loaded.</em>
          </h1>
          <p className="lead" style={{ maxWidth: '52ch' }}>
            The content service is not responding, so nothing can be shown from the database. Start the
            API (and MongoDB) and try again — the design is unchanged, this is only the data feed.
          </p>
          <p className="empty-state__body">
            <code>node server/scripts/start-api.mjs</code> · <code>node scripts/start-mongodb.mjs</code>
          </p>
          <div className="about-cta__actions">
            <button className="btn btn--ink" type="button" onClick={reset}>
              <span>Try again</span>
              <span className="btn__icon" aria-hidden="true">
                <svg className="icon">
                  <use href="#i-arrow" />
                </svg>
              </span>
            </button>
            <Link className="btn btn--outline" href="/">
              <span>Back home</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}