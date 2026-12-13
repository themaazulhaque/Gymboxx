import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteData } from '@/lib/api';
import SiteShell, { HOME_LINKS } from '@/components/site/SiteShell';
import Hero from '@/components/site/Hero';
import SmartImage from '@/components/site/SmartImage';
import TrainersCarousel from '@/components/site/TrainersCarousel';
import Gallery from '@/components/site/Gallery';
import Reviews, { AddReview } from '@/components/site/Reviews';
import { SocialGrid } from '@/components/site/Social';
import { MediaFigure, SectionHead, SplitHeading } from '@/components/site/Bits';
import MembershipModal from '@/components/site/MembershipModal';
import StructuredData from '@/components/site/StructuredData';
import { HOME_TITLE, HOME_DESCRIPTION } from '@/lib/seo';
import { structuredGraph, exerciseGymSchema, webSiteSchema, webPageSchema, type SiteFacts } from '@/lib/structuredData';

export const metadata: Metadata = {
  title: 'GYMBOXX Reloaded — Premium Gym in Okhla',
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { url: '/' }
};

/* Every page reads live from MongoDB through the API, so an edit in the admin
   panel is on the site as soon as the page is requested. */
export const dynamic = 'force-dynamic';

/* Editorial grid slots defined in main.css — each slot has its own aspect ratio
   and column span, so the mosaic layout survives whatever order the admin saves. */
const EQUIPMENT_SLOTS = ['floor', 'dumbbells', 'barbell', 'bench', 'kettlebell', 'cardio', 'cable'];

