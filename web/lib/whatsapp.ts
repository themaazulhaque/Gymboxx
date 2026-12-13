/* ==========================================================================
   WHATSAPP CTA
   The number is stored exactly as the business typed it, so it may carry
   spaces, dashes, brackets or a leading `+`. `wa.me` only accepts digits, so
   the link is built from the digits and the prefilled message is URL-encoded.
   When the number is missing or too short to be a real line, the caller hides
   the button rather than inventing contact details.
   ========================================================================== */

export function whatsappNumber(raw: string): string {
  return String(raw || '').replace(/\D/g, '');
}

/** `https://wa.me/<digits>?text=...`, or null when no usable number exists. */
export function whatsappHref(number: string, message: string): string | null {
  const digits = whatsappNumber(number);
  /* Shortest real E.164 number is 8 digits including the country code. */
  if (digits.length < 8 || digits.length > 15) return null;

  const text = String(message || '').trim();
  return text
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${digits}`;
}

/** What the pass is, in the words the administrator typed. */
function passPhrase(name: string, validity?: string, price?: string): string {
  const label = String(name || '').trim();
  const details = [String(validity || '').trim(), String(price || '').trim()].filter(Boolean);
  return details.length ? `${label} (${details.join(' · ')})` : label;
}

/**
 * The message that opens in the chat when a visitor asks about a pass.
 *
 * It is composed, never invented: the greeting is the one the gym configured
 * (or a plain default when they left it blank), and the pass name, its validity
 * and its price are the values stored on the card — so a visitor never sends a
 * plan, a term or a price that does not exist.
 */
export function membershipMessage(
  base: string,
  pass?: string,
  details?: { validity?: string; price?: string }
): string {
  const configured = String(base || '').trim();
  const lines = [configured || 'Hello GYMBOXX Team,'];

  if (pass) {
    lines.push('', `I am interested in the ${passPhrase(pass, details?.validity, details?.price)} pass.`);
  }

  /* Only add the standard ask when the gym did not write its own request. */
  if (!configured) {
    lines.push('', 'Please share the details and the joining process.');
  }

  lines.push('', 'Thank you.');
  return lines.join('\n');
}