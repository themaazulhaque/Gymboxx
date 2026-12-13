import { Router } from 'express';
import crypto from 'node:crypto';
import { Review } from '../models/Review.js';
import { Enquiry } from '../models/Enquiry.js';
import { validate } from '../middleware/validate.js';
import { enquirySchema, reviewSubmitSchema } from '../validators/schemas.js';
import { upload, uploadRootDir } from '../middleware/upload.js';
import { enquiryLimiter, publicUploadLimiter } from '../middleware/rateLimit.js';
import { IMAGE_MIME, imageNeedsConversion } from '../lib/media.js';
import { publishMedia } from '../lib/storage.js';
import { HttpError } from '../middleware/error.js';
import env from '../config/env.js';
import { logActivity } from '../lib/activity.js';
import { notifyUsers } from '../lib/push.js';
import { emitEnquiry } from '../lib/realtime.js';
import { User } from '../models/User.js';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { slotById, normalizeCrop } from '../lib/slots.js';

/* The public review photo is the only upload this route accepts. */
const DEFAULT_SLOT = 'review-photo';

function parseFraming(body) {
  const raw = body || {};
  let crop = raw.crop;
  if (typeof crop === 'string') {
    try { crop = JSON.parse(crop); } catch { crop = null; }
  }
  const purpose = typeof raw.purpose === 'string' && raw.purpose ? raw.purpose : DEFAULT_SLOT;
  const posterAt = Number(raw.posterAt);
  const ratio = Number(raw.ratio);
  return { purpose, crop: crop && typeof crop === 'object' ? crop : null, ratio: Number.isFinite(ratio) && ratio > 0 ? ratio : null, posterAt: Number.isFinite(posterAt) && posterAt >= 0 ? posterAt : null };
}

const framingRatio = (framing, slot) => framing.ratio || slot.ratio;

const isWholeFrame = crop => crop.w >= 0.999 && crop.h >= 0.999 && crop.x <= 0.001 && crop.y <= 0.001;

/* simple shape label */
function shapeOf(w, h) {
  const r = w / h;
  if (Math.abs(r - 1) < 0.02) return 'square';
  if (Math.abs(r - 16/9) < 0.02) return 'landscape';
  if (Math.abs(r - 9/16) < 0.02) return 'portrait';
  if (r > 1) return 'landscape';
  if (r < 1) return 'portrait';
  return 'square';
}

function round(v) { return Math.round(v * 100) / 100; }

const safeName = (mime, ext) => `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext || (mime === 'image/jpeg' ? '.jpg' : '.webp')}`;

/* detect mime from header bytes */
function detectMime(header, declared) {
  if (!header || header.length < 4) return null;
  if (header[0] === 0xFF && header[1] === 0xD8) return 'image/jpeg';
  if (header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47) return 'image/png';
  if (header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46) return 'image/gif';
  if (header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 && header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50) return 'image/webp';
  if (header[0] === 0x00 && header[1] === 0x00 && header[2] === 0x00 && (header[3] === 0x18 || header[3] === 0x1C || header[3] === 0x20 || header[3] === 0x24 || header[3] === 0x28) && header[4] === 0x66 && header[5] === 0x74 && header[6] === 0x79 && header[7] === 0x70) return 'image/heic';
  if (declared) return declared;
  return null;
}

const removeQuietly = (file) => { try { if (file && fs.existsSync(file)) fs.unlinkSync(file); } catch {} };

