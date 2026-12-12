/* ==========================================================================
   SEED — migrates the original static content into MongoDB.

   Run once:  npm run seed          (leaves existing data alone)
   Reset:     npm run seed:reset    (wipes the collections first)

   The admin account is created from ADMIN_EMAIL / ADMIN_PASSWORD in `.env`.
   Nothing is hardcoded here, and no default password is ever generated.
   ========================================================================== */

import { connect, disconnect } from '../db/connect.js';
import env from '../config/env.js';
import { User } from '../models/User.js';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';
import { Offer } from '../models/Offer.js';
import { Trainer } from '../models/Trainer.js';
import { GalleryItem } from '../models/GalleryItem.js';
import { SocialPost } from '../models/SocialPost.js';
import { Testimonial } from '../models/Testimonial.js';
import { EquipmentItem } from '../models/EquipmentItem.js';
import { Review } from '../models/Review.js';
import { Activity } from '../models/Activity.js';

const reset = process.argv.includes('--reset');

/* ---------------------------------------------------------- source content */

const OFFERS = [
  { label: 'Live offer', tone: 'lime' },
  { label: 'Membership open', tone: 'plain' },
  { label: 'Your next fitness chapter starts here', tone: 'plain' },
  { label: 'Train stronger', tone: 'plain' },
  { label: 'Join GYMBOXX Reloaded', tone: 'plain' },
  { label: 'Coaching floor / Okhla', tone: 'plain' }
];

const TRAINERS = [
  {
    name: 'Trainer 01',
    role: 'Strength & power · specialism to be confirmed',
    quote: 'The set you don’t want is usually the one that counts.',
    bio: 'Placeholder coaching bio. This is where the trainer’s real experience, certifications and coaching approach will go — written in their own words and checked by the gym before launch.',
    focus: ['Squat / hinge', 'Press', 'Pull'],
    facts: [
      ['Experience', 'To be added'],
      ['Certification', 'To be added'],
      ['Availability', 'By arrangement']
    ],
    image: '/assets/img/trainer-01.jpg',
    alt: 'Placeholder portrait: a man in a blue T-shirt with his arms crossed, standing on gym stairs.'
  },
  {
    name: 'Trainer 02',
    role: 'Technique & mobility · specialism to be confirmed',
    quote: 'Range you can control beats weight you can’t.',
    bio: 'Placeholder coaching bio. Use this space for the trainer’s real specialism, qualifications and the way they build a session. Nothing here is a verified claim yet.',
    focus: ['Squat pattern', 'Mobility', 'Return to training'],
    facts: [
      ['Experience', 'To be added'],
      ['Certification', 'To be added'],
      ['Availability', 'By arrangement']
    ],
    image: '/assets/img/trainer-02.jpg',
    alt: 'Placeholder portrait: a woman with a barbell across her shoulders in a dark gym.'
  },
  {
    name: 'Trainer 03',
    role: 'Conditioning · specialism to be confirmed',
    quote: 'The engine is built on the days you feel flat.',
    bio: 'Placeholder coaching bio. Replace this with the trainer’s verified background, coaching style and the athletes they work best with.',
    focus: ['Engine work', 'Carries', 'Circuits'],
    facts: [
      ['Experience', 'To be added'],
      ['Certification', 'To be added'],
      ['Availability', 'By arrangement']
    ],
    image: '/assets/img/trainer-03.jpg',
    alt: 'Placeholder portrait: a man in a black tank top standing in a gym.'
  },
  {
    name: 'Trainer 04',
    role: 'Beginners & foundations · specialism to be confirmed',
    quote: 'Confidence is a skill. It’s built with reps.',
    bio: 'Placeholder coaching bio. Add the trainer’s real experience with beginners, their certifications and how they introduce someone to the floor.',
    focus: ['Foundations', 'Confidence', 'Habit'],
    facts: [
      ['Experience', 'To be added'],
      ['Certification', 'To be added'],
      ['Availability', 'By arrangement']
    ],
    image: '/assets/img/trainer-04.jpg',
    alt: 'Placeholder portrait: a woman in a red training top standing in a lit gym.'
  }
];

