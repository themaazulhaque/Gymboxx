/* --------------------------------------------------------------------------
   MEDIA INSPECTION AND CONVERSION

   The admin panel accepts photographs and video files — including iPhone
   exports (HEIC/HEIF stills, MOV video). Two jobs happen here:

     1. Trusting the file, not the name. Every upload is sniffed from its
        magic bytes, so a `.mp4` that is really something else is rejected and
        a `.MOV` that really is video is accepted.
     2. Making the file usable in a browser. HEIC/HEIF stills are converted to
        JPEG; MOV/M4V video is transcoded to MP4 (H.264 + AAC). The original is
        always kept, and a failure is reported honestly rather than producing
        a file the browser cannot play.

   Both conversions are optional at runtime: if `sharp` or `ffmpeg-static` is
   missing, the upload still succeeds and the response says what was and was
   not converted, so the caller can show the truth.
   -------------------------------------------------------------------------- */

import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const randomHex = bytes => crypto.randomBytes(bytes).toString('hex');

/* ------------------------------------------------------------------ formats */

export const IMAGE_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
  ['image/gif', '.gif']
]);

/** iPhone stills. Browsers cannot decode these, so they are converted. */
export const HEIC_MIME = new Map([
  ['image/heic', '.heic'],
  ['image/heif', '.heif'],
  ['image/heic-sequence', '.heic'],
  ['image/heif-sequence', '.heif']
]);

export const VIDEO_MIME = new Map([
  ['video/mp4', '.mp4'],
  ['video/quicktime', '.mov'],
  ['video/x-quicktime', '.mov'],
  ['video/x-m4v', '.m4v'],
  ['video/webm', '.webm'],
  ['video/x-matroska', '.webm']
]);

/** Container/codec pairs a browser can play without conversion. */
const BROWSER_VIDEO = new Map([
  ['video/mp4', 'probably'],
  ['video/webm', 'probably']
]);

/* ------------------------------------------------------------- magic bytes */

const sniff = {
  jpeg: buffer => buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  png: buffer =>
    buffer.length > 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47,
  webp: buffer =>
    buffer.length > 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP',
  gif: buffer => buffer.length > 6 && buffer.toString('ascii', 0, 6) === 'GIF87a' || buffer.toString('ascii', 0, 6) === 'GIF89a',
  avif: buffer => hasFtypBrand(buffer, ['avif', 'avis']),
  webm: buffer => buffer.length > 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3,
  matroska: buffer => sniff.webm(buffer)
};

/**
 * Reads the ISO-BMFF `ftyp` box and checks its brand list. Used for MP4, MOV,
 * M4V, HEIC and HEIF, which all share the same container header.
 */
function hasFtypBrand(buffer, brands) {
  if (buffer.length < 12) return false;
  if (buffer.toString('ascii', 4, 8) !== 'ftyp') return false;
  /* Compatible brands may continue past the declared box size, so scan the
     first 64 bytes rather than trusting the size field. */
  const header = buffer.toString('latin1', 8, Math.min(buffer.length, 64)).toLowerCase();
  return brands.some(brand => header.includes(brand));
}

/**
 * Identifies a buffer by content, returning the detected mime type or null.
 *
 * The declared type only breaks a tie between formats that share the same
 * ISO-BMFF container header — MOV against M4V, HEIC against HEIF — because
 * their `ftyp` brand genuinely does not tell them apart for every producer.
 * Everything else is decided purely by the bytes.
 */
export function detectMime(buffer, declared = '') {
  if (!buffer || buffer.length < 12) return null;

  /* Raster stills with unmistakable signatures. */
  if (sniff.jpeg(buffer)) return 'image/jpeg';
  if (sniff.png(buffer)) return 'image/png';
  if (sniff.webp(buffer)) return 'image/webp';
  if (sniff.gif(buffer)) return 'image/gif';
  if (sniff.webm(buffer)) return 'video/webm';

  /* Everything below shares the ISO-BMFF `ftyp` header. */
  const brand = brandOf(buffer);
  if (!brand) return null;

  if (AVIF_BRANDS.has(brand)) return 'image/avif';
  if (HEIC_BRANDS.has(brand)) return heicMimeFor(brand, declared);

  if (brand === 'qt' || /x-m4v/.test(declared)) {
    return /x-m4v/.test(declared) ? 'video/x-m4v' : 'video/quicktime';
  }
  if (MP4_BRANDS.has(brand)) return 'video/mp4';

  return null;
}

