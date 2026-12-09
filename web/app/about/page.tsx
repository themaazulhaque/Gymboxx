import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteData } from '@/lib/api';
import SiteShell, { ABOUT_LINKS } from '@/components/site/SiteShell';
import SmartImage from '@/components/site/SmartImage';
import { TestimonialGrid } from '@/components/site/Social';
import { SectionHead, SplitHeading } from '@/components/site/Bits';

export const metadata: Metadata = {
  /* The root layout already appends "— GYMBOXX Reloaded". */
  title: 'About',
  description:
    'About GYMBOXX Reloaded: the room, the philosophy, the founder and the member stories yet to be published. A premium training floor in Okhla, New Delhi.'
};

export const dynamic = 'force-dynamic';

/** The About-page copy is a free-form map from the content editor. */
type AboutCopy = Record<string, unknown>;

/** The five principles from the original design — copy lives in the database. */
type Principle = { title: string; body: string; meta: string };

const PHILOSOPHY_FALLBACK: Principle[] = [
  {
    title: 'Consistency',
    body: 'The work you repeat is the work that changes you. The floor is here on the days motivation isn’t.',
    meta: 'Show up'
  },
  {
    title: 'Strength',
    body: 'Built slowly, kept deliberately. Load is a practice — technique first, numbers second.',
    meta: 'Build'
  },
  {
    title: 'Discipline',
    body: 'Show up before motivation does. The standard doesn’t move because the week got busy.',
    meta: 'Keep'
  },
  {
    title: 'Personal progress',
    body: 'Your rep is yours. The only comparison that matters is the one against last month’s version of you.',
    meta: 'Measure'
  },
  {
    title: 'Training culture',
    body: 'A room trains better together. Respect the space, share the kit, and let the quiet work set the tone.',
    meta: 'Belong'
  }
];