const REVIEWS = [
  {
    name: 'Member 01',
    role: 'Placeholder member · Morning sessions',
    quote:
      'Placeholder quote — this is where a real member’s words will sit. The room makes you want to do the work properly; that is the whole thing.',
    stars: 5,
    date: 'Date to be added',
    avatar: '/assets/img/avatar-01.jpg',
    tone: 'lime',
    featured: true
  },
  {
    name: 'Member 02',
    role: 'Placeholder member · Strength block',
    quote: 'Placeholder quote. I stopped chasing quick results. The standard here is quieter — and it holds.',
    stars: 5,
    date: 'Date to be added',
    avatar: '/assets/img/avatar-02.jpg',
    tone: 'cobalt',
    featured: false
  },
  {
    name: 'Member 03',
    role: 'Placeholder member · Early riser',
    quote: 'Placeholder quote. A serious floor without the noise. You come in, train, and leave clearer.',
    stars: 4,
    date: 'Date to be added',
    avatar: '/assets/img/avatar-03.jpg',
    tone: 'bone',
    featured: false
  },
  {
    name: 'Member 04',
    role: 'Placeholder member · Recomp',
    quote: 'Placeholder quote. The induction alone changed how I set up — no guesswork, no ego.',
    stars: 5,
    date: 'Date to be added',
    avatar: '/assets/img/avatar-04.jpg',
    tone: 'cobalt',
    featured: false
  },
  {
    name: 'Member 05',
    role: 'Placeholder member · Lunch-hour lifter',
    quote:
      'Placeholder quote. Enough space to actually train. That sounds small until you have trained somewhere it isn’t.',
    stars: 4,
    date: 'Date to be added',
    avatar: '/assets/img/avatar-05.jpg',
    tone: 'bone',
    featured: false
  }
];

const GALLERY = [
  ['/assets/img/gallery-01.jpg', '01 — The floor: open space, rig and ropes', 'A wide gym floor with pull-up rigs, ropes and training equipment in low light.'],
  ['/assets/img/gallery-02.jpg', '02 — Load: a set under a heavy bar', 'A weightlifter completing a heavy barbell deadlift in a gym.'],
  ['/assets/img/gallery-03.jpg', '03 — Carry: kettlebells, functional work', 'An athlete squatting with kettlebells in a bright gym.'],
  ['/assets/img/gallery-04.jpg', '04 — Set up: dumbbells lined for the next session', 'Dumbbells and benches reflected in a mirror in an empty gym.'],
  ['/assets/img/gallery-05.jpg', '05 — Light: the room before the first session', 'Sunlight falling across a polished empty gym floor with tall windows.'],
  ['/assets/img/gallery-06.jpg', '06 — Setup: bracing under a loaded bar', 'A lifter bracing a loaded barbell in a gym with lettering on the wall.'],
  ['/assets/img/gallery-07.jpg', '07 — Machines: a leg press set on the floor', 'A member seated at a leg press machine in a gym.'],
  ['/assets/img/gallery-08.jpg', '08 — Between sets: the bar on the floor', 'A loaded barbell resting on the floor of a misty gym.']
];

const EQUIPMENT = [
  ['Functional floor', 'Turf, ropes, open space', '/assets/img/equipment-floor.jpg', 'Battle ropes and turf on a gym training floor.'],
  ['Dumbbell rack', 'Free weights', '/assets/img/equipment-dumbbells.jpg', 'A rack of dumbbells in a gym.'],
  ['Barbell & plates', 'Compound work', '/assets/img/equipment-barbell.jpg', 'A 45 lb plate loaded on a barbell.'],
  ['Bench press', 'Press / support', '/assets/img/equipment-bench.jpg', 'An athlete pressing a barbell on a bench.'],
  ['Kettlebells', 'Hinge / carry', '/assets/img/equipment-kettlebell.jpg', 'Kettlebells lined up on a rack.'],
  ['Cardio', 'Engine / recovery', '/assets/img/equipment-cardio.jpg', 'A row of treadmills in a gym.'],
  ['Cable station', 'Pull / isolation', '/assets/img/equipment-cable.jpg', 'An athlete training at a cable station.']
];

