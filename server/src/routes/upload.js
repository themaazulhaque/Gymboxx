import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadAny, uploadRootDir } from '../middleware/upload.js';
import { uploadLimiter, recropLimiter } from '../middleware/rateLimit.js';
import { HttpError } from '../middleware/error.js';
import env from '../config/env.js';
import { logActivity, actorOf } from '../lib/activity.js';
import { MEDIA_SLOTS, DEFAULT_SLOT, slotById, normalizeCrop } from '../lib/slots.js';
import {
  publishMedia,
  downloadRemoteMedia,
  isCloudinaryUrl,
  isRemoteUrl
} from '../lib/storage.js';
import {
  IMAGE_MIME,
  VIDEO_MIME,
  detectMime,
  readHeader,
  readImageSize,
  readOrientedSize,
  convertHeicToJpeg,
  cropImage,
  cropVideo,
  extractFrame,
  transcodeToMp4,
  probeVideo,
  imageNeedsConversion,
  videoNeedsTranscode,
  safeName,
  removeQuietly,
  resolveUploadPath
} from '../lib/media.js';

const router = Router();

/** The repository root — three levels up from `server/src/routes` — so bundled
    assets under `web/public` can be located whatever working directory the API
    was started from. */
const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

/**
 * Admin media upload — images and video.
 *
 * The file's real type is read from its magic bytes, never from the filename,
 * and anything a browser cannot play is converted:

     HEIC / HEIF  →  JPEG   (the original is kept)
     MOV / M4V    →  MP4 H.264 + AAC   (the original is kept)

   On top of that, every file is cropped to the aspect ratio of the website
   slot it is being uploaded for. The administrator draws the window; the
   server bakes it in, so a photograph that arrives sideways still lands in the
   layout it was designed for and nothing on the page has to be stretched to
   fit. The uncropped file is always kept as `original`, and the crop can be
   redone later without re-uploading (`POST /api/upload/crop`).

   If a conversion cannot run, the upload still succeeds and the response says
   so, so the panel can show an honest warning instead of a broken player. A
   rejected upload never leaves a file behind.
 */

/* ------------------------------------------------------------------ slots */

router.get('/slots', requireRole('owner', 'admin', 'editor'), (_req, res) => {
  res.json({
    ok: true,
    default: DEFAULT_SLOT,
    slots: MEDIA_SLOTS.map(slot => ({
      id: slot.id,
      label: slot.label,
      ratio: slot.ratio,
      kind: slot.kind,
      note: slot.note
    }))
  });
});

/* ----------------------------------------------------------------- upload */

router.post(
  '/',
  requireRole('owner', 'admin', 'editor'),
  uploadLimiter,
  uploadAny.single('file'),
  async (req, res, next) => {
    const uploaded = req.file ? path.join(req.file.destination, req.file.filename) : null;
    /* Files this request created and no longer needs if it fails. */
    const created = [];

    try {
      if (!req.file) throw new HttpError(400, 'No file was uploaded');

      /* The framing request travels as JSON in a normal multipart field, so it
         has to be parsed by hand — a stray character in it is not an error,
         it just means "no framing was requested". */
      const framing = parseFraming(req.body);
      const slot = slotById(framing.purpose);

      const declared = req.file.mimetype || '';
      const detected = detectMime(readHeader(uploaded, 64), declared);

      if (!detected) {
        throw new HttpError(
          415,
          'That file could not be identified as an image or a video. Rename it and try again, or convert it first.'
        );
      }

      let media;
      if (VIDEO_MIME.has(detected)) {
        media = await finishVideo(uploaded, detected, req.file.originalname, created, framing, slot);
      } else if (IMAGE_MIME.has(detected) || imageNeedsConversion(detected)) {
        media = await finishImage(uploaded, detected, req.file.originalname, created, framing, slot);
      } else {
        throw new HttpError(415, `Unsupported file type: ${detected}`);
      }

      /* Hand the finished record to the storage adapter. Cloudinary replaces
         the local paths with secure URLs and removes the working files; the
         mock adapter leaves the local paths exactly as they were. */
      media = await publishMedia(media);

      await logActivity({
        type: 'content.updated',
        message: `${media.kind === 'video' ? 'Video' : 'Image'} uploaded: ${req.file.originalname}${
          media.converted ? ' (converted for the browser)' : ''
        }${media.cropped ? ` (cropped to ${media.shape})` : ''}`,
        actor: actorOf(req),
        targetType: 'upload',
        targetId: media.path
      });

      return res.status(201).json({ ok: true, ...publicMedia(media) });
    } catch (error) {
      /* Nothing is left behind when an upload is refused. */
      removeQuietly(uploaded);
      for (const file of created) removeQuietly(file);
      next(error);
    }
  }
);