export default async function HomePage() {
  const site = await getSiteData();
  const { content, offers, trainers, gallery, social, equipment, reviews } = site;

  /* Show the trainers section with whatever data exists. Placeholders are
     flagged in the admin so the gym can replace them with real profiles
     before launch. The carousel handles empty slots gracefully. */
  const team = trainers;

  /* Structured data, built from the verified business record only. Anything
     the site does not state (hours, geo, price range, ratings, social
     profiles) is left out rather than guessed. */
  const facts: SiteFacts = {
    name: content.site.name,
    tagline: content.site.tagline,
    description: HOME_DESCRIPTION,
    address: content.site.address,
    phone: content.site.phone,
    location: content.site.location
  };
  const graph = structuredGraph([
    exerciseGymSchema(facts),
    webSiteSchema(facts),
    webPageSchema({ path: '/', name: HOME_TITLE, description: HOME_DESCRIPTION })
  ]);

  return (
    <SiteShell offers={offers} content={content} links={HOME_LINKS}>
      <main id="main" tabIndex={-1}>
        {/* ------------------------------------------------------- hero */}
        <Hero
          eyebrow={content.hero.eyebrow}
          titleLines={content.hero.titleLines}
          italicLine={content.hero.italicLine}
          sub={content.hero.sub}
          ctaPrimary={content.hero.ctaPrimary}
          ctaSecondary={content.hero.ctaSecondary}
          video={content.hero.video}
          poster={content.hero.poster}
          filmTag={content.hero.filmTag}
          location={content.site.location}
        />

        {/* -------------------------------------------------- 01 premise */}
        <section className="section intro" id="about" aria-labelledby="about-title">
          <div className="wrap">
            <SectionHead label={content.premise.label} note={content.premise.note} />

            <div className="intro__grid">
              <div className="intro__title">
                <SplitHeading lines={content.premise.heading} italicLine={content.premise.italicLine} id="about-title" />
              </div>

              <div className="intro__side">
                <div className="intro__copy" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  <p className="lead">{content.premise.lead}</p>
                  <p>{content.premise.body}</p>
                  <p className="intro__mark">
                    <span>Reloaded / 01</span>
                    <span className="rule" aria-hidden="true" />
                  </p>
                </div>

                <MediaFigure number="01" label="Ahsan Khan" delay={2}>
                  {/* The founder clip. It is silent, loops and shows no
                      controls: it is the frame the section has always carried,
                      now moving. The still it replaced stays as the poster, so
                      the first paint is unchanged. */}
                  <video
                    className="founder-video"
                    src="/assets/video/founder_video.mp4"
                    poster="/assets/img/intro-frame.jpg"
                    aria-label="Ahsan Khan, founder of GYMBOXX Reloaded, on the gym floor"
                    muted
                    loop
                    playsInline
                    autoPlay
                    preload="metadata"
                  />
                </MediaFigure>
              </div>
            </div>

            <div className="principles">
              {content.premise.principles.map((principle, index) => (
                <article className="principle" data-reveal key={principle.title} style={{ '--d': index } as React.CSSProperties}>
                  <span className="principle__num">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{principle.title}</h3>
                    <p>{principle.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------- 02 training */}
        <section className="section training" id="training" aria-labelledby="training-title">
          <div className="wrap">
            <SectionHead label={content.training.label} note={content.training.note} />

            <div className="training__head">
              <SplitHeading lines={content.training.heading} italicLine={content.training.italicLine} id="training-title" />
              <p className="training__intro" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                {content.training.intro}
              </p>
            </div>

            <div className="training__body">
              <MediaFigure
                number="02"
                label="Film still / The floor"
                className="training__media"
                badge="GYMBOXX / OKHLA"
              >
                <SmartImage
                  src="/assets/img/training-still.png"
                  alt="Athlete in a white shirt training in a dimly lit gym."
                  width={527}
                  height={612}
                />
              </MediaFigure>

              <ol className="training__list">
                {content.training.items.map((item, index) => (
                  <li className="train-row" data-reveal key={item.title} style={{ '--d': index } as React.CSSProperties}>
                    <span className="train-row__num">{String(index + 1).padStart(2, '0')}</span>
                    <div className="train-row__main">
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                    <span className="train-row__meta">{item.meta}</span>
                    <span className="train-row__plus" aria-hidden="true">
                      <svg className="icon">
                        <use href="#i-plus" />
                      </svg>
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="training__foot" data-reveal>
              <p>{content.training.foot}</p>
              <Link className="link" href="/#join">
                <span>{content.training.footLink}</span>
                <svg className="icon" aria-hidden="true">
                  <use href="#i-arrow" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------- 03 equipment */}
        {equipment.length ? (
          <section className="section equipment" id="equipment" aria-labelledby="equipment-title">
            <div className="wrap">
              <SectionHead label={content.equipment.label} note={content.equipment.note} />

              <div className="equipment__head">
                <SplitHeading lines={content.equipment.heading} italicLine={content.equipment.italicLine} id="equipment-title" />
                {content.equipment.noteBody ? (
                  <p className="equipment__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                    {content.equipment.noteBody}
                  </p>
                ) : null}
              </div>

              <div className="equipment__grid">
                {equipment.map((item, index) => (
                  <figure
                    className={`eq eq--${EQUIPMENT_SLOTS[index % EQUIPMENT_SLOTS.length]}`}
                    data-reveal
                    key={item._id}
                    /* Every equipment plate is shown at the exact shape it was
                       cropped to, so the framing the administrator chose is the
                       framing the page shows. */
                    style={
                      {
                        '--d': index % 2,
                        aspectRatio: item.ratio ? String(item.ratio) : undefined
                      } as React.CSSProperties
                    }
                  >
                    <span className="media" data-parallax>
                      <SmartImage src={item.image} alt={item.alt} width={1600} height={1067} />
                    </span>
                    <figcaption className="eq__cap">
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <strong>{item.title}</strong>
                      <em>{item.subtitle}</em>
                    </figcaption>
                  </figure>
                ))}
              </div>

              {content.equipment.fine ? (
                <p className="equipment__fine" data-reveal>
                  {content.equipment.fine}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* ------------------------------------------------- 04 trainers */}
        {team.length ? (
          <section className="section trainers" id="trainers" aria-labelledby="trainers-title">
            <div className="wrap">
              <SectionHead label={content.trainers.label} note={content.trainers.note} />

              <div className="trainers__head">
                <SplitHeading lines={content.trainers.heading} italicLine={content.trainers.italicLine} id="trainers-title" />
                <p className="trainers__intro" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {content.trainers.intro}
                </p>
              </div>

              <TrainersCarousel trainers={team} intro={content.trainers.hint} />
            </div>
          </section>
        ) : null}

        {/* -------------------------------------------------- 05 gallery */}
        {gallery.length ? (
          <section className="section gallery" id="gallery" aria-labelledby="gallery-title">
            <div className="wrap">
              <SectionHead label={content.gallery.label} note={content.gallery.note} />

              <div className="gallery__head">
                <SplitHeading lines={content.gallery.heading} italicLine={content.gallery.italicLine} id="gallery-title" />
                <p className="gallery__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {content.gallery.noteBody}
                </p>
              </div>

              <Gallery
                items={gallery}
                tileNumber={content.gallery.tileNumber}
                tileLines={content.gallery.tileLines}
                tileFoot={content.gallery.tileFoot}
              />

              {content.gallery.fine ? (
                <p className="gallery__fine" data-reveal>
                  {content.gallery.fine}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* -------------------------------------------------- 06 reviews */}
        <section className="section reviews" id="reviews" aria-labelledby="reviews-title">
          <div className="wrap">
            <SectionHead label={content.reviews.label} note={content.reviews.note} />

            <div className="reviews__grid">
              <div className="reviews__intro">
                <SplitHeading lines={content.reviews.heading} italicLine={content.reviews.italicLine} id="reviews-title" />
                <div className="reviews__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {content.reviews.noteBody ? (
                    <p dangerouslySetInnerHTML={{ __html: content.reviews.noteBody }} />
                  ) : null}
                  {content.reviews.noteBody2 ? (
                    <p dangerouslySetInnerHTML={{ __html: content.reviews.noteBody2 }} />
                  ) : null}
                </div>
                <svg className="reviews__asterisk" aria-hidden="true" viewBox="0 0 24 24">
                  <use href="#i-asterisk" />
                </svg>
              </div>

              <div className="reviews__body">
                <Reviews reviews={reviews} />
                <AddReview />
              </div>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- 07 social */}
        {social.instagram.length || social.youtube.length || content.site.instagram || content.site.youtube ? (
          <section className="section social" id="social" aria-labelledby="social-title">
            <div className="wrap">
              <SectionHead label={content.social.label} note={content.social.note} />

              <div className="social__head">
                <SplitHeading lines={content.social.heading} italicLine={content.social.italicLine} id="social-title" />
                {content.social.noteBody ? (
                  <p className="social__note" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                    {content.social.noteBody}
                  </p>
                ) : null}
              </div>

              <div className="social__body">
                {social.instagram.length ? (
                  <section className="channel channel--ig" aria-labelledby="channel-ig">
                    <div className="channel__head">
                      <span className="channel__icon">
                        <svg className="icon" aria-hidden="true">
                          <use href="#i-instagram" />
                        </svg>
                      </span>
                      <h3 id="channel-ig">
                        Instagram <span>/ Reels</span>
                      </h3>
                      <span className="channel__count">{String(social.instagram.length).padStart(2, '0')}</span>
                    </div>
                    <SocialGrid items={social.instagram} />
                  </section>
                ) : null}

                {social.youtube.length ? (
                  <section className="channel channel--yt" aria-labelledby="channel-yt">
                    <div className="channel__head">
                      <span className="channel__icon">
                        <svg className="icon" aria-hidden="true">
                          <use href="#i-youtube" />
                        </svg>
                      </span>
                      <h3 id="channel-yt">
                        YouTube <span>/ Films</span>
                      </h3>
                      <span className="channel__count">{String(social.youtube.length).padStart(2, '0')}</span>
                    </div>
                    <SocialGrid items={social.youtube} />
                  </section>
                ) : null}
              </div>

              {content.social.foot ? (
                <p className="social__fine" data-reveal>
                  {content.social.foot}
                </p>
              ) : null}

              {content.site.instagram || content.site.youtube ? (
                <div className="social__links" data-reveal>
                  <span className="social__links-label">Follow the room</span>
                  {content.site.instagram ? (
                    <a className="social__follow" href={content.site.instagram} target="_blank" rel="noopener">
                      <svg className="icon" aria-hidden="true">
                        <use href="#i-instagram" />
                      </svg>
                      <span>Instagram</span>
                      {content.site.instagramHandle ? <em>{content.site.instagramHandle}</em> : null}
                      <svg className="icon social__follow-arrow" aria-hidden="true">
                        <use href="#i-arrow" />
                      </svg>
                    </a>
                  ) : null}
                  {content.site.youtube ? (
                    <a className="social__follow" href={content.site.youtube} target="_blank" rel="noopener">
                      <svg className="icon" aria-hidden="true">
                        <use href="#i-youtube" />
                      </svg>
                      <span>YouTube</span>
                      <em>Channel</em>
                      <svg className="icon social__follow-arrow" aria-hidden="true">
                        <use href="#i-arrow" />
                      </svg>
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* ---------------------------------------------- 08 membership */}
        <section className="section membership" id="membership" aria-labelledby="membership-title">
          <div className="wrap">
            <SectionHead label={content.membership.label} note={content.membership.note} />

            <div className="membership__grid">
              <div className="membership__lead">
                <SplitHeading lines={content.membership.heading} italicLine={content.membership.italicLine} id="membership-title" />
                <p className="membership__copy" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {content.membership.copy}
                </p>

                <div className="membership__actions" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                  <MembershipModal
                    tiers={content.membership.tiers ?? []}
                    gymEmail={content.site.email}
                    label={content.membership.ctaPrimary}
                    whatsappNumber={content.site.whatsapp}
                    whatsappMessage={content.membership.whatsappMessage}
                  />
                  {content.site.email ? (
                    <a
                      className="btn btn--ghost"
                      href={`mailto:${content.site.email}?subject=GYMBOXX%20Reloaded%20—%20trial%20session`}
                    >
                      <span>{content.membership.ctaSecondary}</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                </div>

                {/* The public membership page carries the full pass list, the
                    prices the administrator has configured and the WhatsApp
                    enquiry for each one. */}
                <Link className="link membership__link" href="/memberships">
                  <span>Membership details</span>
                  <svg className="icon" aria-hidden="true">
                    <use href="#i-arrow" />
                  </svg>
                </Link>
                <ul className="membership__benefits" data-reveal style={{ '--d': 3 } as React.CSSProperties}>
                  {content.membership.benefits.map((benefit, index) => (
                    <li key={benefit}>
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      {benefit}
                    </li>
                  ))}
                </ul>

                {content.membership.fine ? (
                  <p className="membership__fine">{content.membership.fine}</p>
                ) : null}
              </div>

              <div className="membership__visual" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                <div className="pass" role="img" aria-label="GYMBOXX Reloaded membership card">
                  <span className="pass__slot" aria-hidden="true" />
                  <div className="pass__top">
                    <span className="pass__brand">
                      GYMBO<span>XX</span>
                    </span>
                    <span className="pass__type">Member pass</span>
                  </div>
                  <div className="pass__body">
                    <span className="pass__label">Access</span>
                    <span className="pass__name">All areas</span>
                    <div className="pass__rows">
                      <div>
                        <span>Floor</span>
                        <strong>{content.site.location}</strong>
                      </div>
                      <div>
                        <span>Membership</span>
                        <strong>On request</strong>
                      </div>
                    </div>
                  </div>
                  <div className="pass__foot">
                    <span className="pass__stripe" aria-hidden="true" />
                    <span className="pass__serial">RLD / 0001</span>
                  </div>
                  <svg className="pass__qr" viewBox="0 0 84 84" aria-hidden="true" shapeRendering="crispEdges">
                    <rect width="84" height="84" fill="#07141d" />
                    <g fill="#f0ede4">
                      <path d="M6 6h18v18H6zm3 3v12h12V9zM60 6h18v18H60zm3 3v12h12V9zM6 60h18v18H6zm3 3v12h12V63z" />
                      <path d="M30 6h6v6h-6zM42 6h12v3H42zM30 18h3v12h-3zM39 15h3v3h-3zM33 27h12v3H33zM45 21h6v3h-6zM48 27h3v6h-3zM30 36h3v3h-3zM36 33h9v3h-9zM39 39h3v9h-3zM45 36h3v6h-3zM51 36h9v3h-9zM57 30h3v3h-3zM63 30h12v3H63zM75 27h3v9h-3zM60 39h6v3h-6zM69 39h3v6h-3zM30 48h6v3h-6zM39 51h9v3h-9zM33 57h3v9h-3zM39 60h3v3h-3zM45 45h3v12h-3zM51 42h6v3h-6zM54 48h3v6h-3zM60 45h3v9h-3zM66 48h9v3h-9zM69 54h3v3h-3zM75 45h3v6h-3zM30 69h3v9h-3zM36 66h9v3h-9zM36 72h3v6h-3zM45 66h3v6h-3zM51 63h3v12h-3zM57 66h3v3h-3zM60 72h9v3h-9zM72 63h6v6h-6zM72 72h3v6h-3zM78 69h3v9h-3z" />
                    </g>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------- 09 join */}
        <section className="section join" id="join" aria-labelledby="join-title">
          <div className="wrap">
            <SectionHead label={content.join.label} note={content.join.note} />

            <div className="join__grid">
              <div className="join__lead">
                <SplitHeading
                  lines={content.join.heading}
                  italicLine={content.join.italicLine}
                  className="h2 h2--xl"
                  id="join-title"
                />
                <p data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {content.join.copy}
                </p>
                <div className="join__actions" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                  {content.site.email ? (
                    <a
                      className="btn btn--ink"
                      href={`mailto:${content.site.email}?subject=GYMBOXX%20Reloaded%20—%20membership%20enquiry`}
                    >
                      <span>{content.join.ctaPrimary}</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                  {content.site.mapUrl ? (
                    <a className="btn btn--outline" href={content.site.mapUrl} target="_blank" rel="noopener">
                      <span>{content.join.ctaSecondary}</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                </div>
              </div>

              <aside className="join__card" data-reveal style={{ '--d': 1 } as React.CSSProperties} aria-label="Contact and location details">
                <div className="join__stamp" aria-hidden="true">
                  <svg viewBox="0 0 160 160">
                    <defs>
                      <path id="stampPath" d="M80 14a66 66 0 1 1 0 132 66 66 0 1 1 0-132" />
                    </defs>
                    <text>
                      <textPath href="#stampPath">GYMBOXX RELOADED · OKHLA · </textPath>
                    </text>
                  </svg>
                  <svg className="icon join__stamp-arrow" aria-hidden="true">
                    <use href="#i-arrow" />
                  </svg>
                </div>
                <dl className="join__details">
                  {content.site.email ? (
                    <div>
                      <dt>Email</dt>
                      <dd>
                        <a href={`mailto:${content.site.email}`}>{content.site.email}</a>
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>Location</dt>
                    <dd>
                      {content.site.location}
                      {content.site.address ? (
                        <>
                          <br />
                          <span>{content.site.address}</span>
                        </>
                      ) : null}
                    </dd>
                  </div>
                  {content.site.hours || content.site.hoursNote ? (
                    <div>
                      <dt>Hours</dt>
                      <dd>
                        {content.site.hours}
                        {content.site.hoursNote ? (
                          <>
                            <br />
                            <span>{content.site.hoursNote}</span>
                          </>
                        ) : null}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </aside>
            </div>

            {content.join.fineprint ? (
              <p className="join__fineprint" data-reveal>
                {content.join.fineprint}
              </p>
            ) : null}
          </div>
          <svg
            className="join__watermark"
            viewBox="0 0 1000 170"
            aria-hidden="true"
            focusable="false"
          >
            <text x="0" y="150" textLength="1000" lengthAdjust="spacingAndGlyphs" vectorEffect="non-scaling-stroke">
              GYMBOXX
            </text>
          </svg>
        </section>
      </main>
      <StructuredData data={graph} />
    </SiteShell>
  );
}
