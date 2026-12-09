import { ZodError } from 'zod';

/* --------------------------------------------------------------------------
   Validation middleware.

   Every mutating request body is parsed by a Zod schema before it reaches a
   controller. Unknown keys are stripped, so a client cannot smuggle fields
   such as `status` or `_id` into a create call.
   -------------------------------------------------------------------------- */

export const validate = schema => (req, _res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params
    });
    req.valid = parsed;
    // Replace the raw payload with the parsed, sanitised one.
    if (parsed.body !== undefined) req.body = parsed.body;
    next();
  } catch (error) {
    if (error instanceof ZodError) {
      const fields = {};
      for (const issue of error.issues) {
        const key = issue.path.join('.') || 'form';
        if (!fields[key]) fields[key] = issue.message;
      }
      return _res.status(422).json({
        ok: false,
        error: 'Some details need fixing',
        fields
      });
    }
    next(error);
  }
};