/* ------------------------------------------------------------ re-cropping */

/**
 * Crops a file that was already uploaded — the framing can be redone without
 * sending the whole video again.
 */
router.post(
  '/crop',
  requireRole('owner', 'admin', 'editor'),
  recropLimiter,
  async (req, res, next) => {
    const created = [];

    try {
      const source = String(req.body?.path || '');
      const isBundledOrLocal = /^\/(uploads|assets)\//.test(source);
      /* In production the stored path is a Cloudinary URL, so a re-crop has to
         accept that too. Only Cloudinary delivery URLs are downloaded. */
      if (!isBundledOrLocal && !isCloudinaryUrl(source)) {
        throw new HttpError(400, 'Choose an uploaded or bundled file to crop');
      }
      if (/[/\\]\.\./.test(source)) throw new HttpError(400, 'That path is not allowed');

      /* Bundled assets are read from `web/public` and written to the upload
         directory — the original is never modified, so re-framing a shipped
         photograph produces a derivative and the panel can point at that.
         Cloudinary sources are downloaded to a temporary file first. */
      let sourcePath;
      if (isCloudinaryUrl(source)) {
        sourcePath = await downloadRemoteMedia(source);
        created.push(sourcePath);
      } else if (source.startsWith('/uploads/')) {
        sourcePath = resolveUploadPath(uploadRootDir, source);
      } else {
        sourcePath = path.resolve(REPO_ROOT, 'web/public', source.replace(/^\//, ''));
      }

      if (!fs.existsSync(sourcePath)) throw new HttpError(404, 'That file is no longer on the server');

      const detected = detectMime(readHeader(sourcePath, 64));
      if (!detected) throw new HttpError(415, 'That file is not an image or a video');

      const framing = parseFraming(req.body);
      const slot = slotById(framing.purpose);
      const isVideo = VIDEO_MIME.has(detected);
      const sourceName = path.basename(isCloudinaryUrl(source) ? new URL(source).pathname : source);

      let media = isVideo
        ? await recropVideo(sourcePath, sourceName, detected, created, framing, slot, source)
        : await recropImage(sourcePath, sourceName, detected, created, framing, slot, source);

      /* Upload the derivative through the active adapter, exactly like a fresh
         upload. In production this is what keeps the new crop off the
         ephemeral disk. */
      media = await publishMedia(media);

      await logActivity({
        type: 'content.updated',
        message: `${media.kind === 'video' ? 'Video' : 'Image'} re-cropped: ${sourceName} (${media.shape})`,
        actor: actorOf(req),
        targetType: 'upload',
        targetId: media.path
      });

      return res.status(201).json({ ok: true, ...publicMedia(media) });
    } catch (error) {
      for (const file of created) removeQuietly(file);
      next(error);
    }
  }
);

/* -------------------------------------------------------------------------- */
/*  Shared framing helpers                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Reads the framing request out of a multipart or JSON body.
 *
 * Everything is optional: no purpose means the gallery default, no crop means
 * the whole frame, no poster position means the first frame of a clip. Nothing
 * here is trusted — the crop is repaired by `normalizeCrop` before it is used.
 */
function parseFraming(body) {
  const raw = body || {};
  let crop = raw.crop;
  if (typeof crop === 'string') {
    try {
      crop = JSON.parse(crop);
    } catch {
      crop = null;
    }
  }

  const purpose = typeof raw.purpose === 'string' && raw.purpose ? raw.purpose : DEFAULT_SLOT;
  const posterAt = Number(raw.posterAt);
  /* The administrator may pick any shape in the cropper, so an explicitly
     requested ratio wins over the slot's default — the registry is a starting
     point, not a constraint. */
  const ratio = Number(raw.ratio);

  return {
    purpose,
    crop: crop && typeof crop === 'object' ? crop : null,
    ratio: Number.isFinite(ratio) && ratio > 0 ? ratio : null,
    posterAt: Number.isFinite(posterAt) && posterAt >= 0 ? posterAt : null
  };
}

/* The ratio to crop to: what was asked for, else the slot's own. */
const framingRatio = (framing, slot) => framing.ratio || slot.ratio;

/** True when a crop window covers the whole frame — nothing to do. */
const isWholeFrame = crop => crop.w >= 0.999 && crop.h >= 0.999 && crop.x <= 0.001 && crop.y <= 0.001;

/* -------------------------------------------------------------------------- */
/*  Images                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Stores an image, converting an iPhone HEIC/HEIF still to JPEG first so a
 * browser can display it, and cropping it to the slot's ratio. The original is
 * always kept and reported separately.
 */
async function finishImage(source, mime, originalName, created, framing, slot) {
  const stored = await storePlainImage(source, mime, originalName, created);
  const frame = await readOrientedSize(resolveUploadPath(uploadRootDir, stored.path));
  const crop = normalizeCrop(framing.crop, framingRatio(framing, slot), frame);

  const cropped = await applyImageCrop(stored.sourcePath, slot, crop, created);
  const failed = cropped?.failed ? `The photo was stored but could not be re-framed to the layout — it is being used uncropped. (${cropped.reason})` : '';

  return {
    kind: 'image',
    mime: cropped?.format === 'webp' ? 'image/webp' : 'image/jpeg',
    path: cropped && !cropped.failed ? `/uploads/${path.basename(cropped.path)}` : stored.path,
    url: cropped && !cropped.failed ? `${env.publicUrl}/uploads/${path.basename(cropped.path)}` : stored.url,
    name: originalName,
    size: cropped && !cropped.failed ? cropped.size : stored.size,
    width: cropped && !cropped.failed ? cropped.width : stored.width,
    height: cropped && !cropped.failed ? cropped.height : stored.height,
    playable: cropped && !cropped.failed ? true : stored.playable,
    converted: stored.converted,
    original: stored.original,
    originalUrl: stored.original ? `${env.publicUrl}${stored.original}` : '',
    originalWidth: frame?.width ?? null,
    originalHeight: frame?.height ?? null,
    poster: '',
    posterUrl: '',
    duration: null,
    purpose: framing.purpose,
    shape: cropped && !cropped.failed ? shapeOf(cropped.width, cropped.height) : shapeOf(stored.width, stored.height),
    ratio:
      cropped && !cropped.failed
        ? round(cropped.width / cropped.height)
        : round((stored.width || 0) / (stored.height || 1)),
    crop,
    cropped: Boolean(cropped && !cropped.failed),
    warning: [stored.warning, failed].filter(Boolean).join(' ')
  };
}

/** The uncropped still on disk, plus a safe URL and its dimensions. */
async function storePlainImage(source, mime, originalName, created) {
  const root = uploadRootDir;
  const finalName = safeName(mime, path.extname(source));
  const finalPath = path.join(root, finalName);

  if (finalPath !== source) fs.renameSync(source, finalPath);
  const size = fs.statSync(finalPath).size;
  const dimensions = await readImageSize(finalPath);

  const stored = {
    sourcePath: finalPath,
    mime,
    path: `/uploads/${finalName}`,
    url: `${env.publicUrl}/uploads/${finalName}`,
    name: originalName,
    size,
    width: dimensions?.width ?? null,
    height: dimensions?.height ?? null,
    playable: true,
    converted: false,
    original: '',
    warning: ''
  };

  /* JPG, PNG, WebP, AVIF and GIF are used exactly as uploaded. */
  if (!imageNeedsConversion(mime)) return stored;

  const convertedName = safeName('image/jpeg', '.jpg');
  const convertedPath = path.join(root, convertedName);
  created.push(convertedPath);

  const conversion = await convertHeicToJpeg(finalPath, convertedPath);

  if (!conversion.ok) {
    /* Stored, but unusable on the site — the panel must say so. */
    return {
      ...stored,
      playable: false,
      warning:
        'This is an iPhone HEIC/HEIF photo. It was stored but could not be converted for the browser — upload a JPG or PNG instead.',
      reason: conversion.reason
    };
  }

  /* Cropping an iPhone still is done from the converted JPEG, which sharp has
     already proved it can decode. */
  return {
    ...stored,
    sourcePath: convertedPath,
    mime: 'image/jpeg',
    path: `/uploads/${convertedName}`,
    url: `${env.publicUrl}/uploads/${convertedName}`,
    size: conversion.size ?? fs.statSync(convertedPath).size,
    width: conversion.width ?? stored.width,
    height: conversion.height ?? stored.height,
    converted: true,
    original: `/uploads/${finalName}`
  };
}

/** Crops a stored still into a new file, or returns null when nothing changed. */
async function applyImageCrop(sourcePath, slot, crop, created) {
  if (isWholeFrame(crop)) return null;

  const outputName = safeName('image/jpeg', '.jpg');
  const outputPath = path.join(uploadRootDir, outputName);
  created.push(outputPath);

  const result = await cropImage(sourcePath, outputPath, {
    crop,
    frame: null,
    maxEdge: slot.id === 'hero' || slot.id === 'about-hero' ? 1920 : 1600
  });

  if (!result.ok) {
    /* The uncropped file is already stored and reported, so a failed crop is
       never fatal — the half-written file goes and the panel says so. */
    removeQuietly(outputPath);
    return { failed: true, reason: result.reason };
  }

  return { path: outputPath, width: result.width, height: result.height, size: result.size, format: result.format };
}

/** Re-crops an image that is already on the server. */
async function recropImage(sourcePath, sourceName, mime, created, framing, slot, servedPath) {
  const frame = await readOrientedSize(sourcePath);
  const crop = normalizeCrop(framing.crop, framingRatio(framing, slot), frame);

  const outputName = safeName('image/jpeg', '.jpg');
  const outputPath = path.join(uploadRootDir, outputName);
  created.push(outputPath);

  const result = await cropImage(sourcePath, outputPath, {
    crop,
    frame,
    maxEdge: slot.id === 'hero' || slot.id === 'about-hero' ? 1920 : 1600
  });

  if (!result.ok) throw new HttpError(500, `The file could not be cropped: ${result.reason}`);

  const croppedPath = `/uploads/${outputName}`;
  const originalPath = servedPath || `/uploads/${sourceName}`;

  return {
    kind: 'image',
    mime: result.format === 'webp' ? 'image/webp' : 'image/jpeg',
    path: croppedPath,
    url: `${env.publicUrl}${croppedPath}`,
    name: sourceName,
    size: result.size,
    width: result.width,
    height: result.height,
    playable: true,
    converted: false,
    original: originalPath,
    originalUrl: servedUrl(originalPath),
    originalWidth: frame?.width ?? null,
    originalHeight: frame?.height ?? null,
    poster: '',
    posterUrl: '',
    duration: null,
    purpose: framing.purpose,
    shape: shapeOf(result.width, result.height),
    ratio: round(result.width / result.height),
    crop,
    cropped: true,
    warning: ''
  };
}

/* -------------------------------------------------------------------------- */
/*  Video                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Stores a video, transcoding MOV/M4V to MP4 (H.264 + AAC, +faststart) so a
 * browser can play it, cropping it to the slot's ratio, and taking a still out
 * of it for the card. The original is always kept and reported separately.
 */
async function finishVideo(source, mime, originalName, created, framing, slot) {
  const root = uploadRootDir;
  const finalName = safeName(mime, path.extname(source));
  const finalPath = path.join(root, finalName);

  if (finalPath !== source) fs.renameSync(source, finalPath);
  const size = fs.statSync(finalPath).size;
  const probe = await probeVideo(finalPath);
  const original = `/uploads/${finalName}`;

  const crop = normalizeCrop(framing.crop, framingRatio(framing, slot), probe);
  const needsWork = videoNeedsTranscode(mime) || !isWholeFrame(crop);

  if (!needsWork) {
    const stored = {
      kind: 'video',
      mime,
      path: original,
      url: `${env.publicUrl}${original}`,
      name: originalName,
      size,
      playable: !videoNeedsTranscode(mime),
      converted: false,
      original: '',
      warning: '',
      duration: probe.duration,
      width: probe.width,
      height: probe.height,
      purpose: framing.purpose,
      shape: shapeOf(probe.width, probe.height),
      ratio: round((probe.width || 0) / (probe.height || 1)),
      crop,
      cropped: false,
      poster: '',
      posterUrl: ''
    };
    return withPoster(finalPath, framing, slot, crop, created, stored);
  }

  const mp4Name = safeName('video/mp4', '.mp4');
  const mp4Path = path.join(root, mp4Name);
  created.push(mp4Path);

  const result = isWholeFrame(crop)
    ? await transcodeToMp4(finalPath, mp4Path)
    : await cropVideo(finalPath, mp4Path, { crop, probe });

  if (!result.ok) {
    /* The original is kept, but playback is not promised. */
    const failed = {
      kind: 'video',
      mime,
      path: original,
      url: `${env.publicUrl}${original}`,
      name: originalName,
      size,
      playable: false,
      converted: false,
      original: '',
      originalUrl: '',
      originalWidth: probe.width,
      originalHeight: probe.height,
      warning:
        'This is an iPhone MOV file. It was stored but could not be converted to MP4, so playback is not guaranteed in every browser — use the cover image, or upload an MP4.',
      reason: result.reason,
      duration: probe.duration,
      width: probe.width,
      height: probe.height,
      purpose: framing.purpose,
      shape: shapeOf(probe.width, probe.height),
      ratio: round((probe.width || 0) / (probe.height || 1)),
      crop,
      cropped: false,
      poster: '',
      posterUrl: ''
    };
    return withPoster(finalPath, framing, slot, crop, created, failed);
  }

  const next = await probeVideo(mp4Path);
  const stored = {
    kind: 'video',
    mime: 'video/mp4',
    path: `/uploads/${mp4Name}`,
    url: `${env.publicUrl}/uploads/${mp4Name}`,
    name: originalName,
    size: result.size,
    playable: true,
    converted: true,
    original,
    originalUrl: `${env.publicUrl}${original}`,
    originalWidth: probe.width,
    originalHeight: probe.height,
    warning: '',
    duration: next.duration ?? probe.duration,
    width: next.width ?? probe.width,
    height: next.height ?? probe.height,
    purpose: framing.purpose,
    shape: shapeOf((next.width ?? probe.width) || 0, (next.height ?? probe.height) || 0),
    ratio: round(((next.width ?? probe.width) || 0) / ((next.height ?? probe.height) || 1)),
    crop,
    cropped: !isWholeFrame(crop),
    poster: '',
    posterUrl: ''
  };

  return withPoster(mp4Path, framing, slot, crop, created, stored);
}

/** Re-crops a video that is already on the server. */
async function recropVideo(sourcePath, sourceName, mime, created, framing, slot, servedPath) {
  const probe = await probeVideo(sourcePath);
  const crop = normalizeCrop(framing.crop, framingRatio(framing, slot), probe);

  const outputName = safeName('video/mp4', '.mp4');
  const outputPath = path.join(uploadRootDir, outputName);
  created.push(outputPath);

  const result = isWholeFrame(crop)
    ? await transcodeToMp4(sourcePath, outputPath)
    : await cropVideo(sourcePath, outputPath, { crop, probe });
  if (!result.ok) throw new HttpError(500, `The video could not be cropped: ${result.reason}`);

  const next = await probeVideo(outputPath);
  const stored = {
    kind: 'video',
    mime: 'video/mp4',
    path: `/uploads/${outputName}`,
    url: `${env.publicUrl}/uploads/${outputName}`,
    name: sourceName,
    size: result.size,
    playable: true,
    converted: true,
    original: servedPath || `/uploads/${sourceName}`,
    originalUrl: servedUrl(servedPath || `/uploads/${sourceName}`),
    originalWidth: probe.width,
    originalHeight: probe.height,
    warning: '',
    duration: next.duration ?? probe.duration,
    width: next.width ?? probe.width,
    height: next.height ?? probe.height,
    purpose: framing.purpose,
    shape: shapeOf((next.width ?? probe.width) || 0, (next.height ?? probe.height) || 0),
    ratio: round(((next.width ?? probe.width) || 0) / ((next.height ?? probe.height) || 1)),
    crop,
    cropped: !isWholeFrame(crop),
    poster: '',
    posterUrl: ''
  };

  return withPoster(outputPath, framing, slot, crop, created, stored);
}

/**
 * Takes the cover still out of a clip and adds it to the response.
 *
 * A frame is only written when the administrator asked for one, or when the
 * clip is not playable — an unplayable file needs something to show on the
 * card, and its own first frame is the honest choice.
 */
async function withPoster(sourcePath, framing, slot, crop, created, stored) {
  const wanted = framing.posterAt !== null || !stored.playable;
  if (!wanted) return stored;

  const at = framing.posterAt ?? Math.min(1, (stored.duration || 1) / 2);
  const posterName = safeName('image/jpeg', '.jpg');
  const posterPath = path.join(uploadRootDir, posterName);
  created.push(posterPath);

  const frame = await extractFrame(sourcePath, posterPath, at);
  if (!frame.ok) return stored;

  return {
    ...stored,
    poster: `/uploads/${posterName}`,
    posterUrl: `${env.publicUrl}/uploads/${posterName}`,
    posterAt: frame.at
  };
}

/* -------------------------------------------------------------------------- */
/** Removes the internal working path from a record before it leaves the API. */
function publicMedia(media) {
  if (!media) return media;
  const { sourcePath: _workingPath, ...record } = media;
  return record;
}

/*  Small utilities                                                            */
/* -------------------------------------------------------------------------- */

/** An absolute URL for a stored path, leaving an already-remote URL alone. */
const servedUrl = value => (isRemoteUrl(value) ? value : `${env.publicUrl}${value}`);

/** `portrait`, `landscape`, `square`, `wide` or `panoramic` — what the CSS expects. */
function shapeOf(width, height) {
  if (!width || !height) return 'unknown';
  const ratio = width / height;
  if (ratio > 2.4) return 'panoramic';
  if (ratio > 1.35) return 'wide';
  if (Math.abs(ratio - 1) < 0.06) return 'square';
  if (ratio > 1) return 'landscape';
  return 'portrait';
}

const round = value => (Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0);

export default router;