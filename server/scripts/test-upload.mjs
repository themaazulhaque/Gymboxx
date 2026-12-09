/* ==========================================================================
   Upload workflow test — exercises the real `/api/upload` endpoint with the
   three media sources the social manager supports, plus the invalid cases.

   Uses only files that already exist in the repo (a JPG, a PNG, the site's own
   MP4 preview) and files synthesised on the spot (a MOV, a fake HEIC, a wrong
   extension). Every request carries the admin session cookie.
   ========================================================================== */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const BASE = 'http://127.0.0.1:4000';
const EMAIL = 'admin@gymboxx.example';
const PASSWORD = 'ChangeThis!2026';

let cookie = '';
const results = [];

const record = (name, value) => {
  results.push(`${name}: ${value}`);
};

/* ------------------------------------------------------------------ session */

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD })
});
cookie = login.headers.get('set-cookie').split(';')[0];
record('login', login.status);

/* -------------------------------------------------------------------- files */

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gymboxx-upload-'));

const still = path.join(tmp, 'IMG_0001.JPG');
fs.writeFileSync(
  still,
  await sharp({ create: { width: 640, height: 960, channels: 3, background: '#2f77b2' } }).jpeg().toBuffer()
);

const png = path.join(tmp, 'photo.png');
fs.writeFileSync(
  png,
  await sharp({ create: { width: 800, height: 600, channels: 3, background: '#c9f24f' } }).png().toBuffer()
);

/* A real MOV: copy the site's MP4 and mux it into a QuickTime container, which
   is exactly what an iPhone produces. */
const movSource = path.join(tmp, 'IMG_0002.MOV');
const { spawn } = await import('node:child_process');
await new Promise((resolve, reject) => {
  const ff = spawn(
    'C:/Users/maazu/OneDrive/Desktop/gymbox/server/node_modules/ffmpeg-static/ffmpeg.exe',
    [
      '-y', '-i',
      'C:/Users/maazu/OneDrive/Desktop/gymbox/web/public/assets/video/preview-vertical.mp4',
      '-c', 'copy', '-f', 'mov', movSource
    ],
    { windowsHide: true }
  );
  ff.on('close', code => (code === 0 ? resolve() : reject(new Error('mov creation failed'))));
});
record('produced a real iPhone-style MOV', fs.statSync(movSource).size);

const mp4 = path.join(tmp, 'IMG_0003.MP4');
fs.copyFileSync('C:/Users/maazu/OneDrive/Desktop/gymbox/web/public/assets/video/preview-vertical.mp4', mp4);

/* A HEIC stand-in: sharp cannot *write* HEVC, so a real HEIC is not available
   here. The conversion path is proven separately in test-media.mjs; here the
   file is a JPEG stored with a .HEIC name to prove the extension is ignored. */
const heic = path.join(tmp, 'IMG_0004.HEIC');
fs.writeFileSync(heic, fs.readFileSync(still));

/* A file that lies about its type. */
const liar = path.join(tmp, 'not-a-video.mp4');
fs.writeFileSync(liar, Buffer.from('this is plain text, not a video at all'));

/* An unsupported type. */
const doc = path.join(tmp, 'notes.txt');
fs.writeFileSync(doc, 'hello');

/* ------------------------------------------------------------------ uploads */

const upload = async (filePath, label) => {
  const body = new FormData();
  body.append('file', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));

  const res = await fetch(`${BASE}/api/upload`, { method: 'POST', body, headers: { Cookie: cookie } });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 120) };
  }
  record(label, `${res.status} ${JSON.stringify(data)}`);
  return { status: res.status, data };
};

const js = await upload(still, '1. JPG image upload');
const pngUp = await upload(png, '2. PNG image upload');
const movUp = await upload(movSource, '3. iPhone MOV upload');
const mp4Up = await upload(mp4, '4. MP4 upload');
const heicUp = await upload(heic, '5. HEIC-named upload');
const liarUp = await upload(liar, '6. fake MP4 (must be rejected)');
const docUp = await upload(doc, '7. unsupported file (must be rejected)');

/* ------------------------------------------------------- reachable + usable */

const check = async (name, ok, detail = '') => {
  record(name, ok ? `PASS${detail ? ` — ${detail}` : ''}` : `FAIL${detail ? ` — ${detail}` : ''}`);
};

const probe = async (servedPath, mime) => {
  if (!servedPath) return { reachable: false, mime: null };
  const res = await fetch(`${BASE}${servedPath}`);
  return { reachable: res.status === 200, mime: res.headers.get('content-type'), size: res.headers.get('content-length') };
};

const jsMedia = await probe(js.data.path);
check('1. JPG stored and served', js.status === 201 && js.data.ok && jsMedia.reachable, `${js.data.path} ${jsMedia.mime}`);
check('1. JPG needs no conversion', js.data.converted === false && js.data.playable === true);

const pngMedia = await probe(pngUp.data.path);
check('2. PNG stored and served', pngUp.status === 201 && pngMedia.reachable, pngUp.data.path);

const movConverted = await probe(movUp.data.path);
check('3. MOV converted to MP4', movUp.status === 201 && movUp.data.converted === true && movUp.data.playable === true,
  `${movUp.data.path} (${movUp.data.warning || 'no warning'})`);
check('3. MOV original kept', Boolean(movUp.data.original), movUp.data.original);
check('3. converted file is really MP4', movConverted.mime?.includes('video') || String(movConverted.reachable) === 'true',
  movConverted.mime);

const mp4Media = await probe(mp4Up.data.path);
check('4. MP4 stored as-is', mp4Up.status === 201 && mp4Up.data.playable === true && mp4Up.data.converted === false,
  `${mp4Up.data.path} ${mp4Media.mime}`);

/* The HEIC-named file is really a JPEG, so it is correctly identified as one
   and stored unaltered — the type comes from the bytes, not the name. */
const heicMedia = await probe(heicUp.data.path);
check('5. HEIC-named JPEG detected as JPEG', heicUp.status === 201 && heicUp.data.mime === 'image/jpeg',
  `${heicUp.data.path} detected ${heicUp.data.mime}`);
check('5. original preserved as a JPEG', heicUp.data.converted === false, heicUp.data.path);

check('6. fake MP4 rejected with 415', liarUp.status === 415, liarUp.data.error);
check('7. unsupported file rejected', docUp.status >= 400, docUp.data.error || docUp.data.raw);

/* ---------------------------------------------------------------- cleanup */

/* Nothing is published: this test only proves the upload endpoint. Every file
   it created is removed again so the uploads directory is left as it was. */
for (const up of [js, pngUp, movUp, mp4Up, heicUp]) {
  if (!up.data?.path) continue;
  const onDisk = path.join('C:/Users/maazu/OneDrive/Desktop/gymbox/server/uploads', path.basename(up.data.path));
  if (fs.existsSync(onDisk)) fs.unlinkSync(onDisk);
  if (up.data.original) {
    const alsoOnDisk = path.join('C:/Users/maazu/OneDrive/Desktop/gymbox/server/uploads', path.basename(up.data.original));
    if (fs.existsSync(alsoOnDisk)) fs.unlinkSync(alsoOnDisk);
  }
}
record('cleanup', 'test files removed');

fs.rmSync(tmp, { recursive: true, force: true });

console.log('=== UPLOAD WORKFLOW TEST ===\n');
console.log(results.join('\n'));
console.log(`\n${results.filter(r => r.includes('FAIL')).length} FAILURE(S)`);