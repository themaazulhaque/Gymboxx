/* ==========================================================================
   MEMBERSHIP CARDS SEED

   Adds three clearly marked SAMPLE cards when `membership.tiers` is empty.
   No real prices, promises or validity terms are invented. Edit or replace
   them in Admin → Membership before launch.

   Safe to run repeatedly. Existing non-empty tiers are left untouched.
   `--reset` replaces ONLY `data.membership.tiers`; nothing else is changed.

   Usage:
     npm run seed:membership
     npm run seed:membership -- --reset
   ========================================================================== */

import { connect, disconnect } from '../db/connect.js';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';

const reset = process.argv.includes('--reset') || process.argv.includes('--force');

const sampleBenefitsFor = label => [
  `SAMPLE benefit 1 for ${label} — replace`,
  `SAMPLE benefit 2 for ${label} — replace`,
  `SAMPLE benefit 3 for ${label} — replace`
];

export const MEMBERSHIP_CARDS_SEED = [
  {
    name: 'Sample Monthly',
    validity: 'SAMPLE validity — replace',
    price: 'SAMPLE price — replace',
    benefits: sampleBenefitsFor('Sample Monthly'),
    note: 'SAMPLE CARD — verify every term; replace with real monthly membership details.'
  },
  {
    name: 'Sample Quarterly',
    validity: 'SAMPLE validity — replace',
    price: 'SAMPLE price — replace',
    benefits: sampleBenefitsFor('Sample Quarterly'),
    note: 'SAMPLE CARD — verify every term; replace with real quarterly membership details.'
  },
  {
    name: 'Sample Annual',
    validity: 'SAMPLE validity — replace',
    price: 'SAMPLE price — replace',
    benefits: sampleBenefitsFor('Sample Annual'),
    note: 'SAMPLE CARD — verify every term; replace with real annual membership details.'
  }
];

try {
  await connect();
  console.log('[seed:membership] connected');

  const existing = await SiteContent.findOne({ key: 'main' }).lean();
  const current = Array.isArray(existing?.data?.membership?.tiers) ? existing.data.membership.tiers : [];

  if (current.length && !reset) {
    console.log(`[seed:membership] ${current.length} card(s) already exist — left untouched. Use --reset to replace only tiers.`);
  } else {
    await SiteContent.findOneAndUpdate(
      { key: 'main' },
      { $set: { 'data.membership.tiers': MEMBERSHIP_CARDS_SEED } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    console.log(`[seed:membership] wrote ${MEMBERSHIP_CARDS_SEED.length} SAMPLE membership cards.`);
  }

  const verify = await SiteContent.findOne({ key: 'main' }).lean();
  console.log(`[seed:membership] membership.tiers count = ${verify?.data?.membership?.tiers?.length || 0}`);
} finally {
  await disconnect();
}
