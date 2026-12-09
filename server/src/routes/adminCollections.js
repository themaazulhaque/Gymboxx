import { Router } from 'express';
import { Review, REVIEW_STATUS } from '../models/Review.js';
import { Enquiry } from '../models/Enquiry.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import {
  listQuerySchema,
  reviewModerateSchema,
  reviewUpdateSchema
} from '../validators/schemas.js';
import { logActivity, actorOf } from '../lib/activity.js';

const router = Router();
router.use(requireAuth);

/* ---------------------------------------------------------------- reviews */

router.get('/reviews', validate(listQuerySchema), async (req, res, next) => {
  try {
    const filter = {};
    const { status, search } = req.query;
    if (status && REVIEW_STATUS.includes(status)) filter.status = status;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { text: rx }];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const [items, total, counts] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Review.countDocuments(filter),
      Promise.all(
        REVIEW_STATUS.map(async status => [status, await Review.countDocuments({ status })])
      )
    ]);

    res.json({
      ok: true,
      items,
      total,
      page,
      limit,
      counts: Object.fromEntries(counts)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/reviews/:id', async (req, res, next) => {
  try {
    const item = await Review.findById(req.params.id).lean();
    if (!item) throw new HttpError(404, 'That review could not be found');
    res.json({ ok: true, item });
  } catch (error) {
    next(error);
  }
});

/** Full edit — used by the admin detail panel. */
router.patch('/reviews/:id', requireRole('owner', 'admin', 'editor'), validate(reviewUpdateSchema), async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) throw new HttpError(404, 'That review could not be found');

    const wasApproved = review.status === 'approved';
    review.set({ ...req.valid.body });
    if (!wasApproved && review.status === 'approved' && !review.publishedAt) {
      review.publishedAt = new Date();
    }
    review.moderatedBy = req.user._id;
    review.moderatedAt = new Date();
    await review.save();

    await logActivity({
      type: 'review.approved',
      message: `Review from ${review.name} edited`,
      actor: actorOf(req),
      targetType: 'review',
      targetId: review._id.toString()
    });

    res.json({ ok: true, item: review });
  } catch (error) {
    next(error);
  }
});

/** Approve / reject / return to pending. */
router.post('/reviews/:id/status', requireRole('owner', 'admin', 'editor'), validate(reviewModerateSchema), async (req, res, next) => {
  try {
    const { status, moderationNote } = req.valid.body;
    const review = await Review.findById(req.params.id);
    if (!review) throw new HttpError(404, 'That review could not be found');

    review.status = status;
    review.moderationNote = moderationNote;
    review.moderatedBy = req.user._id;
    review.moderatedAt = new Date();
    review.publishedAt = status === 'approved' ? review.publishedAt || new Date() : null;
    await review.save();

    await logActivity({
      type: status === 'approved' ? 'review.approved' : status === 'rejected' ? 'review.rejected' : 'review.submitted',
      message: `Review from ${review.name} ${status === 'approved' ? 'approved and published' : status === 'rejected' ? 'rejected' : 'returned to pending'}`,
      actor: actorOf(req),
      targetType: 'review',
      targetId: review._id.toString()
    });

    res.json({ ok: true, item: review });
  } catch (error) {
    next(error);
  }
});

router.delete('/reviews/:id', requireRole('owner', 'admin'), async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) throw new HttpError(404, 'That review could not be found');
    await review.deleteOne();

    await logActivity({
      type: 'review.deleted',
      message: `Review from ${review.name} deleted`,
      actor: actorOf(req),
      targetType: 'review',
      targetId: req.params.id
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/* -------------------------------------------------------------- enquiries */

router.get('/enquiries', validate(listQuerySchema), async (req, res, next) => {
  try {
    const filter = {};
    const { status, search } = req.query;
    if (status) filter.status = status;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { goal: rx }, { message: rx }];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const [items, total, counts] = await Promise.all([
      Enquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Enquiry.countDocuments(filter),
      Promise.all(
        ['new', 'contacted', 'closed'].map(async status => [status, await Enquiry.countDocuments({ status })])
      )
    ]);

    res.json({
      ok: true,
      items,
      total,
      page,
      limit,
      counts: Object.fromEntries(counts)
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/enquiries/:id', requireRole('owner', 'admin', 'editor'), async (req, res, next) => {
  try {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) throw new HttpError(404, 'That enquiry could not be found');

    if (req.body?.status) {
      if (!['new', 'contacted', 'closed'].includes(req.body.status)) {
        throw new HttpError(422, 'Choose a valid status');
      }
      enquiry.status = req.body.status;
    }
    if (typeof req.body?.note === 'string') enquiry.note = req.body.note.slice(0, 1000);
    await enquiry.save();

    await logActivity({
      type: 'enquiry.updated',
      message: `Enquiry from ${enquiry.name} marked ${enquiry.status}`,
      actor: actorOf(req),
      targetType: 'enquiry',
      targetId: enquiry._id.toString()
    });

    res.json({ ok: true, item: enquiry });
  } catch (error) {
    next(error);
  }
});

router.delete('/enquiries/:id', requireRole('owner', 'admin'), async (req, res, next) => {
  try {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) throw new HttpError(404, 'That enquiry could not be found');
    await enquiry.deleteOne();

    await logActivity({
      type: 'enquiry.updated',
      message: `Enquiry from ${enquiry.name} deleted`,
      actor: actorOf(req),
      targetType: 'enquiry',
      targetId: req.params.id
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
