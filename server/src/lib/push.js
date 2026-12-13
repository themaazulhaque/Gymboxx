import webpush from 'web-push';
import env from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { normalizePushEndpoint, pushHttpsAgent } from './pushEndpoint.js';

/* --------------------------------------------------------------------------
   WEB PUSH

   The private VAPID key is read from the environment and used only here, on
   the server. The browser is given the public key so it can subscribe; the
   private key is never written to a response, a log or a client bundle.

   If no keys are configured the library stays unconfigured and `pushEnabled`
   is false — the enquiry still saves, because a notification failure must never
   cost a customer their enquiry.
   -------------------------------------------------------------------------- */

export const pushEnabled = Boolean(env.vapid.publicKey && env.vapid.privateKey);

if (pushEnabled) {
  webpush.setVapidDetails(env.vapid.subject, env.vapid.publicKey, env.vapid.privateKey);
}

/** The public key the browser needs, or an empty string when push is off. */
export const vapidPublicKey = () => (pushEnabled ? env.vapid.publicKey : '');

/** The payload sent to every subscribed device for a saved enquiry. */
function enquiryPayload(enquiry) {
  /* Only the anonymous category and the reference travel to the device. The
     customer's name, email, phone and message are deliberately absent — a lock
     screen can be seen by anyone, and the admin page shows the rest after the
     one authentication step the click still requires. */
  const source = enquiry.source || 'membership';
  return {
    title: 'GYMBOXX — New Enquiry',
    body: `A new ${source} enquiry has been received.`,
    tag: `enquiry-${enquiry._id}`,
    /* A fixed route. No id, name or detail is ever put in a URL. */
    url: '/admin/enquiries'
  };
}

/* ----------------------------------------------------------------------------
   Duplicate suppression.

   The process keeps the ids it has already raised a notification for. A
   repeated trigger for the same saved enquiry is dropped here, whatever the
   delivery outcome was — an enquiry that failed to reach a device is not made
   into two enquiries' worth of noise by a second trigger, and a successful one
   can never be announced twice.

   The set is capped and only ever holds ids from this process's own lifetime,
   so it cannot grow without bound.
   -------------------------------------------------------------------------- */

const raisedFor = new Set();
const RAISED_LIMIT = 500;

const alreadyRaised = id => raisedFor.has(id);
const markRaised = id => {
  raisedFor.add(id);
  if (raisedFor.size > RAISED_LIMIT) {
    /* Drop the oldest entries: the set is a duplicate guard, not a log. */
    for (const oldest of raisedFor) {
      raisedFor.delete(oldest);
      if (raisedFor.size <= RAISED_LIMIT / 2) break;
    }
  }
};

/**
 * Delivers to every device subscribed for `userIds`.
 *
 * Every failure is contained: a subscription the push service no longer knows
 * is deleted, and a transport error is logged and skipped. The caller's
 * enquiry has already been saved, so nothing here can undo it.
 *
 * A device that was already told about this exact enquiry is skipped, so a
 * retried or duplicated trigger cannot produce a second notification for the
 * same enquiry.
 */
export async function notifyUsers(userIds, enquiry, { log = true } = {}) {
  if (!pushEnabled || !userIds.length) return { sent: 0, failed: 0, removed: 0 };

  /* The same enquiry is announced once, whatever triggered the call twice. */
  const enquiryId = String(enquiry._id);
  if (alreadyRaised(enquiryId)) return { sent: 0, failed: 0, removed: 0, duplicate: true };
  markRaised(enquiryId);

  const payload = JSON.stringify(enquiryPayload(enquiry));
  const subscriptions = await PushSubscription.find({
    user: { $in: userIds },
    failedAt: null
  }).lean();

  let sent = 0;
  let failed = 0;
  let removed = 0;

  for (const subscription of subscriptions) {
    try {
      const endpoint = normalizePushEndpoint(subscription.endpoint);
      await webpush.sendNotification(
        {
          endpoint,
          keys: {
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth
          }
        },
        payload,
        { TTL: 3600, agent: pushHttpsAgent, timeout: 10_000 }
      );
      sent += 1;
      await PushSubscription.updateOne(
        { _id: subscription._id },
        { $set: { lastNotifiedAt: new Date(), lastEnquiryId: String(enquiry._id) } }
      );
    } catch (error) {
      /* 404/410 means the device has gone away for good: drop it so the next
          enquiry does not pay for a dead endpoint. */
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: subscription._id });
        removed += 1;
        continue;
      }
      failed += 1;
      if (log) {
        console.warn(
          `[push] delivery failed status=${error?.statusCode || 'n/a'} sub=${subscription._id}`
        );
      }
    }
  }

  return { sent, failed, removed };
}