import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import env from '../config/env.js';
import { IMAGE_MIME, VIDEO_MIME, HEIC_MIME, safeName } from '../lib/media.js';

/* --------------------------------------------------------------------------
   Uploads.

   Files are written to `server/uploads/` and served by Express at `/uploads`.
   Names are randomised — the original filename is never used on disk, so a
   hostile filename cannot escape the directory or overwrite a real file.

   Two policies live here:

     `upload`      images only, the original limit. Used by the public review
                   photo endpoint, where nothing larger than a portrait belongs.
     `uploadAny`   images plus video, a larger ceiling. Used by the admin media
                   manager, which has to accept iPhone HEIC stills and MOV
                   video.

   The extension check here is deliberately permissive: the real type is read
   from the file's magic bytes in the route handler, so an accepted extension
   is only a first pass and a wrong one is rejected there.
   -------------------------------------------------------------------------- */

/* Resolved from this file, not from `process.cwd()`. The API is started from
   several places — a supervisor in the repo root, a script in `server/`, a
   packaged deploy — and a `cwd`-relative path silently sends uploads to a
   different directory than the one Express serves, so nothing loads and the
   records point at files nobody can reach. Anchoring it here keeps writes and
   reads in one place whatever starts the process. */
const uploadRoot = path.resolve(import.meta.dirname, '..', '..', env.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });

/** Extensions the first-pass filter accepts, by media family. */
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.heic', '.heif']);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv']);

const ALLOWED = new Map([
  ['image/jpeg', '.jpg'],
  ['image/pjpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
  ['image/gif', '.gif'],
  ['image/heic', '.heic'],
  ['image/heif', '.heif'],
  ['image/heic-sequence', '.heic'],
  ['image/heif-sequence', '.heif']
]);

/** iPhone exports commonly arrive with these MIME types, which are images. */
const IPHONE_STILL_MIME = new Set([
  ...HEIC_MIME.keys(),
  'image/heic-sequence',
  'image/heif-sequence'
]);

/** Everything the media manager accepts, images first then video. */
const MEDIA_MIME = new Map([
  ...ALLOWED,
  ...VIDEO_MIME,
  /* iPhone/QuickTime variants that different browsers report differently. */
  ['video/quicktime', '.mov'],
  ['video/mov', '.mov'],
  ['application/mp4', '.mp4'],
  ['video/x-msvideo', '.avi']
]);

/** MIME types a browser can play, used to decide about transcoding. */
export const BROWSER_PLAYABLE = new Set(['video/mp4', 'video/webm']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadRoot),
  filename: (_req, file, cb) => {
    /* The detected type is not known yet here; the handler renames if it
       disagrees with what this first pass assumed. */
    const ext = MEDIA_MIME.get(file.mimetype) || path.extname(file.originalname).toLowerCase() || '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  }
});

/** Rejects an upload before anything is written to disk. */
const reject = (message, code = 'LIMIT_UNEXPECTED_FILE') => {
  const error = new multer.MulterError(code, message);
  return error;
};

const imageFilter = (_req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  /* HEIC files from an iPhone often carry no usable MIME type at all, so the
     extension is allowed to vouch for the family here — the route handler
     still reads the bytes. */
  const byMime = ALLOWED.has(file.mimetype) || IPHONE_STILL_MIME.has(file.mimetype);
  const byExtension = IMAGE_EXT.has(extension);

  if (!byMime && !byExtension) {
    return cb(rejectUnsupported('Only JPG, PNG, WebP, AVIF or GIF images are allowed.'));
  }
  cb(null, true);
};

const mediaFilter = (_req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const byMime =
    MEDIA_MIME.has(file.mimetype) ||
    IPHONE_STILL_MIME.has(file.mimetype) ||
    file.mimetype === '' ||
    file.mimetype === 'application/octet-stream';
  const byExtension = IMAGE_EXT.has(extension) || VIDEO_EXT.has(extension);

  if (!byMime && !byExtension) {
    return cb(rejectUnsupported('Only images (JPG, PNG, WebP, AVIF, HEIC, HEIF) or video (MP4, MOV, M4V, WebM) are allowed.'));
  }
  cb(null, true);
};

/* Multer error with a message that survives to the client. */
const rejectUnsupported = message => {
  const error = new multer.MulterError('LIMIT_UNEXPECTED_FILE', message);
  error.userMessage = message;
  return error;
};

/** The image-only upload used by public endpoints. */
export const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: imageFilter
});

/** Images plus video, for the admin media manager. */
export const uploadAny = multer({
  storage,
  limits: { fileSize: env.maxVideoBytes, files: 1 },
  fileFilter: mediaFilter
});

export const uploadRootDir = uploadRoot;

/** Accept lists for the browser file pickers. */
export const IMAGE_ACCEPT = [
  'image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/heic', 'image/heif'
].join(',');

export const VIDEO_ACCEPT = ['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm'].join(',');

export { reject };