import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { logActivity, actorOf } from '../lib/activity.js';

/**
 * Builds a REST router for one collection.
 *
 * Every route is behind `requireAuth`, so nothing is readable or writable
 * without a valid session cookie. `canWrite` optionally narrows write access
 * to specific roles (editors may moderate, owners may also delete accounts).
 */
export const crudRouter = ({
  model,
  schema,
  updateSchema,
  listQuery = schema.optional(),
  searchFields = [],
  sort = { position: 1, createdAt: -1 },
  activity,
  activityType = 'content.updated',
  canWrite = ['owner', 'admin', 'editor'],
  afterList,
  /* Runs before a create, and may add fields the administrator never supplies —
     the layout's own slot assignment lives here so the system owns it. */
  beforeCreate
}) => {
  const router = Router();
  router.use(requireAuth);

  const label = model.modelName.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

  /* ------------------------------------------------------------ list all */
  router.get('/', validateList(listQuery), async (req, res, next) => {
    try {
      const filter = {};
      const { status, search, platform } = req.validQuery || {};

      if (status && model.schema.path('status')) filter.status = status;
      if (platform && model.schema.path('platform')) filter.platform = platform;

      if (search) {
        const rx = new RegExp(escapeRegex(search), 'i');
        const or = searchFields.map(field => ({ [field]: rx }));
        if (or.length) filter.$or = or;
      }

      const page = Math.max(1, Number(req.validQuery?.page) || 1);
      const limit = Math.min(200, Math.max(1, Number(req.validQuery?.limit) || 100));

      const [items, total] = await Promise.all([
        model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
        model.countDocuments(filter)
      ]);

      const payload = afterList ? await afterList(items, req) : items;
      res.json({ ok: true, items: payload, total, page, limit });
    } catch (error) {
      next(error);
    }
  });

  /* ----------------------------------------------------------- single item */
  router.get('/:id', async (req, res, next) => {
    try {
      const item = await model.findById(req.params.id).lean();
      if (!item) throw new HttpError(404, `That ${label} could not be found`);
      res.json({ ok: true, item });
    } catch (error) {
      next(error);
    }
  });

  /* --------------------------------------------------------------- create */
  router.post('/', requireRole(...canWrite), validateBody(schema), async (req, res, next) => {
    try {
      const payload = { ...req.valid.body };
      if (model.schema.path('position') && payload.position === undefined) {
        /* Append after the highest existing order, not merely count documents:
           deleted entries, hidden entries and gaps must not create ties. */
        const highest = await model.findOne().sort({ position: -1 }).lean();
        const currentMax = Number((highest || {}).position);
        payload.position = Number.isFinite(currentMax) && currentMax >= 0 ? currentMax + 1 : 0;
      }
      const item = await model.create(beforeCreate ? await beforeCreate(payload) : payload);

      if (activity) {
        await logActivity({
          type: activityType,
          message: activity.created(item, req),
          actor: actorOf(req),
          targetType: label,
          targetId: item._id.toString()
        });
      }

      res.status(201).json({ ok: true, item });
    } catch (error) {
      next(error);
    }
  });

  /* --------------------------------------------------------------- update */
  router.patch('/:id', requireRole(...canWrite), validateBody(updateSchema), async (req, res, next) => {
    try {
      const item = await model.findById(req.params.id);
      if (!item) throw new HttpError(404, `That ${label} could not be found`);

      /* Blank optional fields arrive as omitted/undefined; never overwrite an
         existing value with undefined. Explicit zero remains a real value. */
      const patch = Object.fromEntries(
        Object.entries(req.valid.body || {}).filter(([, value]) => value !== undefined)
      );
      item.set(patch);
      await item.save();

      if (activity) {
        await logActivity({
          type: activityType,
          message: activity.updated(item, req),
          actor: actorOf(req),
          targetType: label,
          targetId: item._id.toString()
        });
      }

      res.json({ ok: true, item });
    } catch (error) {
      next(error);
    }
  });

  /* --------------------------------------------------------------- delete */
  router.delete('/:id', requireRole('owner', 'admin'), async (req, res, next) => {
    try {
      const item = await model.findById(req.params.id);
      if (!item) throw new HttpError(404, `That ${label} could not be found`);

      await item.deleteOne();

      if (activity) {
        await logActivity({
          type: activityType,
          message: activity.deleted(item, req),
          actor: actorOf(req),
          targetType: label,
          targetId: req.params.id
        });
      }

      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
};

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* Small helpers so the route file stays declarative. */
const validateBody = schema => (req, res, next) => {
  req.body = req.body && typeof req.body === 'object' ? req.body : {};
  const result = schema.safeParse({ body: req.body });
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || 'form';
      if (!fields[key]) fields[key] = issue.message;
    }
    return res.status(422).json({ ok: false, error: 'Some details need fixing', fields });
  }
  req.valid = result.data;
  req.body = result.data.body;
  next();
};

const validateList = schema => (req, res, next) => {
  req.validQuery = req.query || {};
  if (!schema) return next();
  const result = schema.safeParse({ query: req.query });
  if (!result.success) return res.status(422).json({ ok: false, error: 'Invalid filters' });
  req.validQuery = result.data.query || {};
  next();
};
