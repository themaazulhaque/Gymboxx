import mongoose from 'mongoose';

/* --------------------------------------------------------------------------
   SITE CONTENT — one document holding the editable copy of the public pages.

   Shape mirrors the sections of the homepage and About page. Every field has
   a default so a missing section never breaks the public render, and the
   admin panel can write a partial patch without losing the rest.

   House rule for this file: a string names the thing it describes. If a line
   only exists to explain that a value is fake, missing or a placeholder, it
   does not belong here — the admin fills the real value in and the section
   either shows something true or stays hidden.
   -------------------------------------------------------------------------- */

const DEFAULTS = {
  site: {
    name: 'GYMBOXX Reloaded',
    tagline: 'Gym in Okhla, New Delhi',
    location: 'Okhla, New Delhi',
    /* Unknown values stay empty so the site can hide them rather than print
       a stand-in. They are filled in from the admin panel. */
    email: '',
    instagram: '',
    instagramHandle: '',
    youtube: '',
    address: 'K69, Thokar No. 5, Abul Fazal Enclave, Jamia Nagar — Landmark: Rohan Suzuki',
    /* Every phone line the gym answers on. `phone` below is the first entry,
       kept so the membership CTA's `tel:` link keeps working unchanged. */
    phones: ['9811233771', '9811233772'],
    hours: '',
    hoursNote: '',
    mapUrl: 'https://maps.app.goo.gl/Gq7KEd1kEbCuobm66?g_st=iw',
    footerNote: '',
    /* Contact channels used by the WhatsApp CTA. Empty until the gym fills
       them in, so the site never publishes a number it was not given. */
    whatsapp: '9911552627',
    phone: '9811233771'
  },
  hero: {
    eyebrow: 'GYMBOXX Reloaded',
    titleLines: ['Built for the', 'work nobody', 'sees.'],
    italicLine: 1,
    sub: 'Strength, free weights, functional training, cardio and personal training on one floor in Okhla.',
    ctaPrimary: 'Join now',
    ctaSecondary: 'Explore the gym',
    poster: '/assets/img/hero-poster.jpg',
    video: '/hero-video.mp4',
    filmTag: ''
  },
  premise: {
    label: '01 — The premise',
    note: 'Okhla, New Delhi',
    heading: ['Strength is a', 'practice.', 'Founder Gymboxx'],
    italicLine: 2,
    lead: 'GYMBOXX Reloaded is a gym in Okhla, New Delhi, built for the unglamorous part of getting stronger: the early set, the last rep, the week you show up anyway.',
    body: 'No theatre. No shortcuts. A room, the right tools, and a standard you keep.',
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
    intro: 'Every discipline has a purpose. Pick the one that matches the work in front of you, or let a coach build the week around it.',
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
    note: 'The kit',
    heading: ['Good tools.', 'No gimmicks.'],
    italicLine: 1,
    noteBody: 'Free weights, racks, cables, cardio and a functional floor — the kit that lets a programme stay honest.',
    fine: ''
  },
  trainers: {
    label: '04 — Trainers',
    note: 'The team',
    heading: ['The people', 'behind the reps.'],
    italicLine: 1,
    intro: 'The coaches on the floor. Programming, form, and the details that make the work add up.',
    hint: 'Use the arrows, the thumbnails or the arrow keys.'
  },
  gallery: {
    label: '05 — The room',
    note: 'The room',
    heading: ['Look closer.'],
    italicLine: 0,
    noteBody: 'The floor, the kit, the set in progress.',
    /* Left empty on purpose: the feature tile derives its number from the
       number of frames so it can never claim a count the gallery does not have. */
    tileNumber: '',
    tileLines: ['No shortcuts.', 'Only reps.'],
    tileFoot: 'Okhla / New Delhi',
    fine: ''
  },
  reviews: {
    label: '06 — Reviews',
    note: 'Member reviews',
    heading: ['On the', 'record.'],
    italicLine: 1,
    noteBody: '',
    noteBody2: ''
  },
  social: {
    label: '07 — Social',
    note: 'Reels and films',
    heading: ['Outside', 'the room.'],
    italicLine: 1,
    noteBody: 'Recent reels from Instagram and films from the channel.',
    foot: ''
  },
  membership: {
    label: '08 — Membership',
    note: 'Membership',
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
    /* No pass is invented here. The admin adds the real plans — name, validity
       and price — and the quote window lists them in this order. Until then the
       window offers the enquiry form and nothing else. */
    tiers: [],
    fine: '',
    /* Prefilled WhatsApp message for membership enquiries. Empty means the
       link opens the chat with whatever the business configured by default. */
    whatsappMessage: ''
  },
  join: {
    label: '09 — Join',
    note: 'Okhla / New Delhi',
    heading: ['The next rep', 'is yours.'],
    italicLine: 1,
    copy: 'Start with a visit. See the room, meet the floor, and decide from there — no pressure, no theatre.',
    ctaPrimary: 'Email the gym',
    ctaSecondary: 'See the area',
    fineprint: ''
  },
  about: {
    heroTitle: ['More than', 'a floor.'],
    heroItalicLine: 1,
    heroImage: '/assets/img/equipment-floor.jpg',
    storyImage: '/assets/img/equipment-dumbbells.jpg',
    heroSub:
      'A room in Okhla for strength, consistency and the quiet work that compounds. This is the thinking behind the floor.',
    storyLabel: '01 — The gym',
    storyNote: 'Okhla / New Delhi',
    storyHeading: ['A room for', 'the work.'],
    storyItalicLine: 1,
    storyLead:
      'GYMBOXX Reloaded is a gym in Okhla, built around a simple idea: the environment should make the standard easier to keep.',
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
    /* The founder block stays hidden until a name is entered, so there is no
       half-filled profile on the public page. */
    founderLabel: '03 — Founder',
    founderNote: '',
    founderName: '',
    founderQuote: ['The floor should', 'ask something of', 'you.'],
    founderRole: 'Founder & head coach',
    founderMessage1: 'The room should be honest. Good kit, enough space, no theatre — and a coaching team that would rather fix your setup than sell you a shortcut.',
    founderMessage2: '',
    founderStory: '',
    founderVision: 'A training culture in Okhla that takes the quiet work seriously: stronger beginners, patient lifters, and a floor people return to because the standard holds.',
    founderImage: '',
    founderCaption: '',
    voicesLabel: '04 — Testimonials',
    voicesNote: '',
    voicesHeading: ['Straight', 'from the floor.'],
    voicesItalicLine: 1,
    voicesNoteBody: '',
    achievementsLabel: '05 — Achievements',
    achievementsNote: '',
    achievementsHeading: ['Proof,', 'not promises.'],
    achievementsItalicLine: 1,
    achievementsNoteBody: '',
    visitLabel: '06 — Visit',
    visitNote: 'Okhla / New Delhi',
    visitHeading: ['The room is', 'the argument.'],
    visitItalicLine: 1,
    visitBody:
      'See the floor before you decide. Ask about membership, coaching or a trial session.',
    visitFine: ''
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
