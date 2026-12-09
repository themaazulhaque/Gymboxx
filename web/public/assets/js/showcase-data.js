/* ==========================================================================
   SHOWCASE CONTENT — single editable source of truth
   --------------------------------------------------------------------------
   TRAINERS
   Four placeholder profiles. Replace `name`, `role`, `quote`, `bio`, `focus`,
   `facts`, `image` and `alt` with the real team's verified information.
   Do not publish credentials that the gym cannot evidence.

   TESTIMONIALS
   Three placeholder Instagram slots. Add a real Reel URL to `url` when it is
   supplied; the card will then link to it. `preview` is the muted clip played
   inline on hover / tap — it is representative stock footage, not the real
   testimonial. Replace it with a short, silent clip from the actual Reel when
   the gym owns one (keep it under ~10 MB, H.264, no audio).
   ========================================================================== */

window.GYMBOXX_PREVIEWS = {
  vertical: 'assets/video/preview-vertical.mp4',
  wide: 'assets/video/preview-wide.mp4'
};

window.GYMBOXX_TRAINERS = [
  {
    id: 'tr-01',
    index: '01',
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
    image: 'assets/img/trainer-01.jpg',
    alt: 'Placeholder portrait: a man in a blue T-shirt with his arms crossed, standing on gym stairs.'
  },
  {
    id: 'tr-02',
    index: '02',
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
    image: 'assets/img/trainer-02.jpg',
    alt: 'Placeholder portrait: a woman with a barbell across her shoulders in a dark gym.'
  },
  {
    id: 'tr-03',
    index: '03',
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
    image: 'assets/img/trainer-03.jpg',
    alt: 'Placeholder portrait: a man in a black tank top standing in a gym.'
  },
  {
    id: 'tr-04',
    index: '04',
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
    image: 'assets/img/trainer-04.jpg',
    alt: 'Placeholder portrait: a woman in a red training top standing in a lit gym.'
  }
];

window.GYMBOXX_TESTIMONIALS = [
  {
    id: 'voice-01',
    index: '01',
    name: 'Member story 01',
    caption: 'Instagram testimonial / 01',
    thumb: 'assets/img/testimonial-01.jpg',
    alt: 'Placeholder: an athlete setting up for a barbell squat.',
    preview: 'assets/video/preview-vertical.mp4',
    tone: 'cobalt',
    url: ''
  },
  {
    id: 'voice-02',
    index: '02',
    name: 'Member story 02',
    caption: 'Instagram testimonial / 02',
    thumb: 'assets/img/testimonial-02.jpg',
    alt: 'Placeholder: an athlete curling a dumbbell in a dark gym.',
    preview: 'assets/video/preview-vertical.mp4',
    tone: 'ink',
    url: ''
  },
  {
    id: 'voice-03',
    index: '03',
    name: 'Member story 03',
    caption: 'Instagram testimonial / 03',
    thumb: 'assets/img/testimonial-03.jpg',
    alt: 'Placeholder: an athlete training with a dumbbell beside a window.',
    preview: 'assets/video/preview-vertical.mp4',
    tone: 'chrome',
    url: ''
  }
];
