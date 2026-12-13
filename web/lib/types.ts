/* Shared types for the GYMBOXX API payloads. */

export type Tone = 'lime' | 'cobalt' | 'bone' | 'ink' | 'chrome';

export interface Offer {
  _id: string;
  label: string;
  tone: 'lime' | 'plain';
  position: number;
  published: boolean;
}

export interface TrainerFact {
  label: string;
  value: string;
}

export interface Trainer {
  _id: string;
  name: string;
  role: string;
  quote: string;
  bio: string;
  focus: string[];
  facts: TrainerFact[];
  image: string;
  alt: string;
  position: number;
  published: boolean;
  isPlaceholder: boolean;
}

export interface Review {
  _id: string;
  name: string;
  email: string;
  rating: number;
  text: string;
  role: string;
  date: string;
  photo: string;
  photoName: string;
  status: 'pending' | 'approved' | 'rejected';
  featured: boolean;
  tone: Tone;
  moderationNote: string;
  publishedAt: string | null;
  createdAt: string;
}

export interface GalleryItem {
  _id: string;
  image: string;
  caption: string;
  alt: string;
  position: number;
  published: boolean;
  /** The mosaic position the frame was framed for. Empty on a legacy entry. */
  slot?: string;
  /** width / height of the stored file, so the public tile can match it. */
  ratio?: number | null;
}

export interface SocialPost {
  _id: string;
  platform: 'instagram' | 'youtube';
  index: string;
  title: string;
  caption: string;

  /* Where the card's media comes from.
     `null` means a legacy record written before media sources existed. */
  mediaType: SocialMediaType | null;

  /* Canonical media fields. */
  image: string;
  video: string;
  cover: string;

  /* Original fields, still written and read. */
  thumb: string;
  preview: string;
  url: string;
  embed: string;

  tone: Tone;
  position: number;
  published: boolean;
}

/** The ways a social card can carry media. */
export type SocialMediaType = 'image' | 'video' | 'instagram' | 'youtube';

/** The normalised media the public renderer actually uses.
 *  Added by the API so a legacy record and a new one read the same way. */
export interface ResolvedSocialMedia {
  kind: SocialMediaType | null;
  image: string;
  video: string;
  cover: string;
  url: string;
}

/** What the upload endpoint returns, including the browser-compatibility
 *  verdict for the file it just stored. */
export interface UploadResult {
  kind: 'image' | 'video';
  mime: string;
  path: string;
  url: string;
  name: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  /** False when a browser is unlikely to play the file as stored. */
  playable: boolean;
  /** True when the API converted the file (HEIC→JPEG, MOV→MP4). */
  converted: boolean;
  /** The untouched original, when a conversion or a crop was made. */
  original: string;
  /** Full URL of the untouched original, for restoring a crop. */
  originalUrl: string;
  /** The cover still taken out of a clip, when one was asked for. */
  poster: string;
  posterUrl: string;
  /** The window inside the original that was kept, each axis 0–1. */
  crop: { x: number; y: number; w: number; h: number } | null;
  /** The slot this was framed for — the registry entry that chose the ratio. */
  purpose: string;
  /** portrait / landscape / square / wide / panoramic, as the CSS names it. */
  shape: string;
  /** width / height of the stored file. */
  ratio: number;
  /** True when the stored file is the cropped derivative, not the original. */
  cropped: boolean;
  warning: string;
  reason?: string;
}

export interface Testimonial {
  _id: string;
  index: string;
  name: string;
  caption: string;
  thumb: string;
  alt: string;
  preview: string;
  url: string;
  tone: Tone;
  position: number;
  published: boolean;
}

export interface EquipmentItem {
  _id: string;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  position: number;
  published: boolean;
  /** The plate's fixed slot, and the shape the stored file was cropped to. */
  slot?: string;
  ratio?: number | null;
}

/** One pass in the membership quote window — CMS-editable in the admin panel. */
export interface MembershipTier {
  name: string;
  validity: string;
  price: string;
  benefits: string[];
  note: string;
}

/** Contact details the membership page and WhatsApp CTA read. */
export interface MembershipSettings {
  whatsapp: string;
  phone: string;
  whatsappMessage: string;
}

/** A proof point on the About page — CMS-editable in the admin panel. */
export interface Achievement {
  _id: string;
  title: string;
  description: string;
  year: string;
  category: string;
  image: string;
  alt: string;
  icon: '' | 'star' | 'asterisk' | 'pin' | 'expand' | 'arrow';
  position: number;
  published: boolean;
}

export interface SiteCopy {
  site: {
    name: string;
    tagline: string;
    location: string;
    email: string;
    instagram: string;
    instagramHandle: string;
    youtube: string;
    address: string;
    /** Every phone line the gym answers on, as it should be dialled. */
    phones: string[];
    hours: string;
    hoursNote: string;
    mapUrl: string;
    footerNote: string;
    whatsapp: string;
    phone: string;
  };
  hero: {
    eyebrow: string;
    titleLines: string[];
    italicLine: number;
    sub: string;
    ctaPrimary: string;
    ctaSecondary: string;
    poster: string;
    video: string;
    filmTag: string;
  };
  premise: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    lead: string;
    body: string;
    principles: { title: string; body: string }[];
  };
  training: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    intro: string;
    items: { title: string; body: string; meta: string }[];
    foot: string;
    footLink: string;
  };
  equipment: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    noteBody: string;
    fine: string;
  };
  trainers: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    intro: string;
    hint: string;
  };
  gallery: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    noteBody: string;
    tileNumber: string;
    tileLines: string[];
    tileFoot: string;
    fine: string;
  };
  reviews: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    noteBody: string;
    noteBody2: string;
  };
  social: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    noteBody: string;
    foot: string;
  };
  membership: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    copy: string;
    ctaPrimary: string;
    ctaSecondary: string;
    benefits: string[];
    tiers?: MembershipTier[];
    fine: string;
    whatsappMessage: string;
  };
  join: {
    label: string;
    note: string;
    heading: string[];
    italicLine: number;
    copy: string;
    ctaPrimary: string;
    ctaSecondary: string;
    fineprint: string;
  };
  about: AboutCopy;
}

/* --------------------------------------------------------------------------
   The About page copy. Everything is editable in the admin panel, so the
   shape mirrors the fields of that editor — unknown keys are tolerated by the
   public render through a cast in `app/about/page.tsx`.
   -------------------------------------------------------------------------- */

export interface AboutCopy {
  [key: string]: unknown;
}

export interface SitePayload {
  content: SiteCopy;
  offers: Offer[];
  trainers: Trainer[];
  gallery: GalleryItem[];
  social: { instagram: SocialPost[]; youtube: SocialPost[] };
  testimonials: Testimonial[];
  equipment: EquipmentItem[];
  achievements: Achievement[];
  reviews: Review[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'editor';
}

export interface DashboardStats {
  reviews: { total: number; pending: number; approved: number; rejected: number };
  trainers: number;
  enquiries: { total: number; new: number };
  content: { gallery: number; social: number };
}

export interface ActivityEntry {
  _id: string;
  type: string;
  message: string;
  actor: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

export interface Enquiry {
  _id: string;
  name: string;
  email: string;
  phone: string;
  goal: string;
  message: string;
  source: string;
  status: 'new' | 'contacted' | 'closed';
  note: string;
  createdAt: string;
}

export interface ListResponse<T> {
  ok: boolean;
  items: T[];
  total: number;
  page: number;
  limit: number;
  counts?: Record<string, number>;
}
