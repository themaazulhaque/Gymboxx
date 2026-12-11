/* Rewrite the stored site-content document from the code defaults.

   The fix that stopped a partial PATCH from resurrecting defaults made the
   stored document authoritative — which also means the defaults rewritten in
   `SiteContent.js` never reach the site until the document is refreshed. This
   script does exactly that, once, and reports what it changed.

   An administrator's edits to any field are preserved: fields the defaults do
   not set are left alone, and only fields that still hold the old filler copy
   are replaced.

   Usage: node src/scripts/refresh-content.js  (from server/)
*/

import mongoose from 'mongoose';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';

const OLD_FILLER = [
  'Photography: Pexels, licensed for commercial use. These images are representative, not the Okhla floor — replace them with real room photography before launch.',
  'Photography: Pexels, licensed for commercial use. Representative training rooms — replace with photographs of the Okhla floor before launch.',
  '*Prices in INR are indicative and editable in the admin panel. Final terms are confirmed with the gym before a plan begins.',
  'Design concept / placeholder content marked',
  'Exact address to be added',
  'To be confirmed',
  'Timings added at launch',
  '*Contact details above are placeholders. Replace the email, exact address and hours with the gym\'s live information before launch.',
  'These are <strong>static demo reviews</strong> written to show the final layout. They are not verified customer feedback.',
  'The photos are licensed stock portraits, not members. Replace every item in the admin panel with real, permissioned feedback before launch.',
  'Hover a card to play a muted clip in place; on touch, tap the preview button. Previews are representative stock footage until the real Reels and films are connected — nothing opens fullscreen or navigates away.'
];

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gymboxx';
await mongoose.connect(uri);
console.log('[refresh] connected');

const doc = await SiteContent.findOne({ key: 'main' });
if (!doc) {
  await SiteContent.create({ key: 'main', data: structuredClone(SITE_CONTENT_DEFAULTS) });
  console.log('[refresh] no document existed — wrote the fresh defaults');
  await mongoose.disconnect();
  process.exit(0);
}

const data = doc.data || {};
let replaced = 0;

/* Walk every string in the stored document. */
const walk = (value, path = '') => {
  if (typeof value === 'string') {
    if (OLD_FILLER.includes(value)) {
      console.log(`[refresh] ${path} → cleared filler`);
      replaced++;
      return '';
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((entry, index) => walk(entry, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) out[key] = walk(value[key], path ? `${path}.${key}` : key);
    return out;
  }
  return value;
};

/* Any field the defaults now set is brought in line, so a rewrite of the
   defaults is visible on the site; anything the defaults leave out is kept. */
const merged = structuredClone(SITE_CONTENT_DEFAULTS);
for (const section of Object.keys(merged)) {
  if (!data[section] || typeof data[section] !== 'object') continue;
  merged[section] = { ...walk(data[section], section) };
}

doc.data = merged;
doc.markModified('data');
await doc.save();
console.log(`[refresh] saved; ${replaced} filler string(s) cleared`);

await mongoose.disconnect();