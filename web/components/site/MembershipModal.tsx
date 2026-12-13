'use client';

import { useEffect, useRef, useState } from 'react';
import type { MembershipTier } from '@/lib/types';
import { membershipMessage, whatsappHref } from '@/lib/whatsapp';

/* ==========================================================================
   MEMBERSHIP QUOTE WINDOW — pass list first, quote form second.

   One <dialog> carries both steps, so there is never a modal on top of a
   modal. The request goes to POST /api/public/enquiries with the chosen pass
   attached to the message; it lands in the admin Enquiries page. When the CMS
   has no passes configured, this renders the original mailto link instead —
   the section never keeps a button that opens nothing.
   ========================================================================== */

interface Props {
  tiers: MembershipTier[];
  gymEmail: string;
  label: string;
  /** The configured WhatsApp number and prefilled message, when they exist. */
  whatsappNumber?: string;
  whatsappMessage?: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  goal?: string;
  message?: string;
  form?: string;
}

type Step = 'tiers' | 'form' | 'sent';

const mailto = (gymEmail: string, subject: string) =>
  `mailto:${gymEmail}?subject=${encodeURIComponent(subject)}`;

/**
 * The message that opens in WhatsApp once a request has been saved.
 * Composed from the pass the visitor chose and the gym's own configuration —
 * never a plan, term or price that does not exist.
 */
const quoteMessage = (base: string, tier: MembershipTier) =>
  membershipMessage(base, tier.name, { validity: tier.validity, price: tier.price });

