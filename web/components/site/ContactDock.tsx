'use client';

import { whatsappHref } from '@/lib/whatsapp';

/* ==========================================================================
   FLOATING CONTACT — WhatsApp and a direct call, fixed on the right edge.

   Both numbers come from the same source of truth the membership card reads:
   `site.whatsapp` for the chat and `site.phone` for the call. They are not
   invented, not duplicated here, and not swapped — the WhatsApp button never
   dials and the call button never opens a chat.

   Rendered only inside SiteShell, which is the public site frame. The admin
   panel builds its own frame, so this dock can never appear there.
   ========================================================================== */

/**
 * The dialable form of the configured number.
 *
 * The membership page builds its call link as
 * `tel:${phone.replace(/[^\d+]/g, '')}`, so the same rule is used here rather
 * than a second one: the stored value is kept exactly as the gym typed it, with
 * only spaces, brackets and dashes removed. Nothing is reformatted or invented,
 * and the dialled line is identical to the membership card's.
 */
function telHref(raw: string): string {
  const cleaned = String(raw || '').replace(/[^\d+]/g, '');
  /* A real line is 8–15 digits once the country code is included. */
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  return `tel:${cleaned}`;
}

export default function ContactDock({
  whatsapp,
  whatsappMessage,
  phone
}: {
  /** The membership card's WhatsApp number, exactly as configured. */
  whatsapp: string;
  /** The gym's own prefilled greeting, when they wrote one. */
  whatsappMessage: string;
  /** The membership card's calling number, exactly as configured. */
  phone: string;
}) {
  /* The prefilled message is the gym's own configured greeting, so a visitor
     lands in the chat already understood rather than typing from scratch. */
  const message = whatsappMessage?.trim() ?? '';
  const chatHref = whatsappHref(whatsapp, message || 'Hello GYMBOXX Team,');
  const call = telHref(phone);

  /* Nothing is shown when the gym has not configured a number: an empty
     circle in the corner would be a promise the contact list cannot keep. */
  if (!chatHref && !call) return null;

  return (
    <div className="dock" data-dock>
      {chatHref ? (
        <a
          className="dock__btn dock__btn--wa"
          href={chatHref}
          target="_blank"
          rel="noopener noreferrer"
          title="Chat with GYMBOXX on WhatsApp"
          aria-label="Chat with GYMBOXX on WhatsApp"
        >
          <svg className="dock__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.87 9.87 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.16 0 4.19.84 5.72 2.37a8.05 8.05 0 0 1 2.37 5.73c0 4.54-3.7 8.23-8.24 8.23-1.4 0-2.77-.37-3.98-1.06l-.29-.17-3.16.83.85-3.09-.19-.32a8.2 8.2 0 0 1-1.25-4.36c0-4.54 3.7-8.23 8.23-8.23Zm-3.6 4.6c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.44 1.03 2.6c.13.17 1.76 2.82 4.28 3.86 2.1.86 2.53.69 2.98.65.46-.05 1.48-.6 1.69-1.19.21-.58.21-1.08.15-1.19-.06-.11-.23-.17-.48-.3-.25-.12-1.48-.73-1.71-.81-.23-.09-.4-.12-.57.12-.17.25-.65.81-.8.98-.15.17-.29.19-.54.06-.25-.12-1.06-.39-2.02-1.25-.75-.67-1.25-1.49-1.4-1.74-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.55-1.33-.75-1.82-.2-.48-.4-.42-.55-.42Z"
              fill="currentColor"
              stroke="none"
            />
          </svg>
          <span className="dock__tip">WhatsApp</span>
        </a>
      ) : null}

      {call ? (
        <a
          className="dock__btn dock__btn--call"
          href={call}
          title="Call GYMBOXX"
          aria-label="Call GYMBOXX"
        >
          <svg className="dock__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              d="M6.6 2h3.2c.5 0 .9.35 1 .84l.7 3.06c.07.33-.03.67-.29.9L9.4 8.4a12.2 12.2 0 0 0 5.2 5.2l1.6-1.8c.23-.26.57-.36.9-.29l3.06.7c.49.11.84.5.84 1v3.2c0 .98-.8 1.78-1.78 1.73C11.4 18.02 4.98 11.6 3.87 3.78A1.78 1.78 0 0 1 5.6 2h1Z"
              fill="currentColor"
              stroke="none"
            />
          </svg>
          <span className="dock__tip">Call now</span>
        </a>
      ) : null}
    </div>
  );
}