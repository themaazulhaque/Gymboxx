/* Reports the current state of every social record. */
import { connect, disconnect } from '../src/db/connect.js';
import { SocialPost, resolveMedia } from '../src/models/SocialPost.js';

await connect();
const posts = await SocialPost.find().sort({ platform: 1, position: 1 });

console.log(`social posts: ${posts.length}\n`);
for (const post of posts) {
  const media = resolveMedia(post);
  console.log(`${post.platform}/${post.index || '—'} — ${post.title || '(untitled)'}`);
  console.log(`  mediaType: ${post.mediaType}`);
  console.log(`  resolved : ${media.mediaKind}`);
  console.log(`  image    : ${media.mediaImage || '—'}`);
  console.log(`  video    : ${media.mediaVideo || '—'}`);
  console.log(`  cover    : ${media.mediaCover || '—'}`);
  console.log(`  url      : ${media.mediaUrl || '—'}`);
  console.log('');
}

await disconnect();