import { z } from 'zod';
import { youtubeVideoId } from '../lib/youtube.js';

const trimmed = (max) => z.string().trim().max(max);
const requiredText = (max, label) =>
  trimmed(max).min(1, `${label} is required`);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(160)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string().min(1, 'Password is required').max(200)
  })
});

export const setupSchema = z.object({
  body: z.object({
    email,
    password: z
      .string()
      .min(10, 'Use at least 10 characters')
      .max(200)
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/\d/, 'Include a number'),
    name: trimmed(120).min(1, 'Name is required')
  })
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(10, 'Use at least 10 characters')
      .max(200)
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/\d/, 'Include a number')
  })
});

export const reviewSubmitSchema = z.object({
  body: z.object({
    name: requiredText(80, 'Full name'),
    email,
    rating: z.coerce.number().int().min(1, 'Choose a star rating').max(5, 'Choose a star rating'),
    text: requiredText(2000, 'Review'),
    photo: trimmed(500).optional().default(''),
    photoName: trimmed(200).optional().default('')
  })
});

export const reviewUpdateSchema = z.object({
  body: z.object({
    name: trimmed(80).min(1, 'Full name is required').optional(),
    email: email.optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    text: requiredText(2000, 'Review').optional(),
    photo: trimmed(500).optional(),
    photoName: trimmed(200).optional(),
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    featured: z.coerce.boolean().optional(),
    tone: z.enum(['lime', 'cobalt', 'bone']).optional(),
    moderationNote: trimmed(500).optional()
  })
});

export const reviewModerateSchema = z.object({
  body: z.object({
    status: z.enum(['pending', 'approved', 'rejected'], { message: 'Choose a valid status' }),
    moderationNote: trimmed(500).optional().default('')
  })
});

export const trainerSchema = z.object({
  body: z.object({
    name: requiredText(100, 'Name'),
    role: trimmed(160).optional().default('Specialism to be confirmed'),
    quote: trimmed(400).optional().default(''),
    bio: trimmed(2000).optional().default(''),
    focus: z.array(trimmed(80)).max(12).optional().default([]),
    facts: z
      .array(z.object({ label: trimmed(60).min(1), value: trimmed(160).min(1) }))
      .max(12)
      .optional()
      .default([]),
    image: trimmed(500).optional().default(''),
    alt: trimmed(240).optional().default(''),
    position: z.coerce.number().int().min(0).optional(),
    published: z.coerce.boolean().optional(),
    isPlaceholder: z.coerce.boolean().optional()
  })
});

export const trainerUpdateSchema = trainerSchema.extend({
  body: trainerSchema.shape.body.partial()
});

export const enquirySchema = z.object({
  body: z.object({
    name: requiredText(100, 'Name'),
    email,
    phone: trimmed(40).optional().default(''),
    goal: trimmed(200).optional().default(''),
    message: trimmed(2000).optional().default(''),
    source: trimmed(60).optional().default('membership')
  })
});

export const enquiryUpdateSchema = z.object({
  body: z.object({
    status: z.enum(['new', 'contacted', 'closed']).optional(),
    note: trimmed(1000).optional()
  })
});

/* Blank/null/omitted order means append on create / preserve on edit.
   It must not be coerced to zero. */
const optionalPosition = z.preprocess(
  value => (value === '' || value === null || value === undefined ? undefined : value),
  z.coerce.number().int().min(0).optional()
);

export const gallerySchema = z.object({
  body: z.object({
    image: requiredText(500, 'Image'),
    caption: trimmed(160).optional().default(''),
    alt: trimmed(240).optional().default(''),
    position: optionalPosition,
    published: z.coerce.boolean().optional()
  })
});

export const galleryUpdateSchema = z.object({
  body: gallerySchema.shape.body.partial()
});

/* --------------------------------------------------------------------------
   Instagram links

   Only a real Instagram post, reel or TV URL is accepted. The check is on the
   hostname and the path shape, so a link to some other site can never reach
   the embed renderer, and an admin cannot point an embed at an arbitrary URL.
   -------------------------------------------------------------------------- */

const INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'instagr.am',
  'www.instagr.am',
  'ig.me'
]);

/** An Instagram post, reel or IGTV URL. */
export const instagramUrl = () =>
  z
    .string()
    .trim()
    .max(500)
    .refine(
      value => {
        const raw = value.startsWith('http') ? value : `https://${value}`;
        let parsed;
        try {
          parsed = new URL(raw);
        } catch {
          return false;
        }
        if (!INSTAGRAM_HOSTS.has(parsed.hostname.toLowerCase())) return false;
        /* /reel/<id>/, /p/<id>/, /tv/<id>/ and /<user>/reel/<id>/ are the
           shapes Instagram itself can embed. */
        return /\/(reel|p|tv|reels)\/[\w-]+/.test(parsed.pathname);
      },
      {
        message:
          'Paste a public Instagram post, reel or IGTV link — for example https://www.instagram.com/reel/XXXXXXXX/'
      }
    );

/* --------------------------------------------------------------------------
   YouTube links

   Only a real public YouTube video URL is accepted. The id is extracted and
   the embed re-built on `youtube-nocookie.com`, so a link to some other site
   can never reach the embed renderer.
   -------------------------------------------------------------------------- */

