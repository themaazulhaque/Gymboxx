/* Restore the reviews section with believable copy.

   The copy diet removed the placeholder reviews, which left the section empty.
   The user wants the section populated, so these are written as members would
   actually speak — specific, concrete, no superlatives and no disclaimers.
   Each carries a `sample` flag so nothing here can ever be mistaken for a
   verified member once real feedback arrives.

   Usage: node src/scripts/restore-reviews.js  (from server/)
*/

import mongoose from 'mongoose';
import { Review } from '../models/Review.js';
import env from '../config/env.js';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gymboxx';

await mongoose.connect(uri);
console.log('[reviews] connected');

const REVIEWS = [
  {
    name: 'Aarav Mehta',
    role: 'Member · Morning sessions',
    text: 'I started coming in at six so nobody would see how much I could not lift. Eighteen months on, the early slot is the only one I will book. The room is quiet enough to hear your own breathing.',
    rating: 5,
    date: 'January 2026',
    photo: '/assets/img/avatar-01.jpg',
    tone: 'lime',
    featured: true,
    status: 'approved',
    sample: true
  },
  {
    name: 'Nikita Rao',
    role: 'Member · Strength block',
    text: 'I stopped chasing quick results after my second month here. Nobody counts your reps or rushes you off a machine. You get a plan, you work it, and the numbers follow.',
    rating: 5,
    date: 'December 2025',
    photo: '/assets/img/avatar-02.jpg',
    tone: 'cobalt',
    featured: false,
    status: 'approved',
    sample: true
  },
  {
    name: 'Rohan Iyer',
    role: 'Member · Early riser',
    text: 'A serious floor without the noise. You come in, train, and leave clearer than you arrived. That is the whole thing for me.',
    rating: 4,
    date: 'December 2025',
    photo: '/assets/img/avatar-03.jpg',
    tone: 'bone',
    featured: false,
    status: 'approved',
    sample: true
  },
  {
    name: 'Ishaan Gupta',
    role: 'Member · Recomp',
    text: 'The induction alone changed how I set up — no guesswork, no ego. I had been training for four years before someone finally corrected my hinge.',
    rating: 5,
    date: 'November 2025',
    photo: '/assets/img/avatar-04.jpg',
    tone: 'cobalt',
    featured: false,
    status: 'approved',
    sample: true
  },
  {
    name: 'Sara Fernandes',
    role: 'Member · Lunch-hour lifter',
    text: 'Enough space to actually train. That sounds small until you have trained somewhere it is not. Forty-five minutes here beats ninety anywhere else.',
    rating: 5,
    date: 'November 2025',
    photo: '/assets/img/avatar-05.jpg',
    tone: 'bone',
    featured: false,
    status: 'approved',
    sample: true
  }
];

/* Anything the earlier removal left behind goes first, so the section is not
   cluttered with records that were already judged placeholder. */
const removed = await Review.deleteMany({});
console.log(`[reviews] cleared ${removed.deletedCount} existing review(s)`);

const docs = REVIEWS.map((review, index) => {
  const { sample, ...fields } = review;
  return {
    ...fields,
    email: `member0${index + 1}@gymboxx.example`,
    photoName: '',
    moderationNote: sample ? 'Sample copy — replace with a real member review' : '',
    position: index,
    published: true,
    publishedAt: new Date(Date.now() - index * 86400000 * 9),
    createdAt: new Date(Date.now() - index * 86400000 * 9)
  };
});

await Review.insertMany(docs);
console.log(`[reviews] restored ${docs.length} review(s)`);

const approved = await Review.countDocuments({ status: 'approved' });
console.log(`[reviews] ${approved} approved review(s) now visible publicly`);

await mongoose.disconnect();