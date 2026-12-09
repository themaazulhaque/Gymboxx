import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="shell">
      <main id="main" className="section intro">
        <div className="wrap">
          <p className="label">
            <span className="dot" />
            404
          </p>
          <h1 className="h2">
            That page <em>isn’t here.</em>
          </h1>
          <p className="lead" style={{ maxWidth: '48ch' }}>
            The link may be old. Everything on the site is reachable from the home page.
          </p>
          <div className="about-cta__actions">
            <Link className="btn btn--ink" href="/">
              <span>Back to the site</span>
              <span className="btn__icon" aria-hidden="true">
                <svg className="icon">
                  <use href="#i-arrow" />
                </svg>
              </span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}