export default async function AboutPage() {
  const site = await getSiteData();
  const { content, testimonials } = site;
  const about = content.about as AboutCopy;
  const site_ = content.site;

  /* Small helpers so the JSX reads like the original markup. */
  const text = (key: string, fallback = '') => {
    const value = about[key];
    return typeof value === 'string' ? value : fallback;
  };
  const lines = (key: string): string[] => (Array.isArray(about[key]) ? (about[key] as string[]) : []);
  const number = (key: string, fallback = 0) => {
    const value = about[key];
    return typeof value === 'number' ? value : fallback;
  };

  const principles: Principle[] = Array.isArray(about.philosophyItems)
    ? (about.philosophyItems as unknown as Principle[])
    : PHILOSOPHY_FALLBACK;

  return (
    <SiteShell
      offers={site.offers}
      content={content}
      links={ABOUT_LINKS}
      edgeLeft="GYMBOXX RELOADED — OKHLA"
      edgeRight="ABOUT — NEW DELHI"
    >
      <main id="main" tabIndex={-1}>
        {/* ------------------------------------------------- page hero */}
        <section className="page-hero" id="top" aria-labelledby="page-title">
          <div className="page-hero__bg" aria-hidden="true">
            <SmartImage
              src={text('heroImage') || '/assets/img/equipment-floor.jpg'}
              alt=""
              width={1800}
              height={1201}
              loading="eager"
              tone="dark"
            />
          </div>
          <div className="page-hero__grade" aria-hidden="true" />

          <div className="wrap page-hero__inner">
            <p className="page-hero__crumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true">/</span>
              About
            </p>

            <h1 className="page-hero__title" id="page-title" data-reveal>
              {(lines('heroTitle')).map((line, index) => (
                <span className="line" key={`${line}-${index}`}>
                  <span>{index === number('heroItalicLine', 1) ? <em>{line}</em> : line}</span>
                </span>
              ))}
            </h1>

            <div className="page-hero__foot">
              <p className="page-hero__sub">{text('heroSub')}</p>
              <p className="page-hero__meta">
                <span className="dot" aria-hidden="true" />
                {site_.name}
                <span className="sep">/</span>
                {site_.location}
                <br />
                <span className="page-hero__fine">Representative photography / Pexels</span>
              </p>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------- story */}
        <section className="section story" id="story" aria-labelledby="story-title">
          <div className="wrap">
            <SectionHead label={text('storyLabel')} note={text('storyNote')} />

            <div className="story__grid">
              <div className="story__lead">
                <SplitHeading
                  lines={lines('storyHeading')}
                  italicLine={number('storyItalicLine', 1)}
                  id="story-title"
                />

                <figure className="story__media" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  <div className="media" data-parallax>
                    <SmartImage
                      src={text('storyImage') || '/assets/img/equipment-dumbbells.jpg'}
                      alt="Representative photograph: a rack of dumbbells in a gym."
                      width={1200}
                      height={1800}
                    />
                  </div>
                  <span className="media-tag">
                    <span>01</span>The tools / representative
                  </span>
                </figure>
              </div>

              <div className="story__copy">
                <p className="lead" data-reveal>
                  {text('storyLead')}
                </p>
                <p data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {text('storyBody1')}
                </p>
                <p data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                  {text('storyBody2')}
                </p>

                <dl className="story__facts" data-reveal style={{ '--d': 3 } as React.CSSProperties}>
                  <div>
                    <dt>Location</dt>
                    <dd>
                      {site_.location}
                      <br />
                      <span>{site_.address}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>Disciplines</dt>
                    <dd>
                      Five on one floor
                      <br />
                      <span>Strength to conditioning</span>
                    </dd>
                  </div>
                  <div>
                    <dt>Access</dt>
                    <dd>
                      {site_.hours}
                      <br />
                      <span>{site_.hoursNote}</span>
                    </dd>
                  </div>
                </dl>

                <Link className="link story__link" href="/#training" data-reveal style={{ '--d': 4 } as React.CSSProperties}>
                  <span>See the training floor</span>
                  <svg className="icon" aria-hidden="true">
                    <use href="#i-arrow" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------- philosophy */}
        <section className="section philosophy" id="philosophy" aria-labelledby="philosophy-title">
          <div className="wrap">
            <SectionHead label={text('philosophyLabel')} note={text('philosophyNote')} />

            <div className="philosophy__grid">
              <div className="philosophy__head">
                <SplitHeading
                  lines={lines('philosophyHeading')}
                  italicLine={number('philosophyItalicLine', 1)}
                  id="philosophy-title"
                />
                <p data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {text('philosophyBody')}
                </p>
                <span className="philosophy__mark" aria-hidden="true">
                  05 / 05
                </span>
              </div>

              <ol className="philosophy__list">
                {principles.map((item, index) => (
                  <li className="philo-row" data-reveal key={item.title} style={{ '--d': index } as React.CSSProperties}>
                    <span className="philo-row__num">{String(index + 1).padStart(2, '0')}</span>
                    <div className="philo-row__body">
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                    <span className="philo-row__meta">{item.meta}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- founder */}
        <section className="section founder" id="founder" aria-labelledby="founder-title">
          <div className="wrap">
            <SectionHead label={text('founderLabel')} note={text('founderNote')} />

            <div className="founder__grid">
              <figure className="founder__media" data-reveal>
                <div className="media" data-parallax>
                  <SmartImage
                    src={text('founderImage')}
                    alt="Representative portrait: a man in a black coach polo standing in a gym."
                    width={1200}
                    height={1800}
                  />
                </div>
                <figcaption className="founder__cap">{text('founderCaption')}</figcaption>
                <span className="founder__index" aria-hidden="true">
                  F / 01
                </span>
              </figure>

              <div className="founder__body">
                <div className="founder__meta" data-reveal>
                  <span>Founder / name to be added</span>
                  <span className="chip chip--dark">Draft copy</span>
                </div>

                <SplitHeading
                  lines={lines('founderQuote')}
                  italicLine={lines('founderQuote').length - 1}
                  id="founder-title"
                />
                <p className="founder__role" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                  {text('founderRole')}
                </p>

                <div className="founder__message" data-reveal style={{ '--d': 3 } as React.CSSProperties}>
                  <p>{text('founderMessage1')}</p>
                  <p>{text('founderMessage2')}</p>
                </div>

                <div className="founder__blocks">
                  <article data-reveal>
                    <h3>Story</h3>
                    <p>{text('founderStory')}</p>
                  </article>
                  <article data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                    <h3>Vision</h3>
                    <p>{text('founderVision')}</p>
                  </article>
                </div>

                <p className="founder__fine" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                  Draft copy. Founder name, role, portrait and history must be verified and replaced before
                  launch.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- voices */}
        <section className="section voices" id="voices" aria-labelledby="voices-title">
          <div className="wrap">
            <SectionHead label={text('voicesLabel')} note={text('voicesNote')} />

            <div className="voices__head">
              <SplitHeading
                lines={lines('voicesHeading')}
                italicLine={number('voicesItalicLine', 1)}
                id="voices-title"
              />
              <p className="voices__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                {text('voicesNoteBody')}
              </p>
            </div>

            <div className="voices__grid" data-testimonials>
              {testimonials.length ? (
                <TestimonialGrid items={testimonials} />
              ) : (
                <div className="empty-state">
                  <span className="empty-state__title">No member testimonials yet</span>
                  <p className="empty-state__body">
                    Nothing is published until the gym supplies a real Reel and permission. Add the
                    slots in the admin panel.
                  </p>
                </div>
              )}
            </div>

            <div className="voices__foot" data-reveal>
              <p className="voices__fine">
                Placeholder thumbnails and representative preview footage (Pexels). No member story is
                real yet — replace with permissioned Instagram Reels before launch.
              </p>
              {site_.instagram ? (
                <a className="btn btn--ink" href={site_.instagram} target="_blank" rel="noopener">
                  <span>See {site_.instagramHandle}</span>
                  <span className="btn__icon" aria-hidden="true">
                    <svg className="icon">
                      <use href="#i-instagram" />
                    </svg>
                  </span>
                </a>
              ) : (
                <span className="pending-link">
                  Instagram <em>Link to be added</em>
                </span>
              )}
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- visit */}
        <section className="section about-cta" id="visit" aria-labelledby="visit-title">
          <div className="wrap">
            <SectionHead label={text('visitLabel')} note={text('visitNote')} />

            <div className="about-cta__grid">
              <SplitHeading
                lines={lines('visitHeading')}
                italicLine={number('visitItalicLine', 1)}
                className="h2 h2--xl"
                id="visit-title"
              />
              <div className="about-cta__side" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                <p>{text('visitBody')}</p>
                <div className="about-cta__actions">
                  <a
                    className="btn btn--ink"
                    href={`mailto:${site_.email}?subject=GYMBOXX%20Reloaded%20—%20visit`}
                  >
                    <span>Email the gym</span>
                    <span className="btn__icon" aria-hidden="true">
                      <svg className="icon">
                        <use href="#i-arrow" />
                      </svg>
                    </span>
                  </a>
                  <Link className="btn btn--outline" href="/#join">
                    <span>Contact & location</span>
                    <span className="btn__icon" aria-hidden="true">
                      <svg className="icon">
                        <use href="#i-arrow-up" />
                      </svg>
                    </span>
                  </Link>
                </div>
                <p className="about-cta__fine">{text('visitFine')}</p>
              </div>
            </div>
          </div>
          <div className="about-cta__watermark" aria-hidden="true">
            ABOUT
          </div>
        </section>
      </main>
    </SiteShell>
  );
}