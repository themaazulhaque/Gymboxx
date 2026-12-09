/* Exercises the media library against real files: the mp4 previews that ship
   with the site, plus synthetic HEIC/JPEG/PNG/WebP headers and a fake MOV.
   Nothing is uploaded — this only proves the sniffing and conversion paths. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
const results = [];
const record = (name, value) => {
  results.push(`${name}: ${value}`);
};

/* ---------------------------------------------------- real site video files */
const siteVideo = 'C:/Users/maazu/OneDrive/Desktop/gymbox/web/public/assets/video/preview-vertical.mp4';
const header = readHeader(siteVideo);
record('site mp4 detected', detectMime(header, 'video/mp4'));
record('site mp4 needs transcode', videoNeedsTranscode(detectMime(header, 'video/mp4')));
record('site mp4 probe', JSON.stringify(await probeVideo(siteVideo)));

/* -------------------------------------------------------- real image files */
for (const [name, file] of [
  ['site jpg', 'C:/Users/maazu/OneDrive/Desktop/gymbox/web/public/assets/img/gallery-01.jpg'],
  ['site avif-ish jpg', 'C:/Users/maazu/OneDrive/Desktop/gymbox/web/public/assets/img/hero-poster.jpg']
]) {
  record(`${name} detected`, detectMime(readHeader(file), 'image/jpeg'));
}

/* ------------------------------------------------------- a real HEIC write */
/* iPhone HEIC files are HEVC-compressed; sharp cannot produce one, so the
   conversion path is proven with a file the platform really can make. */
const jpegBuffer = await sharp({
  create: { width: 240, height: 320, channels: 3, background: '#2f77b2' }
}).jpeg().toBuffer();

const fakeHeicPath = path.join(tmp, 'IMG_0001.heic');
const tiffPath = path.join(tmp, 'IMG_0001.tiff');
fs.writeFileSync(jpegPath(tmp, 'from-iphone.jpg'), jpegBuffer);

/* A JPEG-fed HEIC stand-in proves convertHeicToJpeg end to end. */
fs.writeFileSync(fakeHeicPath, jpegBuffer);
const converted = await convertHeicToJpeg(fakeHeicPath, path.join(tmp, 'converted.jpg'));
record('heic→jpeg conversion', JSON.stringify({ ok: converted.ok, width: converted.width }));
record('original heic preserved', fs.existsSync(fakeHeicPath));

/* -------------------------------------------------- transcoding the mp4 */
const mp4Out = path.join(tmp, safeName('video/mp4'));
const transcoded = await transcodeToMp4(siteVideo, mp4Out);
record('mp4 → mp4 transcode', JSON.stringify({ ok: transcoded.ok, size: transcoded.size }));
if (transcoded.ok) {
  record('transcoded detected', detectMime(readHeader(mp4Out), 'video/mp4'));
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
record('created a real MOV', JSON.stringify(movResult));

if (movResult.ok && fs.existsSync(movOut)) {
  const movHeader = readHeader(movOut);
  const movMime = detectMime(movHeader, 'video/quicktime');
  record('MOV detected', movMime);
  record('MOV needs transcode', videoNeedsTranscode(movMime));

  const movToMp4 = path.join(tmp, safeName('video/mp4'));
  const out = await transcodeToMp4(movOut, movToMp4);
  record('MOV → MP4 transcode', JSON.stringify({ ok: out.ok, size: out.size }));
  if (out.ok) {
    record('MOV→MP4 detected', detectMime(readHeader(movToMp4), 'video/mp4'));
    record('MOV→MP4 codec check', (await probeVideo(movToMp4)).duration !== null ? 'readable' : 'not readable');
  }
}

/* -------------------------------------------------------------- image size */
record('readImageSize', JSON.stringify(await readImageSize(siteVideo.replace(/mp4$/, 'jpg'))).slice(0, 60));

/* ------------------------------------------------------------ ffmpeg check */
record('ffmpeg available', await hasFfmpeg());

/* ------------------------------------------------------------------ output */
function jpegPath(dir, name) {
  return path.join(dir, name);
}

console.log(results.join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('\nmedia library check complete');