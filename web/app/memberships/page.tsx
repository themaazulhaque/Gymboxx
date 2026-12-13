import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteData } from '@/lib/api';
import SiteShell, { MEMBERSHIP_LINKS } from '@/components/site/SiteShell';
import { SectionHead, SplitHeading } from '@/components/site/Bits';
import StructuredData from '@/components/site/StructuredData';
import { structuredGraph, breadcrumbSchema, webPageSchema } from '@/lib/structuredData';
import { membershipMessage, whatsappHref } from '@/lib/whatsapp';

const DESCRIPTION =
  'Membership passes at GYMBOXX Reloaded in Okhla, New Delhi — what each pass includes and how to ask about joining.';

export const metadata: Metadata = {
  title: 'Membership Plans — Gym in Okhla, New Delhi',
  description: DESCRIPTION,
  alternates: { canonical: '/memberships' },
  openGraph: {
    title: 'Membership Plans — GYMBOXX Reloaded, Okhla',
    description: DESCRIPTION,
    url: '/memberships'
  }
  /* No `twitter` block: the layout's summary_large_image card is inherited. */
};

export const dynamic = 'force-dynamic';

/** The public membership page. Every pass, price and contact detail comes from
 *  the admin panel; nothing here is hardcoded. Empty values stay hidden. */
export default async function MembershipsPage() {
  const site = await getSiteData();
  const { content } = site;
  const copy = content.membership;
  const tiers = copy.tiers ?? [];

  const whatsapp = whatsappHref(content.site.whatsapp, copy.whatsappMessage);
  const phoneHref = content.site.phone ? `tel:${content.site.phone.replace(/[^\d+]/g, '')}` : '';

  /* Structured data from verified content only. */
  const graph = structuredGraph([
    breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Memberships', path: '/memberships' }
    ]),
    webPageSchema({ path: '/memberships', name: 'Membership Plans', description: DESCRIPTION })
  ]);

  return (
    <SiteShell
      offers={site.offers}
      content={content}
      links={MEMBERSHIP_LINKS}
      edgeLeft="GYMBOXX RELOADED — OKHLA"
      edgeRight="MEMBERSHIP — NEW DELHI"
    >
      <main id="main" tabIndex={-1}>
        {/* ------------------------------------------------------- intro */}
        <section className="section memberships-intro" id="top" aria-labelledby="memberships-title">
          <div className="wrap">
            <SectionHead label={copy.label} note={copy.note} />

            <div className="memberships-intro__grid">
              <div className="memberships-intro__lead">
                {/* The page's single H1. Styling is class-driven, so the level
                    change does not alter the design — it gives the page the one
                    H1 a document needs. */}
                <SplitHeading
                  lines={copy.heading}
                  italicLine={copy.italicLine}
                  className="h2 h2--xl"
                  id="memberships-title"
                  as="h1"
                />
                <p className="memberships-intro__copy" data-reveal style={{ '--d': 1 } as React.CSSProperties}>
                  {copy.copy}
                </p>

                <div className="memberships-intro__actions" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                  {whatsapp ? (
                    <a className="btn btn--lime" href={whatsapp} target="_blank" rel="noopener">
                      <span>Ask on WhatsApp</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                  {content.site.email ? (
                    <a
                      className="btn btn--outline"
                      href={`mailto:${content.site.email}?subject=GYMBOXX%20Reloaded%20—%20membership`}
                    >
                      <span>Email the gym</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                </div>

                {copy.fine ? <p className="memberships-intro__fine">{copy.fine}</p> : null}
              </div>

              <aside className="memberships-intro__side" data-reveal style={{ '--d': 2 } as React.CSSProperties}>
                <h2 className="memberships-intro__side-title">What every pass includes</h2>
                {copy.benefits.length ? (
                  <ul className="memberships-intro__benefits">
                    {copy.benefits.map((benefit, index) => (
                      <li key={benefit}>
                        <span>{String(index + 1).padStart(2, '0')}</span>
                        {benefit}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <dl className="memberships-intro__facts">
                  <div>
                    <dt>Floor</dt>
                    <dd>{content.site.location}</dd>
                  </div>
                  {content.site.hours ? (
                    <div>
                      <dt>Access</dt>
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
                  {content.site.phone ? (
                    <div>
                      <dt>Phone</dt>
                      <dd>
                        {phoneHref ? <a href={phoneHref}>{content.site.phone}</a> : content.site.phone}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </aside>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- passes */}
        <section className="section memberships-list" aria-labelledby="passes-title">
          <div className="wrap">
            <div className="memberships-list__head">
              <h2 className="h3" id="passes-title">
                Passes
              </h2>
              <p>{tiers.length ? `${tiers.length} ${tiers.length === 1 ? 'pass' : 'passes'} on the board` : 'On request'}</p>
            </div>

            {tiers.length ? (
              <ol className="memberships-grid">
                {tiers.map((tier, index) => {
                  const tierWhatsApp = whatsappHref(
                    content.site.whatsapp,
                    membershipMessage(copy.whatsappMessage, tier.name, {
                      validity: tier.validity,
                      price: tier.price
                    })
                  );

                  return (
                    <li
                      className="mcard"
                      key={`${tier.name}-${index}`}
                      data-reveal
                      style={{ '--d': Math.min(index, 5) } as React.CSSProperties}
                    >
                      <header className="mcard__head">
                        <span className="mcard__index">{String(index + 1).padStart(2, '0')}</span>
                        <div className="mcard__title">
                          <h3>{tier.name}</h3>
                          {tier.validity ? <p className="mcard__validity">{tier.validity}</p> : null}
                        </div>
                      </header>

                      <p className="mcard__price">{tier.price || 'Price on request'}</p>

                      {tier.benefits.length ? (
                        <ul className="mcard__benefits">
                          {tier.benefits.map(benefit => (
                            <li key={benefit}>{benefit}</li>
                          ))}
                        </ul>
                      ) : null}

                      {tier.note ? <p className="mcard__note">{tier.note}</p> : null}

                      {tierWhatsApp ? (
                        <a className="mcard__cta" href={tierWhatsApp} target="_blank" rel="noopener">
                          <span>Ask about {tier.name}</span>
                          <svg className="icon" aria-hidden="true">
                            <use href="#i-arrow" />
                          </svg>
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="memberships-empty">
                <p>
                  The pass list is being updated. Tell us what you are training for and we will walk you through the
                  current options.
                </p>
                <div className="memberships-empty__actions">
                  {whatsapp ? (
                    <a className="btn btn--lime" href={whatsapp} target="_blank" rel="noopener">
                      <span>Ask on WhatsApp</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                  {content.site.email ? (
                    <a className="btn btn--outline" href={`mailto:${content.site.email}?subject=GYMBOXX%20Reloaded%20—%20membership`}>
                      <span>Email the gym</span>
                      <span className="btn__icon" aria-hidden="true">
                        <svg className="icon">
                          <use href="#i-arrow" />
                        </svg>
                      </span>
                    </a>
                  ) : null}
                </div>
              </div>
            )}

            <div className="memberships-list__foot">
              <Link className="link" href="/#membership">
                <span>See the floor and the standard</span>
                <svg className="icon" aria-hidden="true">
                  <use href="#i-arrow-up" />
                </svg>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <StructuredData data={graph} />
    </SiteShell>
  );
}
