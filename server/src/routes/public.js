import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { Review } from '../models/Review.js';
import { Enquiry } from '../models/Enquiry.js';
import { validate } from '../middleware/validate.js';
import { enquirySchema, reviewSubmitSchema } from '../validators/schemas.js';
import { upload } from '../middleware/upload.js';
import { HttpError } from '../middleware/error.js';
import env from '../config/env.js';
import { logActivity } from '../lib/activity.js';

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
const enquiryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests from this connection. Try again later.' }
});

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

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: 'Too many uploads from this connection. Try again later.' }
});

/**
 * Upload for the optional profile photo on a review.
 *
 * The file type and size are checked by the upload middleware, the name on
 * disk is randomised, and the endpoint is rate limited. The returned path is
 * stored on the review record — nothing is published until it is approved.
 */
router.post('/upload', uploadLimiter, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, 'No file was uploaded');

    res.status(201).json({
      ok: true,
      path: `/uploads/${req.file.filename}`,
      url: `${env.publicUrl}/uploads/${req.file.filename}`,
      name: req.file.originalname,
      size: req.file.size
    });
  } catch (error) {
    next(error);
  }
});

export default router;
