import { z } from 'zod';
import { youtubeVideoId } from '../lib/youtube.js';
import { isSupportedPushEndpoint } from '../lib/pushEndpoint.js';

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

/* A query string cannot distinguish "absent" from "empty": a cleared filter
   arrives as `''`. Treat that as omitted so an empty filter never fails. */
const blankToUndefined = value => (value === '' ? undefined : value);
const pushEndpointSchema = z
  .string()
  .trim()
  .min(1, 'A push endpoint is required')
  .max(2000, 'That endpoint is too long')
  .refine(isSupportedPushEndpoint, 'That is not a supported push service endpoint');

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

/* --------------------------------------------------------------------------
   Web Push

   An endpoint must be an absolute https URL — that is the only shape a push
   service ever issues, and it keeps an attacker from registering something
   that is not a real push endpoint. The keys are the public half of the
   browser's key pair: base64url, bounded length, nothing executable.
   -------------------------------------------------------------------------- */

export const subscriptionSchema = z.object({
  body: z.object({
    endpoint: pushEndpointSchema,
    keys: z.object({
      p256dh: z
        .string()
        .trim()
        .min(20, 'That key is not valid')
        .max(500, 'That key is too long')
        .regex(/^[A-Za-z0-9_-]+={0,2}$/, 'That key is not valid'),
      auth: z
        .string()
        .trim()
        .min(20, 'That key is not valid')
        .max(200, 'That key is too long')
        .regex(/^[A-Za-z0-9_-]+={0,2}$/, 'That key is not valid')
    })
  })
});

export const publicKeySchema = z.object({
  body: z.object({
    endpoint: pushEndpointSchema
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
    /* The mosaic position, and the width/height of the file actually stored.
       Both are written by the website, never chosen by an administrator: the
       position comes from the fixed sequence on create, and the ratio from the
       file the upload returned. A legacy entry has neither and renders from
       its position in the sequence. */
    slot: z
      .union([z.enum(['gallery', 'gallery-tall', 'gallery-cinema', 'gallery-wide']), z.literal('')])
      .optional(),
    ratio: z.coerce.number().min(0.1).max(10).optional(),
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

/** Media-source rules, shared by create and update.
 *
 *  On an update the body is partial: an omitted field means "unchanged", so a
 *  missing `image` or `url` is not an error by itself. The rule only asks for a
 *  field that this request actually carries, and always validates a supplied
 *  link against the chosen source — so an Instagram URL can never be accepted
 *  on a YouTube card, or the reverse. */
const socialRules = (body, { partial = false } = {}) =>
  body.superRefine((value, ctx) => {
    if (partial && Object.keys(value).length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: [],
        message: 'Provide at least one field to update.'
      });
      return;
    }

    /* A null media type means "a legacy record" — leave it alone. */
    if (!value.mediaType) return;

    const given = key => !partial || value[key] !== undefined;

    if (value.mediaType === 'image' && given('image') && !value.image) {
      ctx.addIssue({
        code: 'custom',
        path: ['image'],
        message: 'Upload an image, or choose a different media source.'
      });
    }

    if (value.mediaType === 'video') {
      if (given('video') && !value.video) {
        ctx.addIssue({ code: 'custom', path: ['video'], message: 'Upload a video file.' });
      }
      if (given('cover') && !value.cover) {
        ctx.addIssue({
          code: 'custom',
          path: ['cover'],
          message: 'A cover image is shown before the video plays — upload one.'
        });
      }
    }

    if (value.mediaType === 'instagram') {
      if (!value.url) {
        if (!partial) {
          ctx.addIssue({ code: 'custom', path: ['url'], message: 'Paste the Instagram post or reel URL.' });
        }
        return;
      }
      const check = instagramUrl().safeParse(value.url);
      if (!check.success) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: check.error.issues[0].message });
      }
    }

    if (value.mediaType === 'youtube') {
      if (!value.url) {
        if (!partial) {
          ctx.addIssue({ code: 'custom', path: ['url'], message: 'Paste the YouTube video URL.' });
        }
        return;
      }
      const check = youtubeUrl().safeParse(value.url);
      if (!check.success) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: check.error.issues[0].message });
      }
    }
  });

