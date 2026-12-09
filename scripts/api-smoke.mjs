/* API smoke test — exercises every endpoint the admin panel uses.
   Run: node scripts/api-smoke.mjs
   Requires the API server and MongoDB to be running. */

const BASE = process.env.API_BASE || 'http://localhost:4000';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@gymboxx.example';
const PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeThis!2026';

let cookie = '';
let failures = 0;

const call = async (path, options = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(options.headers || {})
    }
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body };
};

const check = (label, ok, detail = '') => {
  console.log(`${ok ? '  OK  ' : ' FAIL '} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
};

console.log('\n=== AUTH ===');

let r = await call('/api/auth/me');
check('GET /api/auth/me (anonymous)', r.status === 200 && r.body.authenticated === false);

r = await call('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: EMAIL, password: 'wrong-password' })
});
check('POST /api/auth/login (bad password → 401)', r.status === 401, `got ${r.status}`);

r = await call('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: EMAIL, password: PASSWORD })
});
check('POST /api/auth/login (valid)', r.status === 200 && r.body.ok, `got ${r.status}`);
check('  password hash never returned', !JSON.stringify(r.body).includes('passwordHash'));

r = await call('/api/auth/me');
check('GET /api/auth/me (authenticated)', r.body.authenticated === true, r.body.user?.email);

console.log('\n=== PUBLIC ===');

r = await call('/api/site');
check('GET /api/site', r.status === 200 && r.body.ok);
const site = r.body;

/* Every collection is checked for shape, not for an exact count: the gym
   legitimately adds and removes its own content, and a test that fails because
   someone edited their own site is worse than useless. What must always hold is
   that each list is an array and each entry carries the fields the public
   renderer reads. */
const isArray = Array.isArray(site.social?.instagram) && Array.isArray(site.social?.youtube);

check('  offers is a list', Array.isArray(site.offers), `${site.offers.length} live`);
check('  trainers is a list', Array.isArray(site.trainers), `${site.trainers.length} live`);
check('  gallery is a list', Array.isArray(site.gallery), `${site.gallery.length} live`);
check('  social is split into channels', isArray, `${site.social.instagram.length} + ${site.social.youtube.length} live`);
check('  testimonials is a list', Array.isArray(site.testimonials), `${site.testimonials.length} live`);
check('  equipment is a list', Array.isArray(site.equipment), `${site.equipment.length} live`);
check('  reviews is a list', Array.isArray(site.reviews), `${site.reviews.length} live`);

/* The media shape the public renderer depends on. Every social entry, however
   old, must answer with a media kind and the URLs for it. */
const allSocial = [...site.social.instagram, ...site.social.youtube];
const mediaShapeOk = allSocial.every(post =>
  typeof post.mediaKind === 'string' &&
  typeof post.mediaImage === 'string' &&
  typeof post.mediaVideo === 'string' &&
  typeof post.mediaCover === 'string' &&
  typeof post.mediaUrl === 'string'
);
check(
  '  social entries carry resolved media',
  mediaShapeOk,
  allSocial.map(p => `${p.mediaKind || 'none'}`).join(', ') || 'none published'
);

/* Legacy folding: an entry that still carries the old `preview`/`thumb` fields
   must resolve to the same kind it always did, whether or not it has been
   migrated. This is what keeps an unmigrated record rendering correctly. */
const foldingOk = allSocial.every(post => {
  if (!post.mediaKind) return true;
  if (post.video || post.preview) return post.mediaKind === 'video';
  if (post.image || post.thumb) return post.mediaKind === 'image';
  return true;
});
check(
  '  legacy thumbnail/preview fields still resolve',
  foldingOk,
  allSocial
    .map(p => `${p.mediaKind}:${p.video || p.preview ? 'clip' : p.image || p.thumb ? 'still' : 'link'}`)
    .join(', ') || 'nothing published'
);

check('  content sections present', Object.keys(site.content).length >= 12);

console.log('\n=== PUBLIC SUBMISSIONS ===');

const marker = `Smoke Test ${Date.now()}`;
r = await call('/api/public/reviews', {
  method: 'POST',
  body: JSON.stringify({
    name: marker,
    email: 'smoke@example.com',
    rating: 5,
    text: 'Automated smoke test review — should never appear publicly.'
  })
});
check('POST /api/public/reviews', r.status === 201 && r.body.ok, `got ${r.status}`);
check('  new review starts as pending', r.body.review?.status === 'pending', r.body.review?.status);

r = await call('/api/site');
check('  pending review NOT visible publicly', !site.reviews.some(v => v.name === marker) && !r.body.reviews.some(v => v.name === marker));

r = await call('/api/public/reviews', {
  method: 'POST',
  body: JSON.stringify({ name: '', email: 'nope', rating: 9, text: '' })
});
check('POST /api/public/reviews (invalid → 422)', r.status === 422, `got ${r.status}`);
check('  field-level errors returned', !!r.body.fields, Object.keys(r.body.fields || {}).join(','));

r = await call('/api/public/enquiries', {
  method: 'POST',
  body: JSON.stringify({ name: marker, email: 'smoke@example.com', goal: 'Strength', message: 'Smoke test enquiry' })
});
check('POST /api/public/enquiries', r.status === 201 && r.body.ok, `got ${r.status}`);

console.log('\n=== ADMIN AUTHZ ===');

const savedCookie = cookie;
cookie = '';
r = await call('/api/admin/stats');
check('GET /api/admin/stats without session → 401', r.status === 401, `got ${r.status}`);
cookie = savedCookie;

console.log('\n=== ADMIN COLLECTIONS ===');

for (const ep of ['trainers', 'gallery', 'social', 'testimonials', 'equipment', 'offers']) {
  r = await call(`/api/admin/${ep}`);
  check(`GET /api/admin/${ep}`, r.status === 200 && Array.isArray(r.body.items), `total=${r.body.total}`);
}

r = await call('/api/admin/reviews');
check('GET /api/admin/reviews', r.status === 200 && Array.isArray(r.body.items), `total=${r.body.total}`);
const pendingReview = r.body.items.find(v => v.name === marker);
check('  pending review visible to admin', !!pendingReview);

r = await call('/api/admin/reviews?status=pending');
check('GET /api/admin/reviews?status=pending', r.status === 200 && r.body.items.every(v => v.status === 'pending'));

r = await call('/api/admin/reviews?search=Smoke');
check('GET /api/admin/reviews?search=', r.status === 200 && r.body.items.length >= 1, `${r.body.items.length}`);

r = await call('/api/admin/stats');
check('GET /api/admin/stats', r.status === 200 && r.body.stats.reviews.total >= 6, JSON.stringify(r.body.stats));

r = await call('/api/admin/activity');
check('GET /api/admin/activity', r.status === 200 && r.body.items.length > 0, `${r.body.items.length} entries`);

r = await call('/api/admin/content');
check('GET /api/admin/content', r.status === 200 && !!r.body.content);

console.log('\n=== ADMIN MUTATIONS ===');

r = await call('/api/admin/trainers', {
  method: 'POST',
  body: JSON.stringify({ name: 'Smoke Trainer', role: 'Test role' })
});
check('POST /api/admin/trainers', r.status === 201 && r.body.ok, `got ${r.status}`);
const trainerId = r.body.item?._id;

r = await call(`/api/admin/trainers/${trainerId}`, {
  method: 'PATCH',
  body: JSON.stringify({ role: 'Updated role' })
});
check('PATCH /api/admin/trainers/:id', r.status === 200 && r.body.item.role === 'Updated role');

r = await call(`/api/admin/trainers/${trainerId}`, { method: 'DELETE' });
check('DELETE /api/admin/trainers/:id', r.status === 200 && r.body.ok);

r = await call('/api/admin/trainers', {
  method: 'POST',
  body: JSON.stringify({ role: 'no name' })
});
check('POST /api/admin/trainers (invalid → 422)', r.status === 422, `got ${r.status}`);

console.log('\n=== REVIEW MODERATION ===');

r = await call(`/api/admin/reviews/${pendingReview._id}/status`, {
  method: 'POST',
  body: JSON.stringify({ status: 'approved', moderationNote: 'Smoke approval' })
});
check('POST /api/admin/reviews/:id/status (approve)', r.status === 200 && r.body.item.status === 'approved');

r = await call('/api/site');
check('  approved review NOW visible publicly', r.body.reviews.some(v => v.name === marker));

r = await call(`/api/admin/reviews/${pendingReview._id}/status`, {
  method: 'POST',
  body: JSON.stringify({ status: 'rejected', moderationNote: 'Smoke rejection' })
});
check('POST /api/admin/reviews/:id/status (reject)', r.status === 200 && r.body.item.status === 'rejected');

r = await call('/api/site');
check('  rejected review hidden publicly again', !r.body.reviews.some(v => v.name === marker));

r = await call(`/api/admin/reviews/${pendingReview._id}`, { method: 'DELETE' });
check('DELETE /api/admin/reviews/:id', r.status === 200 && r.body.ok);

console.log('\n=== CONTENT PATCH ===');

r = await call('/api/admin/content', {
  method: 'PUT',
  body: JSON.stringify({ join: { note: 'Smoke test note' } })
});
check('PUT /api/admin/content (deep merge)', r.status === 200 && r.body.content.join.note === 'Smoke test note');
check('  other sections preserved', r.body.content.hero.titleLines?.length === 3);

// restore
r = await call('/api/admin/content', {
  method: 'PUT',
  body: JSON.stringify({ join: { note: 'Okhla / New Delhi' } })
});
check('PUT /api/admin/content (restore)', r.status === 200);

console.log('\n=== ENQUIRY MANAGEMENT ===');

r = await call('/api/admin/enquiries');
const enquiry = r.body.items?.find(e => e.name === marker);
check('GET /api/admin/enquiries', r.status === 200 && !!enquiry);

if (enquiry) {
  r = await call(`/api/admin/enquiries/${enquiry._id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'contacted', note: 'Smoke note' })
  });
  check('PATCH /api/admin/enquiries/:id', r.status === 200 && r.body.item.status === 'contacted');

  r = await call(`/api/admin/enquiries/${enquiry._id}`, { method: 'DELETE' });
  check('DELETE /api/admin/enquiries/:id', r.status === 200 && r.body.ok);
}

console.log('\n=== LOGOUT ===');
r = await call('/api/auth/logout', { method: 'POST' });
check('POST /api/auth/logout', r.status === 200 && r.body.ok);

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`);
process.exit(failures === 0 ? 0 : 1);
