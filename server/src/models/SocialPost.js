import mongoose from 'mongoose';
import { isYouTubeUrl } from '../lib/youtube.js';

export const SOCIAL_PLATFORMS = ['instagram', 'youtube'];

/* --------------------------------------------------------------------------
   MEDIA SOURCES

   `mediaType` records where a card's media actually comes from:

     image      — a photograph uploaded through the admin panel
     video      — a video file uploaded through the admin panel, with a
                  separate cover photograph shown before playback
     instagram  — an external Instagram post/reel URL, rendered through
                  Instagram's own embed
     youtube    — an external YouTube video URL, rendered through
                  YouTube's own embed
     null       — a legacy record from before media sources existed

   `image`, `video` and `cover` are the canonical fields. `thumb`, `preview`,
   `url` and `embed` are the original fields and are still written and read, so
   an entry created by the old admin form keeps working without a migration.
   `resolveMedia()` folds both shapes into one answer for the renderer.
   -------------------------------------------------------------------------- */

export const SOCIAL_MEDIA_TYPES = ['image', 'video', 'instagram', 'youtube'];

const socialPostSchema = new mongoose.Schema(
  {
    platform: { type: String, enum: SOCIAL_PLATFORMS, required: true, index: true },
    index: { type: String, default: '', trim: true, maxlength: 6 },
    title: { type: String, default: '', trim: true, maxlength: 140 },
    caption: { type: String, default: '', trim: true, maxlength: 160 },

    /* Canonical media fields. */
    mediaType: { type: String, enum: SOCIAL_MEDIA_TYPES, default: null, index: true },
    image: { type: String, default: '', trim: true, maxlength: 500 },
    video: { type: String, default: '', trim: true, maxlength: 500 },
    cover: { type: String, default: '', trim: true, maxlength: 500 },

    /* Original fields — kept for backward compatibility. */
    thumb: { type: String, default: '', trim: true, maxlength: 500 },
    preview: { type: String, default: '', trim: true, maxlength: 500 },
    url: { type: String, default: '', trim: true, maxlength: 500 },
    embed: { type: String, default: '', trim: true, maxlength: 500 },

    tone: { type: String, enum: ['cobalt', 'ink', 'lime', 'chrome'], default: 'cobalt' },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

socialPostSchema.index({ platform: 1, position: 1 });

/**
 * Normalises a record into the fields the public renderer needs, folding the
 * legacy shape into the canonical one.
 *
 * Nothing is mutated — this returns a plain object with the effective values so
 * an old record and a new one both produce a usable `kind`, `image`, `video`
 * and `cover`.
 */
export function resolveMedia(doc) {
  const source = doc && typeof doc.toObject === 'function' ? doc.toObject() : doc || {};

  /* An explicit media type always wins. Otherwise infer from the legacy fields:
     a record with a preview clip is a video, one with only a thumbnail is an
     image, one with a YouTube link is a YouTube video, and one with an
     Instagram link is an Instagram embed. */
  let kind = source.mediaType || null;
  if (!kind) {
    if (source.preview) kind = 'video';
    else if (source.image || source.thumb) kind = 'image';
    else if (isYouTubeUrl(source.url || '') || isYouTubeUrl(source.embed || '')) kind = 'youtube';
    else if (source.embed || source.url) kind = 'instagram';
  }

  return {
    ...source,
    mediaKind: kind,
    /* The displayed image: canonical, then the legacy thumbnail. */
    mediaImage: source.image || source.thumb || '',
    /* The playable file: canonical, then the legacy preview clip. */
    mediaVideo: source.video || source.preview || '',
    /* What is shown before a video plays: an explicit cover, else the thumbnail. */
    mediaCover: source.cover || source.thumb || source.image || '',
    /* The external link (Instagram post/reel) when the entry is an embed. */
    mediaUrl: source.url || ''
  };
}

export const SocialPost = mongoose.model('SocialPost', socialPostSchema);