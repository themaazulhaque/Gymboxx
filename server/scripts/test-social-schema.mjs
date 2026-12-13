/* Exercises the social schema: valid media sources, rejected ones, and
   Instagram URL validation. No database is touched. */
import { membershipSettingsSchema, socialSchema, socialUpdateSchema } from '../src/validators/schemas.js';

const cases = [
  {
    label: 'social card creation without platform is rejected',
    body: { mediaType: 'image', image: '/uploads/a.jpg' },
    expectError: 'platform'
  },
  {
    label: 'social card creation rejects an unknown platform',
    body: { platform: 'tiktok', mediaType: 'image', image: '/uploads/a.jpg' },
    expectError: 'platform'
  },
  /* --- image --- */
  {
    label: 'image with a photograph',
    body: { platform: 'instagram', mediaType: 'image', image: '/uploads/a.jpg' }
  },
  {
    label: 'image without a photograph',
    body: { platform: 'instagram', mediaType: 'image' },
    expectError: 'image'
  },

  /* --- video --- */
  {
    label: 'video with video + cover',
    body: { platform: 'youtube', mediaType: 'video', video: '/uploads/a.mp4', cover: '/uploads/c.jpg' }
  },
  {
    label: 'video without a cover',
    body: { platform: 'youtube', mediaType: 'video', video: '/uploads/a.mp4' },
    expectError: 'cover'
  },
  {
    label: 'video without a video',
    body: { platform: 'youtube', mediaType: 'video', cover: '/uploads/c.jpg' },
    expectError: 'video'
  },

  /* --- instagram --- */
  {
    label: 'instagram reel URL',
    body: { platform: 'instagram', mediaType: 'instagram', url: 'https://www.instagram.com/reel/ABC123xyz/' }
  },
  {
    label: 'instagram /p/ URL without https',
    body: { platform: 'instagram', mediaType: 'instagram', url: 'www.instagram.com/p/ABC123xyz/' }
  },
  {
    label: 'instagram profile URL (not a post)',
    body: { platform: 'instagram', mediaType: 'instagram', url: 'https://www.instagram.com/gymboxxreloaded/' },
    expectError: 'url'
  },
  {
    label: 'non-instagram URL',
    body: { platform: 'instagram', mediaType: 'instagram', url: 'https://evil.example.com/reel/1/' },
    expectError: 'url'
  },
  {
    label: 'instagram-looking host that is not instagram',
    body: { platform: 'instagram', mediaType: 'instagram', url: 'https://instagram.com.evil.example/reel/1/' },
    expectError: 'url'
  },
  {
    label: 'javascript URL',
    body: { platform: 'instagram', mediaType: 'instagram', url: 'javascript:alert(1)' },
    expectError: 'url'
  },
  {
    label: 'instagram with no URL at all',
    body: { platform: 'instagram', mediaType: 'instagram' },
    expectError: 'url'
  },

  /* --- youtube --- */
  {
    label: 'youtube video URL',
    body: { platform: 'youtube', mediaType: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }
  },
  {
    label: 'youtube short share link',
    body: { platform: 'youtube', mediaType: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' }
  },
  {
    label: 'youtube shorts link',
    body: { platform: 'youtube', mediaType: 'youtube', url: 'https://www.youtube.com/shorts/dQw4w9WgXcQ' }
  },
  {
    label: 'non-youtube URL',
    body: { platform: 'youtube', mediaType: 'youtube', url: 'https://vimeo.com/123456' },
    expectError: 'url'
  },
  {
    label: 'youtube with no URL at all',
    body: { platform: 'youtube', mediaType: 'youtube' },
    expectError: 'url'
  },

  /* --- legacy (no media type) --- */
  {
    label: 'legacy record — thumb + preview, no media type',
    body: { platform: 'youtube', thumb: '/a.jpg', preview: '/b.mp4' }
  },
  {
    label: 'legacy record with an external URL, no media type',
    body: { platform: 'instagram', url: 'https://www.youtube.com/watch?v=abcdef' }
  }
];

/* Field errors arrive keyed by their full path (`body.image`), so strip the
   envelope before comparing. */
const fieldErrors = issues =>
  Object.fromEntries(
    issues.map(issue => [String(issue.path.join('.')).replace(/^body\.?/, ''), issue.message])
  );

let failures = 0;

for (const testCase of cases) {
  const result = socialSchema.safeParse({ body: testCase.body });
  const fields = result.success ? {} : fieldErrors(result.error.issues);

  let verdict;
  if (testCase.expectError) {
    verdict = result.success
      ? 'FAIL — expected an error'
      : fields[testCase.expectError]
        ? 'PASS'
        : `FAIL — wrong field: ${JSON.stringify(fields)}`;
  } else {
    verdict = result.success ? 'PASS' : `FAIL — unexpected error: ${JSON.stringify(fields)}`;
  }
  if (!verdict.startsWith('PASS')) failures += 1;
  console.log(`${verdict === 'PASS' ? '✓' : '✗'} ${testCase.label}${verdict.startsWith('PASS') ? '' : ` → ${verdict}`}`);
}

/* Update must apply the same rules as create. */
const updateCases = [
  {
    label: 'update to video without a cover is rejected too',
    body: { mediaType: 'video', video: '/a.mp4', cover: '' },
    expectError: 'cover'
  },
  {
    label: 'partial update touching only the title is accepted',
    body: { title: 'New title' }
  },
  {
    label: 'partial update touching only the platform is accepted',
    body: { platform: 'youtube' }
  },
  {
    label: 'partial update rejects an unknown platform',
    body: { platform: 'tiktok' },
    expectError: 'platform'
  },
  {
    label: 'partial update to a bad instagram URL is rejected',
    body: { mediaType: 'instagram', url: 'https://vimeo.com/123' },
    expectError: 'url'
  },
  {
    label: 'partial update to a bad youtube URL is rejected',
    body: { mediaType: 'youtube', url: 'https://vimeo.com/123' },
    expectError: 'url'
  },
  {
    label: 'empty partial update is rejected',
    body: {},
    expectFailure: true
  },
  {
    label: 'malformed partial update is rejected',
    body: { title: 123 },
    expectFailure: true
  }
];

console.log('\n--- update schema ---');
for (const testCase of updateCases) {
  const result = socialUpdateSchema.safeParse({ body: testCase.body });
  const fields = result.success ? {} : fieldErrors(result.error.issues);
  let verdict;
  if (testCase.expectError) {
    verdict = result.success ? 'FAIL — expected an error' : fields[testCase.expectError] ? 'PASS' : `FAIL — wrong field: ${JSON.stringify(fields)}`;
  } else if (testCase.expectFailure) {
    verdict = result.success ? 'FAIL — expected an error' : 'PASS';
  } else {
    verdict = result.success ? 'PASS' : `FAIL — unexpected error: ${JSON.stringify(fields)}`;
  }
  if (!verdict.startsWith('PASS')) failures += 1;
  console.log(`${verdict === 'PASS' ? '✓' : '✗'} ${testCase.label}${verdict.startsWith('PASS') ? '' : ` → ${verdict}`}`);
}

console.log('\n--- membership phone validation ---');
for (const testCase of [
  { label: 'valid international phone number', phone: '+91 (981) 123-4567', valid: true },
  { label: 'empty phone is allowed', phone: '', valid: true },
  { label: 'script markup is rejected as a phone number', phone: '</script><script>alert(1)</script>', valid: false },
  { label: 'letters are rejected as a phone number', phone: 'call-me-please', valid: false }
]) {
  const result = membershipSettingsSchema.safeParse({ phone: testCase.phone });
  const passed = result.success === testCase.valid;
  if (!passed) failures += 1;
  console.log(`${passed ? '✓' : '✗'} ${testCase.label}`);
}

console.log(`\n${failures ? `${failures} FAILURE(S)` : 'all schema checks passed'}`);
process.exit(failures ? 1 : 0);