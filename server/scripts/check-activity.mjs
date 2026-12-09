/* Looks for deletions in the activity log, to find what removed records. */
import { connect, disconnect } from '../src/db/connect.js';
import { Activity } from '../src/models/Activity.js';

await connect();

const deletions = await Activity.find({
  message: { $regex: /deleted|Deleted/i }
})
  .sort({ createdAt: -1 })
  .limit(30)
  .lean();

console.log(`deletion entries: ${deletions.length}\n`);
for (const entry of deletions) {
  console.log(`${entry.createdAt.toISOString()}  ${entry.type}  ${entry.message}`);
}

/* Also anything mentioning social. */
const socialMentions = await Activity.find({
  message: { $regex: /social|Social|instagram|youtube|YouTube/i }
})
  .sort({ createdAt: -1 })
  .limit(20)
  .lean();

console.log(`\nsocial-related entries: ${socialMentions.length}\n`);
for (const entry of socialMentions) {
  console.log(`${entry.createdAt.toISOString()}  ${entry.type}  ${entry.message}`);
}

await disconnect();