/* --- process image with optional crop (for review-photo) --- */
async function finishPublicImage(sourcePath, mime, originalName, created, framing, slot) {
  const finalName = safeName(mime, path.extname(sourcePath));
  const finalPath = path.join(uploadRootDir, finalName);

  if (finalPath !== sourcePath) fs.renameSync(sourcePath, finalPath);
  const size = fs.statSync(finalPath).size;

  let stored = { sourcePath: finalPath, mime, path: `/uploads/${finalName}`, url: `${env.publicUrl}/uploads/${finalName}`, name: originalName, size, width: null, height: null, playable: true, converted: false, original: '', warning: '' };

  /* Read image dimensions */
  let dimensions;
  try { dimensions = await sharp(finalPath).metadata(); } catch { dimensions = {}; }
  stored.width = dimensions.width ?? null;
  stored.height = dimensions.height ?? null;

  /* HEIC/HEIF is converted first, then cropped like any other still. */
  let workPath = finalPath;
  let workMime = mime;
  if (mime === 'image/heic' || mime === 'image/heif') {
    const convertedName = safeName('image/jpeg', '.jpg');
    const convertedPath = path.join(uploadRootDir, convertedName);
    created.push(convertedPath);
    try {
      await sharp(finalPath).jpeg({ quality: 90 }).toFile(convertedPath);
      const newDims = await sharp(convertedPath).metadata();
      workPath = convertedPath;
      workMime = 'image/jpeg';
      dimensions = newDims;
      stored = {
        ...stored,
        sourcePath: convertedPath,
        mime: 'image/jpeg',
        path: `/uploads/${convertedName}`,
        url: `${env.publicUrl}/uploads/${convertedName}`,
        size: fs.statSync(convertedPath).size,
        width: newDims.width ?? null,
        height: newDims.height ?? null,
        converted: true,
        original: `/uploads/${finalName}`
      };
    } catch {
      return { ...stored, playable: false, warning: 'HEIC/HEIF could not be converted — upload a JPG or PNG instead.' };
    }
  }

  /* Crop to slot ratio only when the visitor explicitly framed one. A plain
     review photo is stored whole: the card shows a square centre crop via CSS
     and the enlarged view shows the entire photo. */
  const frame = { width: dimensions.width, height: dimensions.height };
  const crop = framing.crop
    ? normalizeCrop(framing.crop, framingRatio(framing, slot), frame)
    : { x: 0, y: 0, w: 1, h: 1 };
  const isWhole = isWholeFrame(crop);

  if (!isWhole) {
    const croppedName = safeName('image/jpeg', '.jpg');
    const croppedPath = path.join(uploadRootDir, croppedName);
    created.push(croppedPath);
    try {
      const { width, height } = await sharp(workPath)
        .extract({
          left: Math.round(crop.x * dimensions.width),
          top: Math.round(crop.y * dimensions.height),
          width: Math.round(crop.w * dimensions.width),
          height: Math.round(crop.h * dimensions.height)
        })
        .jpeg({ quality: 90 })
        .toFile(croppedPath);
      const newSize = fs.statSync(croppedPath).size;
      return {
        kind: 'image',
        mime: 'image/jpeg',
        path: `/uploads/${croppedName}`,
        url: `${env.publicUrl}/uploads/${croppedName}`,
        name: originalName,
        size: newSize,
        width,
        height,
        playable: true,
        converted: false,
        original: stored.path,
        originalUrl: stored.url,
        originalWidth: dimensions.width,
        originalHeight: dimensions.height,
        poster: '',
        posterUrl: '',
        duration: null,
        purpose: framing.purpose,
        shape: shapeOf(width, height),
        ratio: round(width / height),
        crop,
        cropped: true
      };
    } catch (e) {
      return { ...stored, warning: `Photo stored but could not be cropped: ${e.message}` };
    }
  }

  return { ...stored, kind: 'image', mime: workMime, playable: true, purpose: framing.purpose, shape: shapeOf(dimensions.width, dimensions.height), ratio: round(dimensions.width / dimensions.height), crop, cropped: false };
}

const router = Router();

/** Salted hash of the submitter's IP — used only for light rate limiting. */
const hashIp = req =>
  crypto
    .createHash('sha256')
    .update(`${req.ip}|${process.env.SALT || 'gymboxx'}`)
    .digest('hex')
    .slice(0, 24);

/**
 * Public submission endpoint.
 * A new review is always created as `pending` and never appears on the public
 * site until an administrator approves it.
 */
