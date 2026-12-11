/* ==========================================================================
   RE-CROP EXISTING MEDIA to the ratio of the slot it sits in.

   Photographs uploaded before the framing flow existed are the wrong shape
   for their slot, so the mosaic reads as a random collage. This script takes
   every published image in the database, crops it to the slot's ratio, writes
   the derivative into `uploads/`, and points the record at it — the original
   file is never touched, so the crop can always be redone.

   Usage: node src/scripts/crop-existing-media.js           (report only)
          node src/scripts/crop-existing-media.js --write   (apply)
   ========================================================================== */

import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';
import { GalleryItem } from '../models/GalleryItem.js';
import { EquipmentItem } from '../models/EquipmentItem.js';
import { SocialPost, resolveMedia } from '../models/SocialPost.js';
import { Review } from '../models/Review.js';
import { cropImage, safeName } from '../lib/media.js';
import { uploadRootDir } from '../middleware/upload.js';
import { normalizeCrop } from '../lib/slots.js';

const WRITE = process.argv.includes('--write');
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gymboxx';

await mongoose.connect(uri);
console.log(`[recrop] connected — ${WRITE ? 'WRITE MODE' : 'report only'}`);

/* The layout each collection renders into. Ratios are the desktop values from
   `main.css`; `object-fit: cover` carries the difference on smaller screens. */
const GALLERY_SLOTS = [3 / 2, 2 / 3, 3 / 2, 16 / 10, 2 / 3, 3 / 2, 3 / 1];
const GALLERY_STRIP = 5.2;
const EQUIPMENT_SLOTS = {
  floor: 16 / 10,
  dumbbells: 3 / 4,
  barbell: 4 / 3,
  bench: 4 / 3,
  kettlebell: 4 / 3,
  cardio: 16 / 10,
  cable: 16 / 10
};
const EQUIPMENT_ORDER = ['floor', 'dumbbells', 'barbell', 'bench', 'kettlebell', 'cardio', 'cable'];
const SOCIAL_IG = 9 / 16;
const SOCIAL_YT = 16 / 9;
const AVATAR = 1;

let changed = 0;
let alreadyRight = 0;
let failed = 0;

/**
 * Crops one stored file to a ratio and returns the new served path.
 * The source is read from `web/public` when it is a bundled asset, or from
 * the upload directory when it is already an upload.
 */
const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

