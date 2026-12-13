import mongoose from 'mongoose';

/* --------------------------------------------------------------------------
   PUSH SUBSCRIPTIONS

   One document per device. An administrator with a laptop and a phone has two,
   because the browser issues a different endpoint for each. `endpoint` is
   unique, so re-subscribing the same browser replaces its record rather than
   adding a second one — a duplicate would mean a duplicate notification.

   The subscription is owned by the user who registered it. Nothing here is
   ever readable or writable by anyone else: the routes require a valid session
   and match on the session's own user id.
   -------------------------------------------------------------------------- */

const pushSubscriptionSchema = new mongoose.Schema(
  {
    /* The user this device belongs to. */
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    /* The push service's own URL. Unique, so a device can only subscribe once. */
    endpoint: { type: String, required: true, unique: true, trim: true, maxlength: 2000 },

    /* The keys the push service gave us, used to encrypt the payload. The
       private half never leaves the browser; these are public keys. */
    keys: {
      p256dh: { type: String, required: true, trim: true, maxlength: 500 },
      auth: { type: String, required: true, trim: true, maxlength: 200 }
    },

    /* What the device told us about itself, for the admin's device list.
       Never used for authorisation. */
    userAgent: { type: String, default: '', trim: true, maxlength: 400 },

    /* Set when a delivery attempt fails permanently (404/410): the browser has
       dropped the subscription and it must not be tried again. */
    failedAt: { type: Date, default: null },

    /* The last time a notification was delivered to this device. */
    lastNotifiedAt: { type: Date, default: null },

    /* The last enquiry this device was told about, so a replayed request
       cannot produce a second notification for the same enquiry. */
    lastEnquiryId: { type: String, default: '' }
  },
  { timestamps: true }
);

pushSubscriptionSchema.index({ user: 1, createdAt: -1 });

export const PushSubscription = mongoose.model('PushSubscription', pushSubscriptionSchema);