import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteData } from '@/lib/api';
import SiteShell, { ABOUT_LINKS } from '@/components/site/SiteShell';
import SmartImage from '@/components/site/SmartImage';
import { TestimonialGrid } from '@/components/site/Social';
import { SectionHead, SplitHeading } from '@/components/site/Bits';
import StructuredData from '@/components/site/StructuredData';
import { structuredGraph, breadcrumbSchema, webPageSchema } from '@/lib/structuredData';

const ABOUT_DESCRIPTION =
  'About GYMBOXX Reloaded: the room, the philosophy, the founder and the member stories yet to be published. A premium training floor in Okhla, New Delhi.';

export const metadata: Metadata = {
  /* The root layout already appends "— GYMBOXX Reloaded". */
  title: 'About the Gym — Okhla, New Delhi',
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'About GYMBOXX Reloaded — Okhla, New Delhi',
    description: ABOUT_DESCRIPTION,
    url: '/about'
  }
  /* No `twitter` block: the layout's summary_large_image card is inherited. */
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
  const { content, testimonials, achievements } = site;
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

  /* A block only renders once it has something real to say. The founder
     profile waits for a name; the testimonial wall waits for a post that
     actually links somewhere. */
  const founderName = text('founderName');
  /* The founder photograph is the site's own asset, exactly as the page hero and
     the story image each fall back to a bundled still. A blank name no longer
     removes the whole block: the section renders whenever it has a photograph or
     something real to say, and the name simply stays out of it. */
  const founderImageSrc = text('founderImage') || '/assets/img/founder.jpg';
  const hasFounderText =
    Boolean(founderName) ||
    Boolean(text('founderQuote').length) ||
    Boolean(text('founderRole')) ||
    Boolean(text('founderMessage1') || text('founderMessage2')) ||
    Boolean(text('founderStory') || text('founderVision')) ||
    Boolean(text('founderCaption'));
  /* The photograph is always available - it is the site's own asset, like the page
     hero and the story still. So the founder block is present whenever there is a
     photograph for it, which is always, and the empty fields simply stay out of the
     layout rather than taking the whole section with them. */
  const hasFounder = Boolean(founderImageSrc);
  const memberVoices = testimonials.filter(item => Boolean(item.url));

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
                      alt="A rack of dumbbells on the training floor."
                      width={1200}
                      height={1800}
                    />
                  </div>
                  <span className="media-tag">
                    <span>01</span>The tools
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
                      {site_.address ? (
                        <>
                          <br />
                          <span>{site_.address}</span>
                        </>
                      ) : null}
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
                  {site_.hours || site_.hoursNote ? (
                    <div>
                      <dt>Access</dt>
                      <dd>
                        {site_.hours}
                        {site_.hoursNote ? (
                          <>
                            <br />
                            <span>{site_.hoursNote}</span>
                          </>
                        ) : null}
                      </dd>
                    </div>
                  ) : null}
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
        {hasFounder ? (
          <section className="section founder" id="founder" aria-labelledby="founder-heading">
            <div className="wrap">
              <div id="founder-heading">
                <SectionHead label={text('founderLabel')} note={text('founderNote')} />
              </div>

              <div className="founder__grid">
                <figure className="founder__media" data-reveal>
                  <div className="media" data-parallax>
                    {/* The founder clip. Silent, looping, no controls — the
                        frame the section has always carried, now moving. The
                        photograph it replaced stays as the poster. */}
                    <video
                      className="founder-video"
                      src="/assets/video/founder-about.mp4"
                      poster={founderImageSrc}
                      aria-label={founderName || 'The founder of GYMBOXX Reloaded'}
                      muted
                      loop
                      playsInline
                      autoPlay
                      preload="metadata"
                    />
                  </div>
                  {text('founderCaption') ? (
                    <figcaption className="founder__cap">{text('founderCaption')}</figcaption>
                  ) : null}
                  <span className="founder__index" aria-hidden="true">
                    F / 01
                  </span>
                </figure>

                <div className="founder__body">
                  {founderName ? (
                    <div className="founder__meta" data-reveal>
                      <span>Founder / {founderName}</span>
                    </div>
                  ) : null}

                  {lines('founderQuote').length ? (
                    <SplitHeading
                      lines={lines('founderQuote')}
                      italicLine={lines('founderQuote').length - 1}
                      id="founder-title"
                    />
                  ) : null}
                  {text('founderRole') ? (
                    <p className="founder__role" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                      {text('founderRole')}
                    </p>
                  ) : null}

                  {text('founderMessage1') || text('founderMessage2') ? (
                    <div className="founder__message" data-reveal style={{ '--d': 3 } as React.CSSProperties}>
                      {text('founderMessage1') ? <p>{text('founderMessage1')}</p> : null}
                      {text('founderMessage2') ? <p>{text('founderMessage2')}</p> : null}
                    </div>
                  ) : null}

                  {text('founderStory') || text('founderVision') ? (
                    <div className="founder__blocks">
                      {text('founderStory') ? (
                        <article data-reveal>
                          <h3>Story</h3>
                          <p>{text('founderStory')}</p>
                        </article>
                      ) : null}
                      {text('founderVision') ? (
                        <article data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                          <h3>Vision</h3>
                          <p>{text('founderVision')}</p>
                        </article>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* -------------------------------------------------- voices */}
        {memberVoices.length ? (
          <section className="section voices" id="voices" aria-labelledby="voices-title">
            <div className="wrap">
              <SectionHead label={text('voicesLabel')} note={text('voicesNote')} />

              <div className="voices__head">
                <SplitHeading
                  lines={lines('voicesHeading')}
                  italicLine={number('voicesItalicLine', 1)}
                  id="voices-title"
                />
                {text('voicesNoteBody') ? (
                  <p className="voices__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                    {text('voicesNoteBody')}
                  </p>
                ) : null}
              </div>

              <div className="voices__grid" data-testimonials>
                <TestimonialGrid items={memberVoices} handle={site_.instagramHandle} />
              </div>

              {site_.instagram ? (
                <div className="voices__foot" data-reveal>
                  <a className="btn btn--ink" href={site_.instagram} target="_blank" rel="noopener">
                    <span>See {site_.instagramHandle}</span>
                    <span className="btn__icon" aria-hidden="true">
                      <svg className="icon">
                        <use href="#i-instagram" />
                      </svg>
                    </span>
                  </a>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* --------------------------------------------- achievements */}
        {achievements.length ? (
          <section className="section achievements" id="achievements" aria-labelledby="achievements-title">
            <div className="wrap">
              <SectionHead label={text('achievementsLabel')} note={text('achievementsNote')} />

              <div className="achievements__head">
                <SplitHeading
                  lines={
                    lines('achievementsHeading').length ? lines('achievementsHeading') : ['Proof,', 'not promises.']
                  }
                  italicLine={number('achievementsItalicLine', 1)}
                  id="achievements-title"
                />
                {text('achievementsNoteBody') ? (
                  <p className="achievements__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                    {text('achievementsNoteBody')}
                  </p>
                ) : null}
              </div>

              <ol className="achievements__grid">
                {achievements.map((item, index) => (
                  <li
                    className="ach"
                    key={item._id}
                    data-reveal
                    style={{ '--d': Math.min(index, 6) } as React.CSSProperties}
                  >
                    <div className={`ach__media${item.image ? '' : ' ach__media--glyph'}`}>
                      {item.image ? (
                        <SmartImage
                          src={item.image}
                          alt={item.alt || item.title}
                          width={900}
                          height={1125}
                        />
                      ) : (
                        <span className="ach__glyph" aria-hidden="true">
                          <svg className="icon">
                            <use href={`#i-${item.icon || 'star'}`} />
                          </svg>
                        </span>
                      )}
                    </div>

                    <div className="ach__body">
                      {item.year || item.category ? (
                        <p className="ach__meta">
                          {item.year ? <span className="ach__year">{item.year}</span> : null}
                          {item.category ? <span className="ach__cat">{item.category}</span> : null}
                        </p>
                      ) : null}
                      <h3 className="ach__title">{item.title}</h3>
                      {item.description ? <p className="ach__copy">{item.description}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        ) : null}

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
                  {site_.email ? (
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
                  ) : null}
                  <Link className="btn btn--outline" href="/#join">
                    <span>Contact & location</span>
                    <span className="btn__icon" aria-hidden="true">
                      <svg className="icon">
                        <use href="#i-arrow-up" />
                      </svg>
                    </span>
                  </Link>
                </div>
                {text('visitFine') ? <p className="about-cta__fine">{text('visitFine')}</p> : null}
              </div>
            </div>
          </div>
          <div className="about-cta__watermark" aria-hidden="true">
            ABOUT
          </div>
        </section>
      </main>
      <StructuredData
        data={structuredGraph([
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' }
          ]),
          webPageSchema({
            path: '/about',
            name: 'About GYMBOXX Reloaded',
            description: ABOUT_DESCRIPTION,
            type: 'AboutPage'
          })
        ])}
      />
    </SiteShell>
  );
}