export default function MembershipModal({
  tiers,
  gymEmail,
  label,
  whatsappNumber = '',
  whatsappMessage = ''
}: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('tiers');
  const [tier, setTier] = useState<MembershipTier | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [goal, setGoal] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState('');
  const [statusKind, setStatusKind] = useState<'idle' | 'error'>('idle');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  /* Every open starts at the pass list with a blank form. */
  useEffect(() => {
    if (!open) return;
    setStep('tiers');
    setTier(null);
    setName('');
    setEmail('');
    setPhone('');
    setGoal('');
    setMessage('');
    setErrors({});
    setStatus('');
    setStatusKind('idle');
  }, [open]);

  const close = () => setOpen(false);

  const pick = (next: MembershipTier) => {
    setTier(next);
    setStep('form');
    setErrors({});
    setStatus('');
    setStatusKind('idle');
  };

  const validate = () => {
    const next: FormErrors = {};
    if (!name.trim()) next.name = 'Please add your name.';
    if (!email.trim()) next.email = 'Please add your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      next.email = 'That email address does not look right.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !tier) return;

    if (!validate()) {
      setStatus('Some details still need fixing.');
      setStatusKind('error');
      return;
    }

    /* The WhatsApp tab is opened here, synchronously, inside the click. Every
       browser allows a window a user gesture opens; none allow one opened after
       a network round trip. The tab is then navigated once the enquiry is safely
       stored, or closed if it is not — so no visitor is left staring at a blank
       tab because the API was slow or down. */
    const whatsappTarget = whatsappHref(whatsappNumber, quoteMessage(whatsappMessage, tier));
    const pendingTab = whatsappTarget ? window.open('about:blank', '_blank') : null;

    setSubmitting(true);
    setStatus('Sending your request…');
    setStatusKind('idle');

    try {
      const res = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          goal: goal.trim(),
          message: `Quote for ${tier.name} (${tier.price}).${message.trim() ? ` ${message.trim()}` : ''}`,
          source: 'membership'
        })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        /* The API reports field errors in two shapes depending on which
           middleware caught the request — read both. */
        const raw = (data?.fields || data?.details?.fields || {}) as Record<string, unknown>;
        const flat: FormErrors = {};
        for (const [key, value] of Object.entries(raw)) {
          flat[key.split('.').pop() as keyof FormErrors] = String(value);
        }
        setErrors(flat);
        setStatus(data.error || 'The request could not be sent.');
        setStatusKind('error');
        /* The enquiry never reached us, so the tab must not open either. */
        pendingTab?.close();
        return;
      }

      /* The enquiry is on the team's list. Now the chat opens with the pass,
         the term and the price already written out. */
      if (pendingTab && whatsappTarget) {
        pendingTab.location.href = whatsappTarget;
      }

      setStep('sent');
    } catch {
      setStatus("That didn't reach the server. Email the team directly instead — the link is below.");
      setStatusKind('error');
      pendingTab?.close();
    } finally {
      setSubmitting(false);
    }
  };

  const fieldProps = (field: keyof FormErrors) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `quote-${field}-error` : undefined
  });

  /* No passes configured yet — the section keeps its original mailto link. */
  if (tiers.length === 0) {
    return (
      <a className="btn btn--lime" href={mailto(gymEmail, 'GYMBOXX Reloaded — membership details')}>
        <span>{label}</span>
        <span className="btn__icon" aria-hidden="true">
          <svg className="icon">
            <use href="#i-arrow" />
          </svg>
        </span>
      </a>
    );
  }

  return (
    <>
      <button className="btn btn--lime" type="button" onClick={() => setOpen(true)}>
        <span>{label}</span>
        <span className="btn__icon" aria-hidden="true">
          <svg className="icon">
            <use href="#i-arrow" />
          </svg>
        </span>
      </button>

      <dialog
        className="modal modal--quote"
        ref={dialogRef}
        aria-labelledby="quote-modal-title"
        onClose={close}
        onClick={event => {
          if (event.target === dialogRef.current) close();
        }}
      >
        <div className="modal__bar">
          <p className="modal__label" id="quote-modal-title">
            {step === 'sent'
              ? 'Request sent'
              : step === 'form' && tier
                ? `Quote — ${tier.name}`
                : 'Membership passes'}
          </p>
          <button className="modal__close" type="button" onClick={close} aria-label="Close the membership window">
            <svg className="icon" aria-hidden="true">
              <use href="#i-close" />
            </svg>
          </button>
        </div>

        {step === 'tiers' ? (
          <div className="quote__body">
            <p className="quote__lede">
              Same floor, choose the pass that fits. Pick a pass — the exact terms come back from
              the team, not a bot.
            </p>

            <div className="quote__tiers">
              {tiers.map((item, index) => (
                <article className="pass-tier" key={`${item.name}-${index}`}>
                  <header className="pass-tier__head">
                    <span>{`Pass ${String(index + 1).padStart(2, '0')}`}</span>
                    <span>{item.validity}</span>
                  </header>
                  <h3 className="pass-tier__name">{item.name}</h3>
                  <p className="pass-tier__price">{item.price}</p>
                  <ul className="pass-tier__benefits">
                    {(item.benefits ?? [])
                      .map(benefit => String(benefit ?? '').trim())
                      .filter(Boolean)
                      .map((benefit, i) => (
                        <li key={`${benefit}-${i}`}>{benefit}</li>
                      ))}
                  </ul>
                  {item.note ? <p className="pass-tier__note">{item.note}</p> : null}
                  <button className="btn btn--lime btn--sm pass-tier__cta" type="button" onClick={() => pick(item)}>
                    <span>Request a quote</span>
                    <span className="btn__icon" aria-hidden="true">
                      <svg className="icon">
                        <use href="#i-arrow" />
                      </svg>
                    </span>
                  </button>
                </article>
              ))}
            </div>

            <p className="quote__foot">
              Prefer email?{' '}
              <a href={mailto(gymEmail, 'GYMBOXX Reloaded — membership details')}>Write to the team directly</a>.
            </p>
          </div>
        ) : null}

        {step === 'form' && tier ? (
          <div className="quote__body quote__body--form">
            <button className="quote__back" type="button" onClick={() => setStep('tiers')}>
              <svg className="icon" aria-hidden="true">
                <use href="#i-arrow" />
              </svg>
              All passes
            </button>

            <p className="quote__for">
              <span>Quote for</span>
              <strong>{tier.name}</strong>
              <span>
                {tier.price} · {tier.validity}
              </span>
            </p>

            <form className="quote-form" onSubmit={onSubmit} noValidate>
              <div className="field">
                <label htmlFor="quote-name">Full name</label>
                <input
                  id="quote-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={event => {
                    setName(event.target.value);
                    setErrors(current => ({ ...current, name: undefined }));
                  }}
                  {...fieldProps('name')}
                />
                {errors.name ? (
                  <p className="field__hint field__hint--error" id="quote-name-error">
                    {errors.name}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="quote-email">Email address</label>
                <input
                  id="quote-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@gmail.com"
                  value={email}
                  onChange={event => {
                    setEmail(event.target.value);
                    setErrors(current => ({ ...current, email: undefined }));
                  }}
                  {...fieldProps('email')}
                />
                {errors.email ? (
                  <p className="field__hint field__hint--error" id="quote-email-error">
                    {errors.email}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="quote-phone">Phone (optional)</label>
                <input
                  id="quote-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="Best number to reach you"
                  value={phone}
                  onChange={event => {
                    setPhone(event.target.value);
                    setErrors(current => ({ ...current, phone: undefined }));
                  }}
                  {...fieldProps('phone')}
                />
                {errors.phone ? (
                  <p className="field__hint field__hint--error" id="quote-phone-error">
                    {errors.phone}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="quote-goal">Training goal (optional)</label>
                <input
                  id="quote-goal"
                  name="goal"
                  type="text"
                  maxLength={200}
                  placeholder="Strength, conditioning, a first pull-up…"
                  value={goal}
                  onChange={event => {
                    setGoal(event.target.value);
                    setErrors(current => ({ ...current, goal: undefined }));
                  }}
                  {...fieldProps('goal')}
                />
                {errors.goal ? (
                  <p className="field__hint field__hint--error" id="quote-goal-error">
                    {errors.goal}
                  </p>
                ) : null}
              </div>

              <div className="field field--wide">
                <label htmlFor="quote-message">Message (optional)</label>
                <textarea
                  id="quote-message"
                  name="message"
                  rows={3}
                  maxLength={2000}
                  placeholder="Anything the team should know before they reply."
                  value={message}
                  onChange={event => {
                    setMessage(event.target.value);
                    setErrors(current => ({ ...current, message: undefined }));
                  }}
                  {...fieldProps('message')}
                />
                {errors.message ? (
                  <p className="field__hint field__hint--error" id="quote-message-error">
                    {errors.message}
                  </p>
                ) : null}
              </div>

              {status ? (
                <p className={`quote-form__status${statusKind === 'error' ? ' is-error' : ''}`} role="status">
                  {status}
                </p>
              ) : null}

              <div className="quote-form__actions">
                <button className="btn btn--lime" type="submit" disabled={submitting}>
                  <span>{submitting ? 'Sending…' : 'Send request'}</span>
                  <span className="btn__icon" aria-hidden="true">
                    <svg className="icon">
                      <use href="#i-arrow" />
                    </svg>
                  </span>
                </button>
                <p className="quote-form__note">
                  Goes to the team&apos;s enquiry list — no auto-reply, nothing is confirmed until they
                  reply.
                </p>
              </div>
            </form>

            <p className="quote__foot">
              Or{' '}
              <a href={mailto(gymEmail, `GYMBOXX Reloaded — quote for ${tier.name}`)}>
                email the team directly
              </a>
              .
            </p>
          </div>
        ) : null}

        {step === 'sent' ? (
          <div className="quote__body quote__body--sent">
            {/* The pass the visitor chose is still in state, so the WhatsApp
                link can name it. */}
            {tier
              ? (() => {
                  const sentHref = whatsappHref(whatsappNumber, quoteMessage(whatsappMessage, tier));
                  return sentHref ? (
                    <a className="quote__sent-wa" href={sentHref} target="_blank" rel="noopener">
                      Continue on WhatsApp
                    </a>
                  ) : null;
                })()
              : null}
            <p className="quote__sent-title">Request sent.</p>
            <p className="quote__sent-body">
              It&apos;s on the team&apos;s enquiry list with your pass choice attached. No auto-reply —
              nothing is confirmed until a person gets back to you.
            </p>
            <div className="quote__sent-actions">
              <button className="btn btn--lime btn--sm" type="button" onClick={close}>
                <span>Back to the floor</span>
                <span className="btn__icon" aria-hidden="true">
                  <svg className="icon">
                    <use href="#i-arrow" />
                  </svg>
                </span>
              </button>
              <a className="quote__sent-mail" href={mailto(gymEmail, 'GYMBOXX Reloaded — membership')}>
                {gymEmail}
              </a>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
