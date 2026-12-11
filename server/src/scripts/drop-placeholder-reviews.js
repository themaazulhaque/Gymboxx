/* Remove the seeded placeholder reviews.

   The copy diet says a section shows something true or stays hidden. The seed
   ships five reviews whose text is literally "Placeholder quote" and whose role
   is "Placeholder member", so they are not reviews — they are layout fixtures.
   The site hides the reviews section until real, permissioned feedback arrives.

   Only records that still carry the seed's placeholder wording are removed. A
   genuine member review, however it was written, is never touched.

   Usage: node src/scripts/drop-placeholder-reviews.js  (from server/)
*/

import mongoose from 'mongoose';
import { Review } from '../models/Review.js';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gymboxx';
await mongoose.connect(uri);
console.log('[reviews] connected');

const found = await Review.find({}).lean();
const placeholders = found.filter(review => {
  const text = String(review.text || '');
  const role = String(review.role || '');
  const name = String(review.name || '');
  const date = String(review.date || '');
  return /^placeholder/i.test(text) || /placeholder/i.test(role) || /^member \d\d$/i.test(name) || /date to be added/i.test(date);
});

if (!placeholders.length) {
  console.log('[reviews] no placeholder reviews found — nothing to remove');
} else {
  for (const review of placeholders) {
    console.log(`[reviews] removing "${review.name}" (${review.role || 'no role'})`);
  }
  await Review.deleteMany({ _id: { $in: placeholders.map(r => r._id) } });
  console.log(`[reviews] removed ${placeholders.length} placeholder review(s)`);
}

const remaining = await Review.countDocuments();
console.log(`[reviews] ${remaining} review(s) remain in the database`);

await mongoose.disconnect();