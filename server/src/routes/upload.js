import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import rateLimit from 'express-rate-limit';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadAny, uploadRootDir } from '../middleware/upload.js';
import { HttpError } from '../middleware/error.js';
import env from '../config/env.js';
import { logActivity, actorOf } from '../lib/activity.js';
import {
  IMAGE_MIME,
  VIDEO_MIME,
  detectMime,
  readHeader,
  readImageSize,
  convertHeicToJpeg,
  transcodeToMp4,
  probeVideo,
  imageNeedsConversion,
  videoNeedsTranscode,
  safeName,
  removeQuietly
} from '../lib/media.js';

const router = Router();

/**
 * Admin media upload — images and video.
 *
 * The file's real type is read from its magic bytes, never from the filename,
 * and anything a browser cannot play is converted:

     HEIC / HEIF  →  JPEG   (the original is kept)
     MOV / M4V    →  MP4 H.264 + AAC   (the original is kept)

   If a conversion cannot run, the upload still succeeds and the response says
   so, so the panel can show an honest warning instead of a broken player. A
   rejected upload never leaves a file behind.
 */
router.post(
  '/',
  requireRole('owner', 'admin', 'editor'),
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, error: 'Too many uploads in a short time. Try again in a moment.' }
  }),
  uploadAny.single('file'),
  async (req, res, next) => {
    const uploaded = req.file ? path.join(req.file.destination, req.file.filename) : null;
    /* Files this request created and no longer needs if it fails. */
    const created = [];

    try {
      if (!req.file) throw new HttpError(400, 'No file was uploaded');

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
        media = await finishVideo(uploaded, detected, req.file.originalname, created);
      } else if (IMAGE_MIME.has(detected) || imageNeedsConversion(detected)) {
        media = await finishImage(uploaded, detected, req.file.originalname, created);
      } else {
        throw new HttpError(415, `Unsupported file type: ${detected}`);
      }

      await logActivity({
        type: 'content.updated',
        message: `${media.kind === 'video' ? 'Video' : 'Image'} uploaded: ${req.file.originalname}${
          media.converted ? ' (converted for the browser)' : ''
        }`,
        actor: actorOf(req),
        targetType: 'upload',
        targetId: media.path
      });

      return res.status(201).json({ ok: true, ...media });
    } catch (error) {
      /* Nothing is left behind when an upload is refused. */
      removeQuietly(uploaded);
      for (const file of created) removeQuietly(file);
      next(error);
    }
  }
);

/* -------------------------------------------------------------------------- */
/*  Images                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Stores an image, converting an iPhone HEIC/HEIF still to JPEG first so a
 * browser can display it. The original is always kept and reported separately.
 */
async function finishImage(source, mime, originalName, created) {
  const root = uploadRootDir;
  const finalName = safeName(mime, path.extname(source));
  const finalPath = path.join(root, finalName);

  if (finalPath !== source) fs.renameSync(source, finalPath);
  const size = fs.statSync(finalPath).size;
  const dimensions = await readImageSize(finalPath);

  const stored = {
    kind: 'image',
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

  return {
    kind: 'image',
    mime: 'image/jpeg',
    path: `/uploads/${convertedName}`,
    url: `${env.publicUrl}/uploads/${convertedName}`,
    name: originalName,
    size: fs.statSync(convertedPath).size,
    width: conversion.width ?? null,
    height: conversion.height ?? null,
    playable: true,
    converted: true,
    original: `/uploads/${finalName}`,
    warning: ''
  };
}

/* -------------------------------------------------------------------------- */
/*  Video                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Stores a video, transcoding MOV/M4V to MP4 (H.264 + AAC, +faststart) so a
 * browser can play it. The original is always kept and reported separately.
 */
async function finishVideo(source, mime, originalName, created) {
  const root = uploadRootDir;
  const finalName = safeName(mime, path.extname(source));
  const finalPath = path.join(root, finalName);

  if (finalPath !== source) fs.renameSync(source, finalPath);

  const size = fs.statSync(finalPath).size;
  const probe = await probeVideo(finalPath);

  const stored = {
    kind: 'video',
    mime,
    path: `/uploads/${finalName}`,
    url: `${env.publicUrl}/uploads/${finalName}`,
    name: originalName,
    size,
    playable: !videoNeedsTranscode(mime),
    converted: false,
    original: '',
    warning: '',
    duration: probe.duration,
    width: probe.width,
    height: probe.height
  };

  /* MP4 and WebM play as they are. */
  if (!videoNeedsTranscode(mime)) return stored;

  const mp4Name = safeName('video/mp4', '.mp4');
  const mp4Path = path.join(root, mp4Name);
  created.push(mp4Path);

  const transcode = await transcodeToMp4(finalPath, mp4Path);

  if (!transcode.ok) {
    /* The original is kept, but playback is not promised. */
    return {
      ...stored,
      playable: false,
      warning:
        'This is an iPhone MOV file. It was stored but could not be converted to MP4, so playback is not guaranteed in every browser — use the cover image, or upload an MP4.',
      reason: transcode.reason
    };
  }

  const convertedProbe = await probeVideo(mp4Path);

  return {
    kind: 'video',
    mime: 'video/mp4',
    path: `/uploads/${mp4Name}`,
    url: `${env.publicUrl}/uploads/${mp4Name}`,
    name: originalName,
    size: transcode.size,
    playable: true,
    converted: true,
    original: `/uploads/${finalName}`,
    warning: '',
    duration: convertedProbe.duration ?? probe.duration,
    width: convertedProbe.width ?? probe.width,
    height: convertedProbe.height ?? probe.height
  };
}

export default router;