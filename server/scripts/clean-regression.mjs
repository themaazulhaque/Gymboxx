/* Confirms the About page shape and removes the review the regression probe
   submitted, so the moderation queue is left as the gym had it. */
import { connect, disconnect } from '../src/db/connect.js';
import { Review } from '../src/models/Review.js';
import { SocialPost } from '../src/models/SocialPost.js';

await connect();

const reviews = await Review.find({
  name: { $regex: /^(Regression|QA |Smoke Test)/ }
});
for (const review of reviews) {
  await review.deleteOne();
  console.log(`removed review: ${review.name} (${review.status})`);
}

const remaining = await Review.countDocuments();
const social = await SocialPost.find().sort({ platform: 1, position: 1 });

console.log(`\nreviews remaining: ${remaining}`);
console.log(`social posts: ${social.length}`);
for (const post of social) {
  console.log(`  ${post.platform}/${post.index || '—'} — ${post.title} · ${post.mediaType}`);
}

/* The About page copy the public site renders. */
const { SiteContent } = await import('../src/models/SiteContent.js');
const doc = await SiteContent.findOne({ key: 'main' }).lean();
const about = doc?.data?.about || {};
console.log(`\nabout.heroTitle: ${JSON.stringify(about.heroTitle)}`);
console.log(`about.philosophyItems: ${(about.philosophyItems || []).length} rows`);
console.log(`hero.eyebrow: ${JSON.stringify(doc?.data?.hero?.eyebrow)}`);

await disconnect();