async function reframe(source, ratio, label) {
  /* Locate the file on disk. Bundled assets live under `web/public`, uploads
     under the configured upload directory — both resolved from the repo root,
     because this script runs with `server/` as its working directory. */
  const candidates = source.startsWith('/uploads/')
    ? [path.join(uploadRootDir, source.replace(/^\/uploads\/?/, ''))]
    : [path.join(REPO_ROOT, 'web/public', source), path.join(REPO_ROOT, source.replace(/^\//, ''))];

  const diskPath = candidates.find(p => fs.existsSync(p));
  if (!diskPath) return { ok: false, reason: 'source file not found' };

  /* Read its real dimensions so the crop is centred on the actual frame. */
  const { default: sharp } = await import('sharp');
  const meta = await sharp(diskPath).metadata();
  const frame = { width: meta.width, height: meta.height };
  if (!frame.width || !frame.height) return { ok: false, reason: 'dimensions unreadable' };

  const current = frame.width / frame.height;
  if (Math.abs(current - ratio) < 0.01) {
    alreadyRight++;
    return { ok: true, unchanged: true, path: source, ratio: current };
  }

  const crop = normalizeCrop(null, ratio, frame);
  const outputName = safeName('image/jpeg', '.jpg');
  const outputPath = path.join(uploadRootDir, outputName);

  const result = await cropImage(diskPath, outputPath, { crop, frame, maxEdge: 1600 });
  if (!result.ok) {
    failed++;
    return { ok: false, reason: result.reason };
  }

  changed++;
  return { ok: true, path: `/uploads/${outputName}`, ratio: result.width / result.height, size: result.size };
}

/* ------------------------------------------------------------------ gallery */

const gallery = await GalleryItem.find().sort({ position: 1 }).lean();
console.log(`\n[recrop] gallery — ${gallery.length} item(s)`);

for (let i = 0; i < gallery.length; i++) {
  const item = gallery[i];
  const isStrip = i === gallery.length - 1;
  const ratio = isStrip ? GALLERY_STRIP : GALLERY_SLOTS[i % GALLERY_SLOTS.length];
  const slot = isStrip ? 'strip' : `slot-${GALLERY_SLOTS[i % GALLERY_SLOTS.length].toFixed(3)}`;
  const result = await reframe(item.image, ratio, item.caption || 'frame');

  const status = result.unchanged
    ? 'already correct'
    : result.ok
      ? `→ ${result.path}  (ratio ${result.ratio.toFixed(3)}, target ${ratio.toFixed(3)})`
      : `FAILED: ${result.reason}`;
  console.log(`  ${String(i + 1).padStart(2, '0')} ${slot.padEnd(9)} ${item.image}  ${status}`);

  if (result.ok && !result.unchanged && WRITE) {
    await GalleryItem.updateOne({ _id: item._id }, { $set: { image: result.path } });
  }
}

/* --------------------------------------------------------------- equipment */

const equipment = await EquipmentItem.find().sort({ position: 1 }).lean();
console.log(`\n[recrop] equipment — ${equipment.length} item(s)`);

for (let i = 0; i < equipment.length; i++) {
  const item = equipment[i];
  const key = EQUIPMENT_ORDER[i % EQUIPMENT_ORDER.length];
  const ratio = EQUIPMENT_SLOTS[key];
  const result = await reframe(item.image, ratio, item.title);

  const status = result.unchanged
    ? 'already correct'
    : result.ok
      ? `→ ${result.path}  (ratio ${result.ratio.toFixed(3)}, target ${ratio.toFixed(3)})`
      : `FAILED: ${result.reason}`;
  console.log(`  ${key.padEnd(11)} ${item.image}  ${status}`);

  if (result.ok && !result.unchanged && WRITE) {
    await EquipmentItem.updateOne({ _id: item._id }, { $set: { image: result.path } });
  }
}

/* ------------------------------------------------------------------ social */

const social = await SocialPost.find().sort({ position: 1 }).lean();
console.log(`\n[recrop] social — ${social.length} item(s)`);

for (const post of social) {
  const normalised = resolveMedia(post);
  const isVideo = post.mediaKind === 'video';
  const ratio = post.platform === 'instagram' ? SOCIAL_IG : SOCIAL_YT;
  const image = normalised.mediaImage || normalised.mediaCover;
  if (!image) {
    console.log(`  ${post.platform.padEnd(10)} ${post.index || '—'}  no still to crop`);
    continue;
  }

  const result = await reframe(image, ratio, post.title);
  const status = result.unchanged
    ? 'already correct'
    : result.ok
      ? `→ ${result.path}  (ratio ${result.ratio.toFixed(3)}, target ${ratio.toFixed(3)})`
      : `FAILED: ${result.reason}`;
  console.log(`  ${post.platform.padEnd(10)} ${String(post.index || '—').padEnd(3)} ${image}  ${status}`);

  if (result.ok && !result.unchanged && WRITE) {
    /* `image` / `cover` are the stored fields; `mediaImage` / `mediaCover` are
       derived read-only views produced by `resolveMedia`, so writing to them
       does nothing at all. */
    const fields = {};
    if (post.mediaKind === 'image' || !post.cover) fields.image = result.path;
    if (post.mediaKind !== 'image' || post.cover) fields.cover = result.path;
    await SocialPost.updateOne({ _id: post._id }, { $set: fields });
  }
}

/* ----------------------------------------------------------------- reviews */

const reviews = await Review.find().sort({ featured: -1, createdAt: -1 }).lean();
console.log(`\n[recrop] reviews — ${reviews.length} item(s)`);

for (const review of reviews) {
  if (!review.photo) continue;
  const result = await reframe(review.photo, AVATAR, review.name);
  const status = result.unchanged
    ? 'already correct'
    : result.ok
      ? `→ ${result.path}  (ratio ${result.ratio.toFixed(3)}, target 1.000)`
      : `FAILED: ${result.reason}`;
  console.log(`  ${(review.name || 'member').padEnd(16)} ${review.photo}  ${status}`);

  if (result.ok && !result.unchanged && WRITE) {
    await Review.updateOne({ _id: review._id }, { $set: { photo: result.path } });
  }
}

console.log(`\n[recrop] ${changed} cropped, ${alreadyRight} already correct, ${failed} failed`);
console.log(WRITE ? '[recrop] done' : '[recrop] report only — re-run with --write to apply');

await mongoose.disconnect();