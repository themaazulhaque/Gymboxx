/* Removes uploaded files that no record refers to. The check is against every
   collection that can carry an upload path, so a file still in use is never
   touched. */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, disconnect } from '../src/db/connect.js';
import { SocialPost } from '../src/models/SocialPost.js';

void SocialPost;

await connect();

const referenced = new Set();

/* Every string value that can hold an upload path, searched one level deep. */
const add = value => {
  if (typeof value === 'string' && value.startsWith('/uploads/')) {
    referenced.add(path.basename(value));
  }
};

const scan = doc => {
  for (const value of Object.values(doc || {})) {
    add(value);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const nested of Object.values(value)) add(nested);
    }
  }
};

for (const model of [
  (await import('../src/models/SocialPost.js')).SocialPost,
  (await import('../src/models/Trainer.js')).Trainer,
  (await import('../src/models/GalleryItem.js')).GalleryItem,
  (await import('../src/models/EquipmentItem.js')).EquipmentItem,
  (await import('../src/models/Testimonial.js')).Testimonial,
  (await import('../src/models/Offer.js')).Offer,
  (await import('../src/models/Review.js')).Review
]) {
  for (const doc of await model.find().lean()) scan(doc);
}

/* Content copy can hold an image path too. */
const { SiteContent } = await import('../src/models/SiteContent.js');
const content = await SiteContent.findOne({ key: 'main' }).lean();
scan(content?.data);

/* Resolved from the script's own location, so it works from any cwd. */
const serverRoot = fileURLToPath(new URL('..', import.meta.url));
const uploadDir = path.resolve(serverRoot, (await import('../src/config/env.js')).default.uploadDir);
const files = fs
  .readdirSync(uploadDir)
  .filter(name => /\.(jpg|jpeg|png|webp|avif|gif|heic|heif|mp4|mov|m4v|webm)$/i.test(name));

let removed = 0;
let kept = 0;

for (const name of files) {
  if (referenced.has(name)) {
    kept += 1;
    continue;
  }
  fs.unlinkSync(path.join(uploadDir, name));
  console.log(`removed unreferenced file: ${name}`);
  removed += 1;
}

console.log(`\n${removed} removed, ${kept} still in use.`);

await disconnect();