export const socialSchema = z.object({ body: socialRules(socialBody) });

/** A body with every default removed, so an update only carries what it sent.
 *  `partial()` alone is not enough: Zod still applies a field's default when
 *  the key is absent, which would blank the media of a record being edited. */
const withoutDefaults = schema =>
  z.object(
    Object.fromEntries(
      Object.entries(schema.shape).map(([key, field]) => [
        key,
        typeof field.removeDefault === 'function' ? field.removeDefault() : field
      ])
    )
  );

export const socialUpdateSchema = z.object({
  body: socialRules(withoutDefaults(socialBody).partial(), { partial: true })
});

/* --------------------------------------------------------------------------
   Achievements
   The About-page proof points. Year and category are short display labels, not
   dates or taxonomy the code interprets. `image` and `icon` are both optional:
   a card renders with whichever one the admin supplied.
   -------------------------------------------------------------------------- */

export const achievementSchema = z.object({
  body: z.object({
    title: requiredText(160, 'Title'),
    description: trimmed(600).optional().default(''),
    year: trimmed(20).optional().default(''),
    category: trimmed(80).optional().default(''),
    image: trimmed(500).optional().default(''),
    alt: trimmed(240).optional().default(''),
    icon: z.enum(['', 'star', 'asterisk', 'pin', 'expand', 'arrow']).optional().default(''),
    position: optionalPosition,
    published: z.coerce.boolean().optional()
  })
});

export const achievementUpdateSchema = z.object({
  body: withoutDefaults(achievementSchema.shape.body)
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
  body: withoutDefaults(testimonialSchema.shape.body)
});

export const equipmentSchema = z.object({
  body: z.object({
    title: trimmed(100).optional().default(''),
    subtitle: trimmed(140).optional().default(''),
    image: requiredText(500, 'Image'),
    /* The layout owns the equipment plate's shape; these record what was used. */
    slot: z.union([z.literal('equipment'), z.literal('')]).optional(),
    ratio: z.coerce.number().min(0.1).max(10).optional(),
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

export const membershipSettingsSchema = z.object({
  /* A WhatsApp number is stored as the business typed it. The public link is
     built from its digits, so spaces, dashes and a leading `+` are harmless —
     but a value with too few digits to be a real line is refused here rather
     than saved and then silently hidden from the public page. An empty value
     is always allowed: it means "no WhatsApp button", not a broken one. */
  whatsapp: trimmed(40)
    .optional()
    .default('')
    .refine(
      value => {
        const digits = value.replace(/\D/g, '');
        return digits.length === 0 || (digits.length >= 8 && digits.length <= 15);
      },
      { message: 'Include the country code — 8 to 15 digits.' }
    ),
  phone: trimmed(40)
    .optional()
    .default('')
    .refine(
      value => {
        if (!value) return true;
        if (!/^\+?[\d(][\d().\s-]*$/.test(value)) return false;
        const digits = value.replace(/\D/g, '');
        return digits.length >= 8 && digits.length <= 15;
      },
      { message: 'Enter 8 to 15 phone digits using common phone punctuation.' }
    ),
  whatsappMessage: trimmed(500).optional().default('')
});

export const membershipSchema = z.object({
  body: z.object({
    tiers: z.array(membershipTierSchema).max(12),
    settings: membershipSettingsSchema.optional()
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
      status: z.preprocess(blankToUndefined, z.string().optional()),
      search: z.preprocess(blankToUndefined, z.string().trim().max(120).optional()),
      platform: z.preprocess(blankToUndefined, z.enum(['instagram', 'youtube']).optional()),
      page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).optional()),
      /* The list route clamps to 200; accept that ceiling instead of rejecting
         a larger request with 422. */
      limit: z.preprocess(
        blankToUndefined,
        z.coerce.number().int().min(1).transform(value => Math.min(200, value)).optional()
      )
    })
    .optional()
});
