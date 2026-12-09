import mongoose from 'mongoose';

/* --------------------------------------------------------------------------
   SITE CONTENT — one document holding the editable copy of the public pages.

   Shape mirrors the sections of the homepage and About page. Every field has
   a default so a missing section never breaks the public render, and the
   admin panel can write a partial patch without losing the rest.
   -------------------------------------------------------------------------- */

const DEFAULTS = {
  site: {
    name: 'GYMBOXX Reloaded',
    tagline: 'Premium gym in Okhla',
    location: 'Okhla, New Delhi',
    email: 'hello@gymboxx.example',
    instagram: 'https://www.instagram.com/gymboxxreloaded/',
    instagramHandle: '@gymboxxreloaded',
    youtube: '',
    address: 'Exact address to be added',
    hours: 'To be confirmed',
    hoursNote: 'Timings added at launch',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Okhla%2C%20New%20Delhi',
    footerNote: 'Design concept / placeholder content marked'
  },
  hero: {
    eyebrow: 'GYMBOXX Reloaded / Premium gym in Okhla',
    titleLines: ['Built for the', 'work nobody', 'sees.'],
    italicLine: 1,
    sub: 'A training floor in Okhla for people who take the quiet reps as seriously as the loud ones.',
    ctaPrimary: 'Join now',
    ctaSecondary: 'Explore the gym',
    poster: '/assets/img/hero-poster.jpg',
    video: '/hero-video.mp4',
    filmTag: 'Film 01 / 00:08 loop'
  },
  premise: {
    label: '01 — The premise',
    note: 'Premium gym in Okhla',
    heading: ['Strength is a', 'practice.', 'Not a pose.'],
    italicLine: 2,
    lead: 'GYMBOXX Reloaded is a premium training floor in Okhla, built for the unglamorous part of getting stronger: the early set, the last rep, the week you show up anyway.',
    body: 'No theatre. No shortcuts. Just a room, the right tools, and a standard you keep.',
    principles: [
      { title: 'Consistency', body: 'The work you repeat is the work that changes you.' },
      { title: 'Discipline', body: 'Show up before motivation does.' },
      { title: 'Strength', body: 'Built slowly. Kept deliberately.' }
    ]
  },
  training: {
    label: '02 — Training',
    note: 'Five disciplines / one floor',
    heading: ['Five ways to', 'meet the floor.'],
    italicLine: 1,
    intro: "Every discipline has a purpose. Pick the one that matches the work in front of you, or let a coach build the week around it.",
    items: [
      { title: 'Strength training', body: 'Compound patterns, progressive load, patient technique.', meta: 'Load / technique' },
      { title: 'Free weights', body: 'Barbells and dumbbells, with room to set up and work.', meta: 'Space / setup' },
      { title: 'Functional training', body: 'Carries, hinges, rotations — strength you can use.', meta: 'Patterns / control' },
      { title: 'Cardio', body: 'The engine work that keeps everything else moving.', meta: 'Engine / recovery' },
      { title: 'Personal training', body: 'One-to-one programming and eyes on the details.', meta: 'One-to-one' }
    ],
    foot: "Not sure where to start? Tell us what you're training for.",
    footLink: 'Ask about training'
  },
  equipment: {
    label: '03 — Equipment',
    note: 'Seven tools / one standard',
    heading: ['Good tools.', 'No gimmicks.'],
    italicLine: 1,
    noteBody:
      'Free weights, racks, cables, cardio and a functional floor — the kit that lets a programme stay honest. Photography is representative; swap in the actual Okhla floor before launch.',
    fine: 'Photography: Pexels, licensed for commercial use. These images are representative, not the Okhla floor — replace them with real room photography before launch.'
  },
  trainers: {
    label: '04 — Trainers',
    note: 'Four profiles / placeholders',
    heading: ['The people', 'behind the reps.'],
    italicLine: 1,
    intro:
      "A coach should see the rep you skip. These profiles are built and ready — names, specialisms and credentials stay marked as placeholders until the real team is confirmed.",
    hint: 'Use the arrows, the thumbnails, or ← → keys. Portraits are licensed stock photography, not the GYMBOXX team.'
  },
  gallery: {
    label: '05 — The room',
    note: 'Eight frames / one floor',
    heading: ['Look closer.'],
    italicLine: 0,
    noteBody: 'The floor, the kit, the set in progress. Different rooms, different angles, one standard. Tap any frame to open it.',
    tileNumber: '05 / 08',
    tileLines: ['No shortcuts.', 'Only reps.'],
    tileFoot: 'Okhla / New Delhi',
    fine: 'Photography: Pexels, licensed for commercial use. Representative training rooms — replace with photographs of the Okhla floor before launch.'
  },
  reviews: {
    label: '06 — Reviews',
    note: 'Demo layout / awaiting verified feedback',
    heading: ['On the', 'record.'],
    italicLine: 1,
    noteBody:
      'These are <strong>static demo reviews</strong> written to show the final layout. They are not verified customer feedback.',
    noteBody2:
      'The photos are licensed stock portraits, not members. Replace every item in the admin panel with real, permissioned feedback before launch.'
  },
  social: {
    label: '07 — Social',
    note: 'Two reels / two films',
    heading: ['Outside', 'the room.'],
    italicLine: 1,
    noteBody:
      "Training doesn't stop at the door. The latest reels and films from the floor will live here — four slots, ready for links.",
    foot: 'Hover a card to play a muted clip in place; on touch, tap the preview button. Previews are representative stock footage until the real Reels and films are connected — nothing opens fullscreen or navigates away.'
  },
  membership: {
    label: '08 — Membership',
    note: 'Pass / details to be confirmed',
    heading: ['Carry the', 'standard.'],
    italicLine: 1,
    copy:
      'Membership at GYMBOXX Reloaded is an invitation to train seriously — not a keycard and a queue. Tell us what you’re working toward and we’ll walk you through the floor.',
    ctaPrimary: 'Request membership details',
    ctaSecondary: 'Book a trial session',
    benefits: [
      'Full access to the training floor',
      'An induction on the kit and the room',
      'Programming guidance from the coaching team',
      "A standard that doesn't move"
    ],
    fine:
      '*Proposed inclusions. Plan names, prices, contract terms and opening hours are to be confirmed — no prices are shown until the gym supplies them.'
  },
  join: {
    label: '09 — Join',
    note: 'Okhla / New Delhi',
    heading: ['The next rep', 'is yours.'],
    italicLine: 1,
    copy: 'Start with a visit. See the room, meet the floor, and decide from there — no pressure, no theatre.',
    ctaPrimary: 'Email the gym',
    ctaSecondary: 'See the area',
    fineprint:
      '*Contact details above are placeholders. Replace the email, exact address and hours with the gym’s live information before launch.'
  },
  about: {
    heroTitle: ['More than', 'a floor.'],
    heroItalicLine: 1,
    heroImage: '/assets/img/equipment-floor.jpg',
    storyImage: '/assets/img/equipment-dumbbells.jpg',
    heroSub:
      'A room in Okhla for strength, consistency and the quiet work that compounds. This is the thinking behind the floor — and the people it is being built for.',
    storyLabel: '01 — The gym',
    storyNote: 'Okhla / New Delhi',
    storyHeading: ['A room for', 'the work.'],
    storyItalicLine: 1,
    storyLead:
      'GYMBOXX Reloaded is a premium training floor in Okhla, built around a simple idea: the environment should make the standard easier to keep.',
    storyBody1:
      'The room is not trying to entertain you. It is trying to give you what a serious session needs — space to set up, tools that behave, and a floor where the work is the loudest thing in it.',
    storyBody2:
      'Strength, free weights, functional training, cardio and personal coaching sit on one floor. Choose the discipline that matches the work in front of you, or let a coach build the week around it.',
    philosophyLabel: '02 — Philosophy',
    philosophyNote: 'Five things we keep',
    philosophyHeading: ['The standard', 'is the method.'],
    philosophyItalicLine: 1,
    philosophyBody:
      'No secret programme. No shortcut worth selling. The things that change a body are boring, repeatable and easy to abandon — which is why the room is built to hold you to them.',
    philosophyItems: [
      {
        title: 'Consistency',
        body: 'The work you repeat is the work that changes you. The floor is here on the days motivation isn’t.',
        meta: 'Show up'
      },
      {
        title: 'Strength',
        body: 'Built slowly, kept deliberately. Load is a practice — technique first, numbers second.',
        meta: 'Build'
      },
      {
        title: 'Discipline',
        body: 'Show up before motivation does. The standard doesn’t move because the week got busy.',
        meta: 'Keep'
      },
      {
        title: 'Personal progress',
        body: 'Your rep is yours. The only comparison that matters is the one against last month’s version of you.',
        meta: 'Measure'
      },
      {
        title: 'Training culture',
        body: 'A room trains better together. Respect the space, share the kit, and let the quiet work set the tone.',
        meta: 'Belong'
      }
    ],
    founderLabel: '03 — Founder',
    founderNote: 'Placeholder profile',
    founderQuote: ['The floor should', 'ask something of', 'you.'],
    founderRole: 'Founder & head coach — role to be confirmed',
    founderMessage1:
      "This is a placeholder for the founder’s message. Replace it with the founder’s own words: why the gym exists, what standard it keeps, and what a member should feel on day one.",
    founderMessage2:
      'The room should be honest. Good kit, enough space, no theatre — and a coaching team that would rather fix your setup than sell you a shortcut.',
    founderStory:
      'Placeholder — add the founder’s verified history here. Use real dates, roles and achievements only; do not publish invented milestones.',
    founderVision:
      'A training culture in Okhla that takes the quiet work seriously: stronger beginners, patient lifters, and a floor people return to because the standard holds.',
    founderImage: '/assets/img/founder.jpg',
    founderCaption: 'Representative portrait — replace with the founder’s photograph',
    voicesLabel: '04 — Testimonials',
    voicesNote: 'Instagram / three slots',
    voicesHeading: ['Straight', 'from the floor.'],
    voicesItalicLine: 1,
    voicesNoteBody:
      'Three vertical slots are built for member reels. Each stays thumbnail-first: hover on a desktop, tap the preview on a phone, and nothing opens fullscreen or leaves the page.',
    visitLabel: '05 — Visit',
    visitNote: 'Okhla / New Delhi',
    visitHeading: ['The room is', 'the argument.'],
    visitItalicLine: 1,
    visitBody:
      'See the floor before you decide. Ask about membership, coaching or a trial session — the details are still being confirmed, but the invitation is real.',
    visitFine: 'Contact details are placeholders. Replace the email, address and hours before launch.'
  }
};

const contentSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true, index: true },
    data: { type: mongoose.Schema.Types.Mixed, default: () => structuredClone(DEFAULTS) }
  },
  { timestamps: true }
);

export const SITE_CONTENT_DEFAULTS = DEFAULTS;
export const SiteContent = mongoose.model('SiteContent', contentSchema);