/* Brands that identify an AVIF still. */
const AVIF_BRANDS = new Set(['avif', 'avis', 'av01']);

/* Brands that identify a HEIF/HEIC still (including iPhone output). */
const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'mif2', 'heim', 'heis', 'hevs', 'mif3']);

/* Brands used by MP4-family video. */
const MP4_BRANDS = new Set(['mp4', 'isom', 'iso2', 'iso4', 'iso5', 'mp41', 'mp42', 'mp71', 'mmp4', 'msnv', 'avc1', 'dash', 'cmfc', 'f4v']);

/** Reads the major brand out of the `ftyp` box. */
const brandOf = buffer => {
  if (buffer.length < 12) return '';
  if (buffer.toString('ascii', 4, 8) !== 'ftyp') return '';
  return buffer.toString('latin1', 8, 12).trim().toLowerCase();
};

/** Both brands usually mean the same thing; only the caller can disambiguate. */
const heicMimeFor = (_brand, declared) =>
  /heif/.test(declared) ? 'image/heif' : 'image/heic';

/** True when the detected type is a browser-playable video container. */
export const videoNeedsTranscode = mime => !BROWSER_VIDEO.has(mime);

/** True when the detected type is an iPhone still a browser cannot decode. */
export const imageNeedsConversion = mime => HEIC_MIME.has(mime);

/* ---------------------------------------------------------------- sharp */

let sharpModule = null;
let sharpChecked = false;

async function getSharp() {
  if (sharpChecked) return sharpModule;
  sharpChecked = true;
  try {
    const mod = await import('sharp');
    sharpModule = mod.default || mod;
  } catch {
    sharpModule = null;
  }
  return sharpModule;
}

/**
 * Converts an HEIC/HEIF still to JPEG so a browser can show it.
 * The original file is left untouched on disk.
 */
