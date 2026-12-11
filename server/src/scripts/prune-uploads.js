/* ==========================================================================
   PRUNE UNREFERENCED UPLOADS.

   A failed crop, an abandoned framing window or a superseded re-crop leaves a
   file on disk that no record points at. Those files are served by Express but
   never requested, so they are dead weight in the upload directory.

   Only files under the upload directory are considered, and only files no
   document references are removed — a file still used by any record is kept.

   Usage: node src/scripts/prune-uploads.js           (report only)
          node src/scripts/prune-uploads.js --write   (apply)
   ========================================================================== */

import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';
import { GalleryItem } from '../models/GalleryItem.js';
import { EquipmentItem } from '../models/EquipmentItem.js';
import { SocialPost } from '../models/SocialPost.js';
import { Review } from '../models/Review.js';
import { SiteContent } from '../models/SiteContent.js';
import { uploadRootDir } from '../middleware/upload.js';

const WRITE = process.argv.includes('--write');
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gymboxx';

await mongoose.connect(uri);
console.log(`[prune] connected — ${WRITE ? 'WRITE MODE' : 'report only'}`);

/* Every served path the database points at, from every collection a media
   field lives in. Site content is searched textually because its screens hold
   several image paths in free-form strings. */
const [gallery, equipment, social, reviews, content] = await Promise.all([
  GalleryItem.find().lean(),
  EquipmentItem.find().lean(),
  SocialPost.find().lean(),
  Review.find().lean(),
  SiteContent.findOne({ key: 'main' }).lean()
]);

const referenced = new Set();
for (const item of gallery) referenced.add(item.image);
for (const item of equipment) referenced.add(item.image);
for (const post of social) {
  referenced.add(post.image);
  referenced.add(post.video);
  referenced.add(post.cover);
  referenced.add(post.thumb);
  referenced.add(post.preview);
}
for (const review of reviews) referenced.add(review.photo);

/* The content document is nested, so every string in it is scanned. */
if (content?.data) {
  const walk = value => {
    if (typeof value === 'string') {
      const match = value.match(/^\/(?:uploads|assets)\/[^\s"'<>]+$/);
      if (match) referenced.add(match[0]);
      return;
    }
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(content.data);
}

const onDisk = fs.readdirSync(uploadRootDir).filter(name => /\.(jpe?g|png|webp|gif|avif|mp4|webm|mov|m4v)$/i.test(name));
const orphaned = onDisk.filter(name => !referenced.has(`/uploads/${name}`));

console.log(`[prune] ${onDisk.length} file(s) on disk, ${referenced.size} path(s) referenced`);
console.log(`[prune] ${orphaned.length} orphaned file(s)`);

if (orphaned.length) {
  const total = orphaned.reduce((sum, name) => sum + fs.statSync(path.join(uploadRootDir, name)).size, 0);
  console.log(`[prune] reclaims ${(total / 1024 / 1024).toFixed(1)} MB`);
}

if (WRITE) {
  for (const name of orphaned) {
    fs.unlinkSync(path.join(uploadRootDir, name));
  }
  console.log(`[prune] removed ${orphaned.length} file(s)`);
} else {
  console.log('[prune] report only — re-run with --write to apply');
}

await mongoose.disconnect();