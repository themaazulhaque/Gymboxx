/* Renumber Gallery `position` values to contiguous integers (0..N-1).
   Preserve current `position → createdAt → _id` ordering and every other field.
   Existing duplicates are ordered by `createdAt`, then `_id`; no captions,
   images, publication flags, or other data are changed.

   Safe to run repeatedly.
   Usage: npm run migrate:gallery-order [-- --dry-run]
*/

import { connect, disconnect } from '../db/connect.js';
import { GalleryItem } from '../models/GalleryItem.js';

const dryRun = process.argv.includes('--dry-run');

const orderValue = value => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : Number.MAX_SAFE_INTEGER;
};
const timeValue = value => {
  const numeric = new Date(value || 0).getTime();
  return Number.isFinite(numeric) ? numeric : 0;
};

try {
  await connect();
  const items = await GalleryItem.find().lean();
  items.sort((a, b) =>
    orderValue(a.position) - orderValue(b.position) ||
    timeValue(a.createdAt) - timeValue(b.createdAt) ||
    String(a._id).localeCompare(String(b._id))
  );

  let changed = 0;
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (Number(item.position) === index) continue;
    changed += 1;
    console.log(`[gallery-order] ${item._id}: ${String(item.position)} → ${index}`);
    if (!dryRun) await GalleryItem.updateOne({ _id: item._id }, { $set: { position: index } });
  }

  console.log(`[gallery-order] ${items.length} item(s); ${changed} ${dryRun ? 'would change' : 'changed'}; contiguous order ready.`);
} finally {
  await disconnect();
}