const SOCIAL = [
  {
    platform: 'instagram',
    index: '01',
    title: 'Strength session, in the room.',
    caption: 'Instagram Reel · 01',
    mediaType: 'video',
    image: '',
    video: '/assets/video/preview-vertical.mp4',
    cover: '/assets/img/social-ig-01.jpg',
    thumb: '/assets/img/social-ig-01.jpg',
    preview: '/assets/video/preview-vertical.mp4',
    tone: 'cobalt',
    url: '',
    embed: ''
  },
  {
    platform: 'instagram',
    index: '02',
    title: 'Coaching, one rep at a time.',
    caption: 'Instagram Reel · 02',
    mediaType: 'video',
    image: '',
    video: '/assets/video/preview-vertical.mp4',
    cover: '/assets/img/social-ig-02.jpg',
    thumb: '/assets/img/social-ig-02.jpg',
    preview: '/assets/video/preview-vertical.mp4',
    tone: 'ink',
    url: '',
    embed: ''
  },
  {
    platform: 'youtube',
    index: '01',
    title: 'Inside the Reloaded room.',
    caption: 'YouTube Film · 01',
    mediaType: 'video',
    image: '',
    video: '/assets/video/preview-wide.mp4',
    cover: '/assets/img/social-yt-01.jpg',
    thumb: '/assets/img/social-yt-01.jpg',
    preview: '/assets/video/preview-wide.mp4',
    tone: 'cobalt',
    url: '',
    embed: ''
  },
  {
    platform: 'youtube',
    index: '02',
    title: 'Strength, without the theatre.',
    caption: 'YouTube Film · 02',
    mediaType: 'video',
    image: '',
    video: '/assets/video/preview-wide.mp4',
    cover: '/assets/img/social-yt-02.jpg',
    thumb: '/assets/img/social-yt-02.jpg',
    preview: '/assets/video/preview-wide.mp4',
    tone: 'lime',
    url: '',
    embed: ''
  }
];

const TESTIMONIALS = [
  {
    index: '01',
    name: 'Member story 01',
    caption: 'Instagram testimonial / 01',
    thumb: '/assets/img/testimonial-01.jpg',
    alt: 'Placeholder: an athlete setting up for a barbell squat.',
    preview: '/assets/video/preview-vertical.mp4',
    tone: 'cobalt',
    url: ''
  },
  {
    index: '02',
    name: 'Member story 02',
    caption: 'Instagram testimonial / 02',
    thumb: '/assets/img/testimonial-02.jpg',
    alt: 'Placeholder: an athlete curling a dumbbell in a dark gym.',
    preview: '/assets/video/preview-vertical.mp4',
    tone: 'ink',
    url: ''
  },
  {
    index: '03',
    name: 'Member story 03',
    caption: 'Instagram testimonial / 03',
    thumb: '/assets/img/testimonial-03.jpg',
    alt: 'Placeholder: an athlete training with a dumbbell beside a window.',
    preview: '/assets/video/preview-vertical.mp4',
    tone: 'chrome',
    url: ''
  }
];

/* ------------------------------------------------------------------- run */

