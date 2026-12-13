import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import env from '../config/env.js';
import { uploadRootDir } from '../middleware/upload.js';
import { removeQuietly } from './media.js';

/* --------------------------------------------------------------------------
   MEDIA STORAGE

   The API has two storage adapters behind one interface:

     cloudinary   the production adapter. Every file the upload pipeline
                  produces (the framed image or transcoded video, the untouched
                  original, the poster frame) is uploaded to Cloudinary and the
                  local working copy is deleted. Nothing that has to survive a
                  restart is ever left on Render's ephemeral disk.

     mock         the local adapter. Files stay in `server/uploads` and are
                  served by Express at `/uploads/*`, which is exactly how the
                  project worked before. It is used for local development, for
                  tests, and as an honest fallback when Cloudinary credentials
                  have not been supplied yet -- an upload never fails only
                  because the cloud is not set up.

   The adapter is chosen once, at boot, from the environment (see
   `config/env.js`):

     MEDIA_DRIVER=auto        Cloudinary when configured, mock otherwise
     MEDIA_DRIVER=cloudinary  Cloudinary or refuse to boot
     MEDIA_DRIVER=mock        local disk only

   The upload routes never branch on this. They build a local file, hand the
   finished media record to `publishMedia`, and get back the record the API
   and the admin panel already understand -- with `path`/`url` pointing at a
   Cloudinary URL in production and at `/uploads/...` in development.

   No Cloudinary SDK is used: the signed upload API is a documented HTTPS
   endpoint, so this stays dependency-free and behaves the same on Render.
   -------------------------------------------------------------------------- */

const CLOUDINARY_API = 'https://api.cloudinary.com/v1_1';

/** True when the Cloudinary adapter is active for this process. */
export const usesCloudinary = () => env.media.store === 'cloudinary';

/** A short description for the boot log. */
export const storageSummary = () =>
  env.media.store === 'cloudinary'
    ? `cloudinary (${env.cloudinary.cloudName}/${env.cloudinary.folder})`
    : `mock/local disk (${env.uploadDir})${env.media.ephemeral ? ' -- not persistent on Render' : ''}`;

/* ------------------------------------------------------------------ signing */

/**
 * Cloudinary's upload signature: every signed parameter sorted by name, joined
 * as `key=value&...`, with the API secret appended, hashed with SHA-1.
 * `file`, `api_key`, `resource_type`, `cloud_name` and `signature` itself are
 * never part of it.
 */
function signature(params, secret) {
  const toSign = Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${toSign}${secret}`).digest('hex');
}

/** Uploads one local file and returns Cloudinary's description of it. */
async function uploadArtifact(filePath, { resourceType = 'image', folder, tags } = {}) {
  if (!usesCloudinary()) {
    throw new Error('Cloudinary is not configured');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signed = { timestamp, folder: folder || env.cloudinary.folder };
  if (tags) signed.tags = tags;

  const form = new FormData();
  form.append('api_key', env.cloudinary.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', signed.folder);
  if (tags) form.append('tags', tags);
  form.append('signature', signature(signed, env.cloudinary.apiSecret));

  /* A Blob backed by the file on disk keeps a 100 MB video out of memory. */
  const blob =
    typeof fs.openAsBlob === 'function'
      ? await fs.openAsBlob(filePath)
      : new Blob([await fsp.readFile(filePath)]);
  form.append('file', blob, path.basename(filePath));

  let response;
  try {
    response = await fetch(`${CLOUDINARY_API}/${env.cloudinary.cloudName}/auto/upload`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(120_000)
    });
  } catch (error) {
    throw Object.assign(
      new Error(`Cloudinary upload failed: ${error.message}`),
      { status: 502 }
    );
  }

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok || !data.secure_url) {
    const detail = data?.error?.message || text.slice(0, 300) || `HTTP ${response.status}`;
    throw Object.assign(new Error(`Cloudinary upload failed: ${detail}`), { status: 502 });
  }

  return {
    provider: 'cloudinary',
    url: data.secure_url,
    publicId: data.public_id,
    resourceType: data.resource_type || resourceType,
    format: data.format || '',
    width: data.width ?? null,
    height: data.height ?? null,
    duration: data.duration ?? null,
    bytes: data.bytes ?? null
  };
}

/** Removes an asset. Failures are logged and dropped, never thrown. */
export async function destroyArtifact({ publicId, resourceType = 'image' } = {}) {
  if (!usesCloudinary() || !publicId) return false;

  const timestamp = Math.floor(Date.now() / 1000);
  const signed = { public_id: publicId, timestamp };
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: env.cloudinary.apiKey,
    signature: signature(signed, env.cloudinary.apiSecret)
  });

  try {
    const response = await fetch(
      `${CLOUDINARY_API}/${env.cloudinary.cloudName}/${resourceType}/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(15_000)
      }
    );
    return response.ok;
  } catch (error) {
    console.warn(`[media] Cloudinary delete failed for ${publicId}: ${error.message}`);
    return false;
  }
}

/* ------------------------------------------------------------ path handling */