router.post('/reviews', validate(reviewSubmitSchema), async (req, res, next) => {
  try {
    const { name, email, rating, text, photo, photoName } = req.valid.body;

    const review = await Review.create({
      name,
      email,
      rating,
      text,
      photo,
      photoName,
      status: 'pending',
      ipHash: hashIp(req)
    });

    await logActivity({
      type: 'review.submitted',
      message: `New review from ${name} (${rating} star) awaiting moderation`,
      actor: name,
      targetType: 'review',
      targetId: review._id.toString()
    });

    res.status(201).json({
      ok: true,
      message:
        'Thanks — your review has been sent to the team and will appear on the site once it is approved.',
      review: { id: review._id, status: review.status }
    });
  } catch (error) {
    next(error);
  }
});

/** Light rate limiting — this endpoint is reachable from the public site. */
/** Public membership enquiry. Stored and visible in the admin panel. */
router.post('/enquiries', enquiryLimiter, validate(enquirySchema), async (req, res, next) => {
  try {
    const { name, email, phone, goal, message, source } = req.valid.body;

    const enquiry = await Enquiry.create({
      name,
      email,
      phone,
      goal,
      message,
      source: source || 'membership',
      ipHash: hashIp(req)
    });

    await logActivity({
      type: 'enquiry.received',
      message: `Membership enquiry from ${name}`,
      actor: name,
      targetType: 'enquiry',
      targetId: enquiry._id.toString()
    });

    /* Both notification channels are raised only now, after the enquiry exists,
       and neither is awaited: a slow or unreachable channel must never delay
       the visitor's confirmation, and a failure inside one cannot undo the
       save. A failure is logged and dropped — the enquiry is already safe. */
    try {
      emitEnquiry(enquiry);
    } catch (error) {
      console.error(`[enquiry] realtime notification failed: ${error?.message || error}`);
    }

    const admins = User.find({ role: { $in: ['owner', 'admin'] } }).select('_id').lean();
    admins
      .then(users => notifyUsers(users.map(user => user._id), enquiry))
      .catch(error => {
        /* Logged and dropped. The enquiry itself is safely stored. */
        console.error(`[enquiry] notification failed: ${error?.message || error}`);
      });

    res.status(201).json({
      ok: true,
      message: 'Thanks — the team will get back to you.',
      enquiry: { id: enquiry._id, status: enquiry.status }
    });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------- photo upload */

const uploadLimiter = publicUploadLimiter;

/**
 * Upload for the optional profile photo on a review.
 *
 * The file type and size are checked by the upload middleware, the name on
 * disk is randomised, and the endpoint is rate limited. The returned path is
 * stored on the review record — nothing is published until it is approved.
 *
 * Supports optional crop parameters (purpose, crop, ratio) like the admin
 * endpoint so a visitor can frame their photo before it is stored.
 */
router.post('/upload', uploadLimiter, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, 'No file was uploaded');

    /* Parse framing from multipart fields (same as admin endpoint). */
    const framing = parseFraming(req.body);
    const slot = slotById(framing.purpose || 'review-photo');

    const uploaded = path.join(req.file.destination, req.file.filename);
    const created = [];

    try {
      const detected = req.file.mimetype || '';
      const fileHeader = fs.readFileSync(uploaded, { flag: 'r' });
      const mime = detectMime(fileHeader.subarray(0, 64), detected);

      if (!mime) {
        throw new HttpError(415, 'That file could not be identified as an image or a video.');
      }

      let media;
      if (IMAGE_MIME.has(mime) || imageNeedsConversion(mime)) {
        media = await finishPublicImage(uploaded, mime, req.file.originalname, created, framing, slot);
      } else {
        throw new HttpError(415, `Unsupported file type: ${mime}`);
      }

      /* Same storage adapter as the admin upload: Cloudinary in production,
         local disk in development. */
      media = await publishMedia(media);

      await logActivity({
        type: 'content.updated',
        message: `Review photo uploaded: ${req.file.originalname}${media.cropped ? ` (cropped to ${media.shape})` : ''}`,
        actor: 'public'
      });

      const { sourcePath: _workingPath, ...record } = media;
      return res.status(201).json({ ok: true, ...record });
    } catch (error) {
      removeQuietly(uploaded);
      for (const file of created) removeQuietly(file);
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

export default router;
