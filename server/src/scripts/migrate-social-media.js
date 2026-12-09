/* ==========================================================================
   SOCIAL MEDIA SOURCE MIGRATION

   Before media sources existed, a social card was a `thumb` photograph plus an
   optional `preview` clip, with an external link in `url`. That shape still
   renders, so nothing here has to change for the site to keep working — but
   every record gains the explicit `mediaType` that the new admin form writes,
   so old and new entries describe themselves the same way.

   What it does, per record, only when `mediaType` is not already set:

     has a preview clip          → video    (video = preview, cover = thumb)
     has a thumbnail, no clip    → image    (image = thumb)
     has an Instagram post/reel  → instagram

   What it never does:
     - delete a field
     - overwrite a value that already exists
     - touch a record that already has a media type
     - remove, reorder or recreate a record

   It is safe to run repeatedly.

   Usage:  npm run migrate:social-media           (dry run by default)
           npm run migrate:social-media -- --apply
   ========================================================================== */

import { connect, disconnect } from '../db/connect.js';
import { SocialPost, SOCIAL_MEDIA_TYPES } from '../models/SocialPost.js';

const apply = process.argv.includes('--apply');

const isInstagramUrl = value =>
  typeof value === 'string' &&
  /^https?:\/\/(www\.|m\.)?instagram\.com\/(reel|p|tv)\/[^/\s]+/i.test(value.trim());

/** The media source a legacy record implies. */
const inferMediaType = doc => {
  if (doc.preview) return 'video';
  if (doc.image || doc.thumb) return 'image';
  if (isInstagramUrl(doc.url)) return 'instagram';
  return null;
};

/** The canonical fields for that media source, filled from what already exists. */
const canonicalFieldsFor = (doc, mediaType) => {
  switch (mediaType) {
    case 'image':
      return { image: doc.image || doc.thumb || '' };
    case 'video':
      return {
        video: doc.video || doc.preview || '',
        cover: doc.cover || doc.thumb || doc.image || '',
        image: doc.image || doc.thumb || ''
      };
    case 'instagram':
      return { image: doc.image || doc.thumb || '' };
    default:
      return {};
  }
};

async function migrate() {
  await connect();
  const posts = await SocialPost.find().sort({ platform: 1, position: 1 });

  let changed = 0;
  let skipped = 0;

  console.log(`social posts in the database: ${posts.length}\n`);

  for (const post of posts) {
    const label = post.title || post.index || post._id.toString();

    /* A record that already declares its media source is left exactly as it is. */
    if (post.mediaType) {
      skipped += 1;
      console.log(`  =  ${post.platform}/${label} — already ${post.mediaType}`);
      continue;
    }

    const mediaType = inferMediaType(post);
    if (!mediaType) {
      console.log(`  –  ${post.platform}/${label} — nothing to infer, left as a legacy record`);
      continue;
    }

    const fields = canonicalFieldsFor(post, mediaType);
    /* Only set a field that is genuinely empty, so an existing value always wins. */
    const patch = {};
    for (const [key, value] of Object.entries(fields)) {
      if (!post[key] && value) patch[key] = value;
    }
    patch.mediaType = mediaType;

    console.log(
      `  ${apply ? '→' : '·'}  ${post.platform}/${label} → ${mediaType}` +
        (Object.keys(patch).length > 1 ? `  (${Object.keys(patch).filter(k => k !== 'mediaType').join(', ')})` : '')
    );

    if (apply) {
      post.set(patch);
      await post.save();
    }
    changed += 1;
  }

  console.log(
    `\n${apply ? 'applied' : 'planned'}: ${changed} ${changed === 1 ? 'record' : 'records'}, ` +
      `${skipped} already explicit, ${posts.length - changed - skipped} left alone.`
  );

  if (!apply) {
    console.log('Dry run — nothing was written. Re-run with --apply to save.');
  }

  await disconnect();
}

migrate().catch(async error => {
  console.error('[migrate] failed:', error);
  await disconnect();
  process.exit(1);
});