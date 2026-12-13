/* ---------------------------------------------------------------------------
   Structured data (schema.org JSON-LD).

   Everything here is built from values that already exist on the site — the
   business record from MongoDB and the page that is being rendered. Nothing is
   invented: if a fact is not present (opening hours, geo coordinates, a price
   range, social profiles, ratings) it is simply left out, and the gap is
   recorded in docs/SEO/STRUCTURED_DATA.md rather than filled with a guess.

   One page emits one `@graph`, so there is never a duplicate or conflicting
   node for the same entity.
   --------------------------------------------------------------------------- */

import { absoluteUrl } from './seo';

/** The verified business record, as it is stored and rendered on the site. */
export type SiteFacts = {
  name: string;
  tagline?: string;
  description?: string;
  /** Full street address, exactly as stored. */
  address?: string;
  /** Phone number, exactly as stored. */
  phone?: string;
  /** Verified `Gym in Okhla, New Delhi`-style location string. */
  location?: string;
};

/** The Indian country code, and the pin code out of the verified address. */
const COUNTRY = 'IN';
const pinCode = (address = '') => address.match(/\b(\d{6})\b/)?.[1] ?? '';

/**
 * The gym as an `ExerciseGym` (a `SportsActivityLocation`, which is a
 * `LocalBusiness`, which is an `Organization`).
 *
 * Deliberately absent until the site records them: `openingHoursSpecification`,
 * `geo`, `priceRange`, `aggregateRating`, `review` and `sameAs`.
 */
export function exerciseGymSchema(facts: SiteFacts) {
  const node: Record<string, unknown> = {
    '@type': 'ExerciseGym',
    '@id': absoluteUrl('/#gym'),
    name: facts.name,
    url: absoluteUrl('/')
  };

  if (facts.description) node.description = facts.description;
  if (facts.tagline) node.slogan = facts.tagline;

  node.logo = {
    '@type': 'ImageObject',
    url: absoluteUrl('/assets/icons/icon-512.png')
  };
  node.image = absoluteUrl('/assets/icons/icon-512.png');

  if (facts.phone) node.telephone = facts.phone;
  if (facts.address) {
    const postal = pinCode(facts.address);
    node.address = {
      '@type': 'PostalAddress',
      /* The complete, verified address is kept verbatim; the locality and
         region are the values the site itself states. */
      streetAddress: facts.address,
      addressLocality: facts.location || '',
      addressRegion: 'Delhi',
      ...(postal ? { postalCode: postal } : {}),
      addressCountry: COUNTRY
    };
  }
  if (facts.location) node.areaServed = facts.location;

  return node;
}

/** The site itself: one WebSite node, referenced by every page. */
export function webSiteSchema(facts: SiteFacts) {
  return {
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    name: facts.name,
    url: absoluteUrl('/'),
    inLanguage: 'en-IN',
    publisher: { '@id': absoluteUrl('/#gym') }
  };
}

/** The page being rendered. `path` is the page's own canonical path. */
export function webPageSchema({
  path,
  name,
  description,
  type = 'WebPage'
}: {
  path: string;
  name: string;
  description?: string;
  type?: 'WebPage' | 'AboutPage' | 'CollectionPage';
}) {
  const url = absoluteUrl(path);
  return {
    '@type': type,
    '@id': `${url}#webpage`,
    url,
    name,
    ...(description ? { description } : {}),
    isPartOf: { '@id': absoluteUrl('/#website') },
    about: { '@id': absoluteUrl('/#gym') },
    inLanguage: 'en-IN'
  };
}

export type Crumb = { name: string; path: string };

/** BreadcrumbList, using the site's real internal links only. */
export function breadcrumbSchema(crumbs: Crumb[]) {
  return {
    '@type': 'BreadcrumbList',
    '@id': absoluteUrl('/#breadcrumb'),
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path)
    }))
  };
}

/** One graph per page, so a crawl never sees conflicting duplicates. */
export function structuredGraph(nodes: Array<Record<string, unknown>>) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}