const seed = async () => {
  await connect();
  console.log('[seed] connected');

  if (reset) {
    await Promise.all([
      Offer.deleteMany({}),
      Trainer.deleteMany({}),
      GalleryItem.deleteMany({}),
      SocialPost.deleteMany({}),
      Testimonial.deleteMany({}),
      EquipmentItem.deleteMany({}),
      Review.deleteMany({}),
      SiteContent.deleteMany({}),
      Activity.deleteMany({})
    ]);
    console.log('[seed] collections cleared');
  }

  /* Admin account — credentials come from .env, never from this file. */
  if (!env.admin.email || !env.admin.password) {
    console.warn('[seed] ADMIN_EMAIL / ADMIN_PASSWORD are not set — skipping admin account creation.');
  } else {
    const existing = await User.findOne({ email: env.admin.email });
    if (existing) {
      console.log(`[seed] admin ${env.admin.email} already exists — left untouched`);
    } else {
      const user = new User({
        email: env.admin.email,
        name: env.admin.name || 'GYMBOXX Admin',
        role: 'owner'
      });
      await user.setPassword(env.admin.password);
      await user.save();
      console.log(`[seed] admin created → ${env.admin.email}`);
    }
  }

  /* Page copy — only written on a first run. Re-seeding must never wipe copy
     an administrator has edited; `--reset` clears the collection first. */
  const existingContent = await SiteContent.findOne({ key: 'main' });
  if (existingContent) {
    console.log('[seed] site content already exists — left untouched');
  } else {
    await SiteContent.create({ key: 'main', data: SITE_CONTENT_DEFAULTS });
    console.log('[seed] site content written');
  }

  /* Ticker */
  if ((await Offer.countDocuments()) === 0) {
    await Offer.insertMany(OFFERS.map((o, i) => ({ ...o, position: i, published: true })));
  }
  console.log('[seed] offers ready');

  /* Trainers */
  if ((await Trainer.countDocuments()) === 0) {
    await Trainer.insertMany(
      TRAINERS.map((t, i) => ({
        ...t,
        facts: t.facts.map(([label, value]) => ({ label, value })),
        position: i,
        published: true,
        isPlaceholder: true
      }))
    );
  }
  console.log('[seed] trainers ready');

  /* Gallery */
  if ((await GalleryItem.countDocuments()) === 0) {
    await GalleryItem.insertMany(
      GALLERY.map(([image, caption, alt], i) => ({ image, caption, alt, position: i, published: true }))
    );
  }
  console.log('[seed] gallery ready');

  /* Equipment */
  if ((await EquipmentItem.countDocuments()) === 0) {
    await EquipmentItem.insertMany(
      EQUIPMENT.map(([title, subtitle, image, alt], i) => ({
        title,
        subtitle,
        image,
        alt,
        position: i,
        published: true
      }))
    );
  }
  console.log('[seed] equipment ready');

  /* Social */
  if ((await SocialPost.countDocuments()) === 0) {
    await SocialPost.insertMany(
      SOCIAL.map((s, i) => ({ ...s, position: i, published: true }))
    );
  }
  console.log('[seed] social ready');

  /* Testimonials */
  if ((await Testimonial.countDocuments()) === 0) {
    await Testimonial.insertMany(
      TESTIMONIALS.map((t, i) => ({ ...t, position: i, published: true }))
    );
  }
  console.log('[seed] testimonials ready');

  /* Reviews — seeded as approved so the public layout matches the old site. */
  if ((await Review.countDocuments()) === 0) {
    await Review.insertMany(
      REVIEWS.map((r, i) => ({
        name: r.name,
        email: `member${String(i + 1).padStart(2, '0')}@gymboxx.example`,
        rating: r.stars,
        text: r.quote,
        photo: r.avatar,
        photoName: '',
        role: r.role,
        date: r.date,
        status: 'approved',
        featured: r.featured,
        tone: r.tone,
        publishedAt: new Date()
      }))
    );
  }
  console.log('[seed] reviews ready');

  console.log('\n[seed] done.\n');
  await disconnect();
};

seed().catch(async error => {
  console.error('[seed] failed:', error);
  await disconnect();
  process.exit(1);
});
