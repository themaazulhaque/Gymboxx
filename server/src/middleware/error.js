import multer from 'multer';
import mongoose from 'mongoose';
import env from '../config/env.js';

/* --------------------------------------------------------------------------
   Error handling.

   Every error that reaches the client is a deliberate, readable message.
   Stack traces and driver internals never leave the process.
   -------------------------------------------------------------------------- */

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (req, res) => {
  res.status(404).json({ ok: false, error: `No route for ${req.method} ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity
export const errorHandler = (err, req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';
  let details;

  if (err instanceof multer.MulterError) {
    status = 400;
    const imageLimit = Math.round(env.maxUploadBytes / (1024 * 1024));
    const videoLimit = Math.round(env.maxVideoBytes / (1024 * 1024));
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `That file is too large. Images are limited to ${imageLimit} MB and video to ${videoLimit} MB.`
        : err.userMessage || err.field || 'Upload failed';
    details = { code: err.code };
  } else if (err.type === 'entity.too.large') {
    /* body-parser refuses an oversized JSON or form post before any route
       sees it. The status is the useful part; the message stays human. */
    status = 413;
    message = 'That request is too large.';
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 422;
    message = 'Some details need fixing';
    details = { fields: Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) };
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = 'That record could not be found';
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with those details already exists';
    details = { fields: err.keyValue };
  }

  if (status >= 500) {
    console.error('[error]', req.method, req.originalUrl, err);
    message = 'Something went wrong on the server';
  }

  res.status(status).json({ ok: false, error: message, ...(details ? { details } : {}) });
};