export async function convertHeicToJpeg(inputPath, outputPath) {
  const sharp = await getSharp();
  if (!sharp) return { ok: false, reason: 'sharp is not installed' };

  try {
    const info = await sharp(inputPath).rotate().jpeg({ quality: 86, mozjpeg: true }).toFile(outputPath);
    return { ok: true, width: info.width, height: info.height, size: info.size };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

/** Reads the pixel dimensions of a still without loading the whole file. */
export async function readImageSize(inputPath) {
  const sharp = await getSharp();
  if (!sharp) return null;
  try {
    const meta = await sharp(inputPath).metadata();
    return { width: meta.width || null, height: meta.height || null };
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- ffmpeg */

let ffmpegPath = null;
let ffmpegChecked = false;

async function getFfmpeg() {
  if (ffmpegChecked) return ffmpegPath;
  ffmpegChecked = true;
  try {
    const mod = await import('ffmpeg-static');
    ffmpegPath = mod.default || mod;
  } catch {
    ffmpegPath = null;
  }
  return ffmpegPath;
}

/** True when a usable ffmpeg binary is present. */
export async function hasFfmpeg() {
  return Boolean(await getFfmpeg());
}

const runFfmpeg = (binary, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(binary, args, { windowsHide: true });
    let stderr = '';
    child.stderr.on('data', chunk => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', code => {
      if (code === 0) resolve({ stderr });
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-400)}`));
    });
  });

/**
 * Transcodes a video to a browser-friendly MP4 (H.264 + AAC, +faststart so
 * playback can begin before the file is fully downloaded).
 *
 * Scaling is capped at 1080p on the long edge and the frame rate at 30, which
 * keeps phone footage small without a visible loss on a web card.
 */
export async function transcodeToMp4(inputPath, outputPath) {
  const binary = await getFfmpeg();
  if (!binary) return { ok: false, reason: 'ffmpeg is not installed' };

  const args = [
    '-y',
    '-i', inputPath,
    '-vcodec', 'libx264',
    '-preset', 'veryfast',
    '-crf', '23',
    '-pix_fmt', 'yuv420p',
    '-acodec', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-vf', "scale='min(1080,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease",
    '-r', '30',
    outputPath
  ];

  try {
    await runFfmpeg(binary, args);
    const size = fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0;
    if (!size) return { ok: false, reason: 'the converted file is empty' };
    return { ok: true, size };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

/**
 * Reads a video's duration and dimensions from ffmpeg's own output.
 * Returns nulls when ffmpeg is unavailable — the caller degrades gracefully.
 */
export async function probeVideo(inputPath) {
  const binary = await getFfmpeg();
  if (!binary) return { duration: null, width: null, height: null };

  return new Promise(resolve => {
    const child = spawn(binary, ['-i', inputPath], { windowsHide: true });
    let stderr = '';
    child.stderr.on('data', chunk => {
      stderr += chunk.toString();
    });
    child.on('error', () => resolve({ duration: null, width: null, height: null }));
    child.on('close', () => {
      const durationMatch = stderr.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
      const dimensionMatch = stderr.match(/(\d{2,5})x(\d{2,5})/);
      resolve({
        duration: durationMatch
          ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
          : null,
        width: dimensionMatch ? Number(dimensionMatch[1]) : null,
        height: dimensionMatch ? Number(dimensionMatch[2]) : null
      });
    });
  });
}

/** Reads the first bytes of a file, enough for container sniffing. */
export function readHeader(filePath, bytes = 64) {
  const handle = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(bytes);
    const read = fs.readSync(handle, buffer, 0, bytes, 0);
    return buffer.subarray(0, read);
  } finally {
    fs.closeSync(handle);
  }
}

/** Extension for a stored file, chosen from the detected type. */
export function extensionFor(mime, fallback) {
  if (IMAGE_MIME.has(mime)) return IMAGE_MIME.get(mime);
  if (HEIC_MIME.has(mime)) return HEIC_MIME.get(mime);
  if (VIDEO_MIME.has(mime)) return VIDEO_MIME.get(mime);
  return fallback || '.bin';
}

/** A safe, randomised on-disk name. The original name is never used. */
export function safeName(mime, fallbackExtension, random = randomHex) {
  const ext = extensionFor(mime, fallbackExtension);
  return `${Date.now()}-${random(8)}${ext}`;
}

/** Removes a file, ignoring a missing one. */
export function removeQuietly(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    /* nothing to clean up */
  }
}

/* -------------------------------------------------------------- cropping */

/**
 * The size of an image once its EXIF rotation is applied.
 *
 * A portrait taken sideways reports `orientation: 6` and its raw width and
 * height are swapped. The crop window an administrator draws is measured on
 * the photograph as a browser shows it, so every crop is resolved against the
 * oriented size, never the raw sensor size.
 */
export function orientedSize(meta) {
  if (!meta || !meta.width || !meta.height) return null;
  const swapped = meta.orientation && Number(meta.orientation) >= 5;
  return {
    width: swapped ? meta.height : meta.width,
    height: swapped ? meta.width : meta.height
  };
}

/** Pixel dimensions of a still, orientation-aware. */
export async function readOrientedSize(inputPath) {
  const sharp = await getSharp();
  if (!sharp) return null;
  try {
    return orientedSize(await sharp(inputPath).metadata());
  } catch {
    return null;
  }
}

/**
 * Crops a still to a rectangle of the frame and re-encodes it for the site.
 *
 * `crop` is the normalised window from `normalizeCrop` and `frame` the size of
 * the photograph as it is displayed. The long edge is capped so a phone's
 * twelve-megapixel photo stays light on the page, and the format follows the
 * file: JPEG unless it carries an alpha channel, which becomes WebP. Returns
 * what was written, or `{ ok: false, reason }`.
 */
export async function cropImage(inputPath, outputPath, { crop, frame, maxEdge = 1600, format }) {
  const sharp = await getSharp();
  if (!sharp) return { ok: false, reason: 'sharp is not installed' };

  try {
    const meta = await sharp(inputPath).metadata();
    const oriented = frame || orientedSize(meta);
    if (!oriented) return { ok: false, reason: 'the image dimensions could not be read' };

    const left = Math.max(0, Math.round(crop.x * oriented.width));
    const top = Math.max(0, Math.round(crop.y * oriented.height));
    const width = Math.min(oriented.width - left, Math.max(1, Math.round(crop.w * oriented.width)));
    const height = Math.min(oriented.height - top, Math.max(1, Math.round(crop.h * oriented.height)));
    const longEdge = Math.min(maxEdge, Math.max(width, height));

    /* `rotate()` first, so the window is taken from the photograph as a
       browser shows it rather than as the sensor recorded it. */
    let pipeline = sharp(inputPath, { failOn: 'none' })
      .rotate()
      .extract({ left, top, width, height })
      .resize({ width: longEdge, height: longEdge, fit: 'inside', withoutEnlargement: true });

    const useWebp = format === 'webp' || (!format && meta.hasAlpha);
    pipeline = useWebp ? pipeline.webp({ quality: 84 }) : pipeline.jpeg({ quality: 84, mozjpeg: true });

    const info = await pipeline.toFile(outputPath);
    return {
      ok: true,
      width: info.width,
      height: info.height,
      size: info.size,
      format: useWebp ? 'webp' : 'jpeg'
    };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

/**
 * Crops a video to a ratio the layout expects and re-encodes it for browsers.
 *
 * The window is taken from the decoded frame, so the result is exactly what an
 * administrator framed. Dimensions are rounded to even numbers, which H.264's
 * yuv420p pixel format requires. Returns what was written, or `{ ok:false }`.
 */
export async function cropVideo(inputPath, outputPath, { crop, probe, maxLongEdge = 1080 }) {
  const binary = await getFfmpeg();
  if (!binary) return { ok: false, reason: 'ffmpeg is not installed' };

  const width = probe?.width;
  const height = probe?.height;
  if (!width || !height) return { ok: false, reason: 'the video dimensions could not be read' };

  const left = Math.max(0, Math.round(crop.x * width));
  const top = Math.max(0, Math.round(crop.y * height));
  const boxWidth = Math.min(width - left, Math.max(2, Math.round(crop.w * width)));
  const boxHeight = Math.min(height - top, Math.max(2, Math.round(crop.h * height)));

  /* Even numbers only, and never larger than the source crop. */
  const even = value => Math.max(2, value - (value % 2));
  const cropW = even(boxWidth);
  const cropH = even(boxHeight);
  const scale = `scale='min(${maxLongEdge},iw)':'min(${maxLongEdge},ih)'`;

  const args = [
    '-y',
    '-i', inputPath,
    '-vf', `crop=${cropW}:${cropH}:${left}:${top},${scale}`,
    '-vcodec', 'libx264',
    '-preset', 'veryfast',
    '-crf', '23',
    '-pix_fmt', 'yuv420p',
    '-acodec', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-r', '30',
    outputPath
  ];

  try {
    await runFfmpeg(binary, args);
    const size = fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0;
    if (!size) return { ok: false, reason: 'the cropped file is empty' };
    const next = await probeVideo(outputPath);
    return { ok: true, size, width: next.width, height: next.height, duration: next.duration };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

/**
 * Takes a still frame out of a video for use as a poster or cover image.
 * `at` is the position in seconds; a null or out-of-range position falls back
 * to the first frame.
 */
export async function extractFrame(inputPath, outputPath, at = 0) {
  const binary = await getFfmpeg();
  if (!binary) return { ok: false, reason: 'ffmpeg is not installed' };

  const seek = Number.isFinite(at) && at > 0 ? ['-ss', String(at)] : [];
  const args = [
    '-y',
    ...seek,
    '-i', inputPath,
    '-frames:v', '1',
    '-q:v', '3',
    outputPath
  ];

  try {
    await runFfmpeg(binary, args);
    const size = fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0;
    if (!size) return { ok: false, reason: 'no frame could be read' };
    return { ok: true, size, at: Number.isFinite(at) ? at : 0 };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

/** Absolute path inside the upload directory for a served path. */
export const resolveUploadPath = (root, served) =>
  path.resolve(root, served.replace(/^\/uploads\/?/, ''));