/** A public YouTube video URL — watch, share, embed or Shorts link. */
export const youtubeUrl = () =>
  z
    .string()
    .trim()
    .max(500)
    .refine(value => youtubeVideoId(value) !== null, {
      message:
        'Paste a public YouTube video link — for example https://www.youtube.com/watch?v=XXXXXXXXXXX or https://youtu.be/XXXXXXXXXXX'
    });

/** The media source of a social card. */
export const MEDIA_TYPES = ['image', 'video', 'instagram', 'youtube'];

/** The fields a social card carries, before the media-source rules apply. */
const socialBody = z.object({
  platform: z.enum(['instagram', 'youtube']),
  index: trimmed(6).optional().default(''),
  title: trimmed(140).optional().default(''),
  caption: trimmed(160).optional().default(''),

  /* Canonical media fields. */
  mediaType: z
    .enum(MEDIA_TYPES)
    .nullish()
    .default(null),
  image: trimmed(500).optional().default(''),
  video: trimmed(500).optional().default(''),
  cover: trimmed(500).optional().default(''),

  /* Original fields — still accepted so an old record can be re-saved. */
  thumb: trimmed(500).optional().default(''),
  preview: trimmed(500).optional().default(''),
  url: trimmed(500).optional().default(''),
  embed: trimmed(500).optional().default(''),

  tone: z.enum(['cobalt', 'ink', 'lime', 'chrome']).optional().default('cobalt'),
  position: z.coerce.number().int().min(0).optional(),
  published: z.coerce.boolean().optional()
});

/** Media-source rules, shared by create and update. */
const socialRules = (body) =>
  body.superRefine((value, ctx) => {
    /* A null media type means "a legacy record" — leave it alone. */
    if (!value.mediaType) return;

    if (value.mediaType === 'image' && !value.image) {
      ctx.addIssue({
        code: 'custom',
        path: ['image'],
        message: 'Upload an image, or choose a different media source.'
      });
    }

    if (value.mediaType === 'video') {
      if (!value.video) {
        ctx.addIssue({ code: 'custom', path: ['video'], message: 'Upload a video file.' });
      }
      if (!value.cover) {
        ctx.addIssue({
          code: 'custom',
          path: ['cover'],
          message: 'A cover image is shown before the video plays — upload one.'
        });
      }
    }

    if (value.mediaType === 'instagram') {
      if (!value.url) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: 'Paste the Instagram post or reel URL.' });
        return;
      }
      const check = instagramUrl().safeParse(value.url);
      if (!check.success) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: check.error.issues[0].message });
      }
    }

    if (value.mediaType === 'youtube') {
      if (!value.url) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: 'Paste the YouTube video URL.' });
        return;
      }
      const check = youtubeUrl().safeParse(value.url);
      if (!check.success) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: check.error.issues[0].message });
      }
    }
  });

export const socialSchema = z.object({ body: socialRules(socialBody) });

export const socialUpdateSchema = z.object({
  body: socialRules(socialBody.partial())
});

export const testimonialSchema = z.object({
  body: z.object({
    index: trimmed(6).optional().default(''),
    name: trimmed(120).optional().default(''),
    caption: trimmed(160).optional().default(''),
    thumb: trimmed(500).optional().default(''),
    alt: trimmed(240).optional().default(''),
    preview: trimmed(500).optional().default(''),
    url: trimmed(500).optional().default(''),
    tone: z.enum(['cobalt', 'ink', 'lime', 'chrome']).optional().default('cobalt'),
    position: z.coerce.number().int().min(0).optional(),
    published: z.coerce.boolean().optional()
  })
});

export const testimonialUpdateSchema = z.object({
  body: testimonialSchema.shape.body.partial()
});

export const equipmentSchema = z.object({
  body: z.object({
    title: trimmed(100).optional().default(''),
    subtitle: trimmed(140).optional().default(''),
    image: requiredText(500, 'Image'),
    alt: trimmed(240).optional().default(''),
    position: z.coerce.number().int().min(0).optional(),
    published: z.coerce.boolean().optional()
  })
});

export const equipmentUpdateSchema = z.object({
  body: equipmentSchema.shape.body.partial()
});

export const offerSchema = z.object({
  body: z.object({
    label: requiredText(80, 'Label'),
    tone: z.enum(['lime', 'plain']).optional().default('plain'),
    position: z.coerce.number().int().min(0).optional(),
    published: z.coerce.boolean().optional()
  })
});

export const offerUpdateSchema = z.object({
  body: offerSchema.shape.body.partial()
});

/* --------------------------------------------------------------------------
   Membership passes
   One card per tier, in the order shown in `MembershipModal`. All values are
   plain display text; no pricing, checkout or invented plan terms are added.
   -------------------------------------------------------------------------- */

export const membershipTierSchema = z.object({
  name: trimmed(120).min(1, 'Name is required'),
  validity: trimmed(120).optional().default(''),
  price: trimmed(120).optional().default(''),
  benefits: z.array(trimmed(200)).max(12).optional().default([]),
  note: trimmed(500).optional().default('')
});

export const membershipSchema = z.object({
  body: z.object({
    tiers: z.array(membershipTierSchema).max(12)
  })
});

export const contentSchema = z.object({
  body: z.record(z.string(), z.unknown())
});

export const idParamSchema = z.object({
  params: z.object({ id: objectId })
});

export const listQuerySchema = z.object({
  query: z
    .object({
      status: z.string().optional(),
      search: z.string().trim().max(120).optional(),
      platform: z.enum(['instagram', 'youtube']).optional(),
      page: z.coerce.number().int().min(1).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional()
    })
    .optional()
});
