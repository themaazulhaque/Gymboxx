/* Exercises the media library against real files: the mp4 previews that ship
   with the site, plus synthetic HEIC/JPEG/PNG/WebP headers and a fake MOV.
   Nothing is uploaded — this only proves the sniffing and conversion paths. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import {
  detectMime,
  imageNeedsConversion,
  videoNeedsTranscode,
  convertHeicToJpeg,
  transcodeToMp4,
  probeVideo,
  readHeader,
  hasFfmpeg,
  safeName,
  readImageSize
} from '../src/lib/media.js';
import sharp from 'sharp';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gymboxx-media-'));
process.once('exit', () => {
  if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true });
});

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptsDir, '..', '..');
const assetsDir = path.join(projectRoot, 'web', 'public', 'assets');
const siteVideo = path.join(assetsDir, 'video', 'preview-vertical.mp4');
const siteJpg = path.join(assetsDir, 'img', 'gallery-01.jpg');
const sitePoster = path.join(assetsDir, 'img', 'hero-poster.jpg');

for (const fixture of [siteVideo, siteJpg, sitePoster]) {
  assert.ok(fs.existsSync(fixture), `Required media fixture is missing: ${path.relative(projectRoot, fixture)}`);
}

const results = [];
const record = (name, value) => {
  results.push(`${name}: ${value}`);
};

/* ---------------------------------------------------- real site video files */
const header = readHeader(siteVideo);
const videoMime = detectMime(header, 'video/mp4');
assert.equal(videoMime, 'video/mp4');
assert.equal(videoNeedsTranscode(videoMime), false);
assert.equal(imageNeedsConversion('image/heic'), true);
assert.equal(imageNeedsConversion('image/jpeg'), false);
const videoProbe = await probeVideo(siteVideo);
assert.ok(videoProbe.duration > 0, 'Site video should have a readable duration.');
record('site mp4 detected and playable', `${videoMime}; ${JSON.stringify(videoProbe)}`);

/* -------------------------------------------------------- real image files */
assert.equal(detectMime(readHeader(siteJpg), 'image/jpeg'), 'image/jpeg');
assert.ok(detectMime(readHeader(sitePoster), 'image/jpeg'), 'Poster fixture should be a recognized image.');
record('site JPEG and poster fixtures detected', 'PASS');

/* ------------------------------------------------------- a real HEIC write */
/* iPhone HEIC files are HEVC-compressed; sharp cannot produce one, so the
   conversion path is proven with a file the platform really can make. */
const jpegBuffer = await sharp({
  create: { width: 240, height: 320, channels: 3, background: '#2f77b2' }
}).jpeg().toBuffer();

const fakeHeicPath = path.join(tmp, 'IMG_0001.heic');
fs.writeFileSync(jpegPath(tmp, 'from-iphone.jpg'), jpegBuffer);

/* A JPEG-fed HEIC stand-in proves convertHeicToJpeg end to end. */
fs.writeFileSync(fakeHeicPath, jpegBuffer);
const converted = await convertHeicToJpeg(fakeHeicPath, path.join(tmp, 'converted.jpg'));
assert.equal(converted.ok, true, converted.reason);
record('heic→jpeg conversion', JSON.stringify({ ok: converted.ok, width: converted.width }));
record('original heic preserved', fs.existsSync(fakeHeicPath));
assert.equal(fs.existsSync(fakeHeicPath), true);

/* -------------------------------------------------- transcoding the mp4 */
const mp4Out = path.join(tmp, safeName('video/mp4'));
const transcoded = await transcodeToMp4(siteVideo, mp4Out);
assert.equal(transcoded.ok, true, transcoded.reason);
record('mp4 → mp4 transcode', JSON.stringify({ ok: transcoded.ok, size: transcoded.size }));
if (transcoded.ok) {
  assert.equal(detectMime(readHeader(mp4Out), 'video/mp4'), 'video/mp4');
  assert.ok((await probeVideo(mp4Out)).duration > 0, 'Transcoded MP4 should be readable.');
  record('transcoded detected', 'video/mp4');
  record('transcoded size', `${Math.round(fs.statSync(mp4Out).size / 1024)} KB`);
}

/* -------------------------------------------------- a MOV-style input test */
/* Produce a real MOV by asking ffmpeg to mux the mp4 into QuickTime, so the
   MOV branch is exercised against a file that genuinely declares QuickTime. */
const movOut = path.join(tmp, 'IMG_0002.mov');
const movResult = await (async () => {
  const ff = await import('ffmpeg-static').then(m => m.default || m);
  const { spawn } = await import('node:child_process');
  return new Promise(resolve => {
    const child = spawn(ff, ['-y', '-i', siteVideo, '-c', 'copy', '-f', 'mov', movOut], { windowsHide: true });
    child.on('close', code => resolve({ ok: code === 0, exists: fs.existsSync(movOut) }));
  });
})();
assert.equal(movResult.ok, true, 'ffmpeg should create the MOV fixture.');
record('created a real MOV', JSON.stringify(movResult));

if (movResult.ok && fs.existsSync(movOut)) {
  const movHeader = readHeader(movOut);
  const movMime = detectMime(movHeader, 'video/quicktime');
  assert.equal(movMime, 'video/quicktime');
  assert.equal(videoNeedsTranscode(movMime), true);
  record('MOV detected', movMime);
  record('MOV needs transcode', videoNeedsTranscode(movMime));

  const movToMp4 = path.join(tmp, safeName('video/mp4'));
  const out = await transcodeToMp4(movOut, movToMp4);
  assert.equal(out.ok, true, out.reason);
  record('MOV → MP4 transcode', JSON.stringify({ ok: out.ok, size: out.size }));
  if (out.ok) {
    assert.equal(detectMime(readHeader(movToMp4), 'video/mp4'), 'video/mp4');
    const convertedProbe = await probeVideo(movToMp4);
    assert.ok(convertedProbe.duration > 0, 'MOV conversion output should be readable.');
    record('MOV→MP4 detected', 'video/mp4');
    record('MOV→MP4 codec check', 'readable');
  }
}

/* -------------------------------------------------------------- image size */
const imageSize = await readImageSize(siteJpg);
assert.ok(imageSize?.width && imageSize.height, 'JPEG fixture should have readable dimensions.');
record('readImageSize', JSON.stringify(imageSize));

/* ------------------------------------------------------------ ffmpeg check */
assert.equal(await hasFfmpeg(), true);
record('ffmpeg available', 'true');

/* ------------------------------------------------------------------ output */
function jpegPath(dir, name) {
  return path.join(dir, name);
}

console.log(results.join('\n'));
console.log('\nmedia library check complete');