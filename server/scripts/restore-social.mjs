/* Restores the social post that the QA cleanup probe accidentally removed, to
   exactly the values the seed script creates — nothing is invented, and the
   QA test records are removed. */

import { connect, disconnect } from '../src/db/connect.js';
import { SocialPost } from '../src/models/SocialPost.js';

await connect();

/* ------------------------------------------------------ remove QA records */

const qa = await SocialPost.find({ title: { $regex: /^QA / } });
for (const record of qa) {
  await record.deleteOne();
  console.log(`removed QA record: ${record.title}`);
}

/* ---------------------------------------------------- restore the deleted */

/* This is byte-for-byte the fourth entry of SOCIAL in `src/scripts/seed.js`. */
const RESTORED = {
  platform: 'youtube',
  index: '02',
  title: 'Strength, without the theatre.',
  caption: 'YouTube Film · 02',
  mediaType: 'video',
  image: '/assets/img/social-yt-02.jpg',
  video: '/assets/video/preview-wide.mp4',
  cover: '/assets/img/social-yt-02.jpg',
  thumb: '/assets/img/social-yt-02.jpg',
  preview: '/assets/video/preview-wide.mp4',
  url: '',
  embed: '',
  tone: 'lime',
  position: 3,
  published: true
};

const existing = await SocialPost.findOne({ title: RESTORED.title });
if (existing) {
  console.log('already present, left alone');
} else {
  await SocialPost.create(RESTORED);
  console.log(`restored: ${RESTORED.title}`);
}

/* ------------------------------------------------------------ final state */

const all = await SocialPost.find().sort({ platform: 1, position: 1 });
console.log(`\nsocial posts: ${all.length}`);
for (const post of all) {
  console.log(
    `  ${post.platform}/${post.index || '—'} — ${post.title} · ${post.mediaType} · published ${post.published}`
  );
}

await disconnect();