/** True for a URL that is already hosted somewhere (Cloudinary, CDN). */
export const isRemoteUrl = value => /^https?:\/\//i.test(String(value || ''));

/** True for a Cloudinary delivery URL, the only remote source a crop accepts. */
export const isCloudinaryUrl = value =>
  /^https:\/\/res\.cloudinary\.com\//i.test(String(value || ''));

/** Maps a served `/uploads/name` path to the file on disk, safely. */
export function localPathFor(served) {
  const relative = String(served || '').replace(/^\/uploads\/?/, '');
  if (!relative) return null;
  const resolved = path.resolve(uploadRootDir, relative);
  /* A stored record can never be allowed to point outside the upload root. */
  if (resolved !== uploadRootDir && !resolved.startsWith(uploadRootDir + path.sep)) return null;
  return resolved;
}

/** Picks the Cloudinary resource type from the file extension/record kind. */
function resourceTypeFor(servedPath, kind) {
  if (kind === 'video') return 'video';
  const ext = path.extname(String(servedPath || '').toLowerCase());
  if (['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'].includes(ext)) return 'video';
  if (['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.heic', '.heif'].includes(ext)) return 'image';
  return 'raw';
}

/**
 * Uploads one artifact referenced by a media record.
 * Remote URLs pass through unchanged, so re-publishing a record that already
 * points at Cloudinary is a no-op.
 */
async function publishArtifact(servedPath, { kind, tags, published }) {
  if (!servedPath) return { url: '', publicId: '' };
  if (isRemoteUrl(servedPath)) return { url: servedPath, publicId: '' };

  const filePath = localPathFor(servedPath);
  if (!filePath || !fs.existsSync(filePath)) return { url: servedPath, publicId: '' };

  const result = await uploadArtifact(filePath, {
    resourceType: resourceTypeFor(servedPath, kind),
    folder: env.cloudinary.folder,
    tags
  });

  published.push({ publicId: result.publicId, resourceType: result.resourceType });
  removeQuietly(filePath);
  return { url: result.url, publicId: result.publicId };
}

/**
 * Publishes a finished upload record through the active adapter.
 *
 * In mock mode the record is returned untouched (the files are already in
 * `server/uploads`). In Cloudinary mode every local artifact is replaced with
 * its secure URL and the local working copy is deleted. If any upload fails,
 * the assets already published for this request are removed again, so a
 * half-published record is never returned.
 */
export async function publishMedia(media) {
  if (!media) return media;

  if (!usesCloudinary()) {
    return { ...media, provider: 'local' };
  }

  /* Only the files this request produced are safe to delete. A record that
     already points at Cloudinary is passed through. */
  const published = [];
  try {
    const main = await publishArtifact(media.path, {
      kind: media.kind,
      tags: ['gymboxx', media.kind || 'media'],
      published
    });
    const original =
      media.original && media.original !== media.path
        ? (await publishArtifact(media.original, {
            kind: media.kind,
            tags: ['gymboxx', 'original'],
            published
          })).url
        : media.original
          ? main.url
          : '';
    const poster = media.poster
      ? (await publishArtifact(media.poster, {
          kind: 'image',
          tags: ['gymboxx', 'poster'],
          published
        })).url
      : '';

    return {
      ...media,
      provider: 'cloudinary',
      /* The public id of the main artifact, useful for admin tooling. */
      publicId: main.publicId,
      path: main.url,
      url: main.url,
      original,
      originalUrl: original,
      poster,
      posterUrl: poster
    };
  } catch (error) {
    /* Roll back the artifacts this request already uploaded. */
    for (const artifact of published) {
      await destroyArtifact(artifact);
    }
    throw error;
  }
}

/* --------------------------------------------------------- remote re-cropping */

const KNOWN_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.heic', '.heif',
  '.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'
]);

/**
 * Downloads a Cloudinary asset to a temporary file so the existing sharp /
 * ffmpeg pipeline can re-frame it. Only Cloudinary delivery URLs are accepted,
 * which keeps this from becoming an arbitrary-URL fetcher (SSRF).
 *
 * The caller owns the returned path and must delete it.
 */
export async function downloadRemoteMedia(url) {
  if (!isCloudinaryUrl(url)) {
    throw Object.assign(new Error('Only Cloudinary media can be re-cropped remotely'), { status: 400 });
  }

  const parsed = new URL(url);
  const ext = path.extname(parsed.pathname).toLowerCase();
  const extension = KNOWN_EXTENSIONS.has(ext) ? ext : '.bin';
  const target = path.join(os.tmpdir(), `gymboxx-remote-${crypto.randomUUID()}${extension}`);

  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw Object.assign(
      new Error(`The source media could not be downloaded (HTTP ${response.status})`),
      { status: 502 }
    );
  }

  await fsp.writeFile(target, Buffer.from(await response.arrayBuffer()));
  return target;
}

export default {
  usesCloudinary,
  storageSummary,
  publishMedia,
  destroyArtifact,
  isRemoteUrl,
  isCloudinaryUrl,
  localPathFor,
  downloadRemoteMedia
};
