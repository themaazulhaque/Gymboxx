'use client';

import { useEffect, useRef, useState } from 'react';
import type { Review } from '@/lib/types';
import SmartImage from './SmartImage';
import ReviewPhotoCropper from './ReviewPhotoCropper';

/**
 * The published reviews.
 *
 * Only reviews an administrator has approved are ever rendered here — the
 * API filters them server-side, so an unapproved review cannot leak into the
 * page even if the client asks for it.
 */
export default function Reviews({ reviews }: { reviews: Review[] }) {
  const [enlargedPhoto, setEnlargedPhoto] = useState<string | null>(null);

  /* Escape closes the enlarged photo, and the page behind it holds still. */
  useEffect(() => {
    if (!enlargedPhoto) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEnlargedPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [enlargedPhoto]);

  if (!reviews.length) return null;

  return (
    <>
      <div className="reviews__list" data-reviews>
        {reviews.map(item => (
          <article className={`review${item.featured ? ' review--lead' : ''}`} data-review-id={item._id} key={item._id}>
            <svg className="review__mark" aria-hidden="true" viewBox="0 0 48 36">
              <path d="M20 36V21C20 9 26 2 37 0l2 6c-6 2-9 6-9 12h9v18H20Zm-20 0V21C0 9 6 2 17 0l2 6c-6 2-9 6-9 12h9v18H0Z" />
            </svg>
            <span className="review__stars" role="img" aria-label={`${item.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, i) => (
                <svg key={i} className={`icon${i < item.rating ? ' is-on' : ''}`} aria-hidden="true">
                  <use href="#i-star" />
                </svg>
              ))}
            </span>
            <blockquote>{item.text}</blockquote>
            <footer className="review__foot">
              <span className="review__avatar">
                {item.photo ? (
                  <button
                    type="button"
                    className="review__avatar-btn"
                    onClick={() => setEnlargedPhoto(item.photo)}
                    aria-label={`Enlarge ${item.name}'s photo`}
                  >
                    <SmartImage src={item.photo} alt="" width={88} height={88} />
                  </button>
                ) : null}
              </span>
              <span className="review__who">
                <strong>{item.name}</strong>
                <span>{[item.role, item.date].filter(Boolean).join(' · ')}</span>
              </span>
            </footer>
          </article>
        ))}
      </div>

      {enlargedPhoto && (
        <div
          className="review-photo-modal"
          onClick={() => setEnlargedPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged review photo"
        >
          <button
            className="review-photo-modal__close"
            type="button"
            onClick={() => setEnlargedPhoto(null)}
            aria-label="Close enlarged photo"
            autoFocus
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
          <img src={enlargedPhoto} alt="" />
        </div>
      )}
    </>
  );
}

/* ==========================================================================
   ADD A REVIEW — compact trigger + modal
   ========================================================================== */

interface FormErrors {
  name?: string;
  email?: string;
  rating?: string;
  text?: string;
  photo?: string;
  form?: string;
}

export function AddReview() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [rating, setRating] = useState(0);
  /* The three text fields are controlled so that reopening the modal always
     starts from a blank form — an uncontrolled input would keep whatever the
     previous visitor to the dialog typed. */
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState('');
  const [statusKind, setStatusKind] = useState<'idle' | 'ok' | 'error'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [photo, setPhoto] = useState<{ path: string; name: string } | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Reset the form every time the dialog is opened.
  useEffect(() => {
    if (!open) return;
    setRating(0);
    setName('');
    setEmail('');
    setText('');
    setErrors({});
    setStatus('');
    setStatusKind('idle');
    setPhoto(null);
    setPhotoPreview('');
    setPendingFile(null);
    if (fileRef.current) fileRef.current.value = '';
  }, [open]);

  const close = () => {
    setOpen(false);
  };

  const pickStars = (value: number) => {
    setRating(value);
    setErrors(current => ({ ...current, rating: undefined }));
  };

  const onFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrors(current => ({ ...current, photo: 'That file is not an image — choose a JPG or PNG.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors(current => ({ ...current, photo: 'That image is larger than 5 MB. Choose a smaller one.' }));
      return;
    }

    setErrors(current => ({ ...current, photo: undefined }));
    setPhoto(null);
    setPhotoPreview('');
    setPendingFile(file);
  };

  const onCropResult = (result: { path: string; name: string }) => {
    setPhoto(result);
    setPhotoPreview(result.path);
    setPendingFile(null);
    setStatus('Photo attached.');
    setStatusKind('idle');
  };

  const onCropCancel = () => {
    setPendingFile(null);
    setPhotoPreview('');
    setPhoto(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const validate = () => {
    const next: FormErrors = {};

    if (!name.trim()) next.name = 'Please add your name.';
    if (!email.trim()) next.email = 'Please add your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      next.email = 'That email address does not look right.';
    }
    if (!rating) next.rating = 'Please choose a star rating.';
    if (!text.trim()) next.text = 'Please write your review.';

    setErrors(next);
    return { ok: Object.keys(next).length === 0 };
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const { ok } = validate();
    if (!ok) {
      setStatus('Some details still need fixing.');
      setStatusKind('error');
      return;
    }

    setSubmitting(true);
    setStatus('Sending your review…');
    setStatusKind('idle');

    try {
      const res = await fetch('/api/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          rating,
          text,
          photo: photo?.path || '',
          photoName: photo?.name || ''
        })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        /* The API reports field errors in two shapes depending on which
           middleware caught the request — read both. */
        const fields = data?.fields || data?.details?.fields || {};
        const flat: FormErrors = {};
        for (const [key, message] of Object.entries(fields)) {
          const short = key.split('.').pop() as keyof FormErrors;
          flat[short] = String(message);
        }
        setErrors(flat);
        setStatus(data.error || 'The review could not be sent.');
        setStatusKind('error');
        return;
      }

      setStatus(data.message || 'Your review has been sent.');
      setStatusKind('ok');
      setTimeout(() => setOpen(false), 2600);
    } catch {
      setStatus('The review could not be sent. Please try again in a moment.');
      setStatusKind('error');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldProps = (name: keyof FormErrors) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined
  });

  return (
    <>
      <div className="review-cta">
        <button className="review-cta__btn" type="button" onClick={() => setOpen(true)}>
          <span className="review-cta__icon" aria-hidden="true">
            <svg className="icon">
              <use href="#i-plus" />
            </svg>
          </span>
          <span className="review-cta__label">Add a review</span>
          <svg className="icon review-cta__arrow" aria-hidden="true">
            <use href="#i-arrow" />
          </svg>
        </button>
      </div>

      <dialog
        className="modal modal--review"
        ref={dialogRef}
        aria-labelledby="review-modal-title"
        onClose={close}
        onClick={event => {
          if (event.target === dialogRef.current) close();
        }}
      >
        <div className="modal__bar">
          <p className="modal__label" id="review-modal-title">
            Add a review
          </p>
          <button className="modal__close" type="button" onClick={close} aria-label="Close the review form">
            <svg className="icon" aria-hidden="true">
              <use href="#i-close" />
            </svg>
          </button>
        </div>

        <form className="review-form" ref={formRef} onSubmit={onSubmit} noValidate>
          <p className="review-form__lede">
            Tell us how the room treated you. Your review goes to the team first — it appears on the
            site once it has been approved.
          </p>

          <div className="review-form__grid">
            <div className="field">
              <label htmlFor="review-name">Full name</label>
              <input id="review-name" name="name" type="text" autoComplete="name" placeholder="Your name" value={name} onChange={event => { setName(event.target.value); setErrors(current => ({ ...current, name: undefined })); }} {...fieldProps('name')} />
              {errors.name ? (
                <p className="field__hint field__hint--error" id="name-error">
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="review-email">Email address</label>
              <input id="review-email" name="email" type="email" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={event => { setEmail(event.target.value); setErrors(current => ({ ...current, email: undefined })); }} {...fieldProps('email')} />
              {errors.email ? (
                <p className="field__hint field__hint--error" id="email-error">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="field field--rating review-form__row--wide">
              <span className="field__label" id="rating-label">
                Star rating
              </span>
              <div className="stars" role="radiogroup" aria-labelledby="rating-label">
                {[1, 2, 3, 4, 5].map(value => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} star${value > 1 ? 's' : ''}`}
                    className={value <= rating ? 'is-on' : undefined}
                    onClick={() => pickStars(value)}
                    onKeyDown={event => {
                      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                        event.preventDefault();
                        const next = Math.min(5, Math.max(1, rating + (event.key === 'ArrowRight' ? 1 : -1)));
                        pickStars(next);
                      }
                    }}
                  >
                    <svg className="icon" aria-hidden="true">
                      <use href="#i-star" />
                    </svg>
                  </button>
                ))}
              </div>
              <p className="field__hint">
                {rating ? `${rating} of 5 selected` : 'No rating selected yet'}
                {errors.rating ? (
                  <span className="field__hint--error" id="rating-error">
                    {' '}
                    — {errors.rating}
                  </span>
                ) : null}
              </p>
            </div>

            <div className="field field--wide review-form__row--wide">
              <label htmlFor="review-text">Your review</label>
              <textarea id="review-text" name="text" rows={4} placeholder="What changed for you on this floor?" value={text} onChange={event => { setText(event.target.value); setErrors(current => ({ ...current, text: undefined })); }} {...fieldProps('text')} />
              {errors.text ? (
                <p className="field__hint field__hint--error" id="text-error">
                  {errors.text}
                </p>
              ) : null}
            </div>

            <div className="field field--photo review-form__row--wide">
              <label htmlFor="review-photo">Profile photo (optional)</label>
              <div className="upload">
                <input
                  id="review-photo"
                  name="photo"
                  type="file"
                  accept="image/*"
                  className="upload__input"
                  ref={fileRef}
                  onChange={onFileChange}
                  disabled={Boolean(pendingFile)}
                />
                <label htmlFor="review-photo" className="upload__label">
                  <svg className="icon" aria-hidden="true">
                    <use href="#i-plus" />
                  </svg>
                  <span>
                    <strong>{pendingFile ? 'Framing…' : 'Choose an image'}</strong> from your computer
                  </span>
                </label>
                {photoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- the uploaded file or its local preview
                  <img className="upload__preview" src={photoPreview} alt="" />
                ) : null}
                {errors.photo ? (
                  <p className="field__hint field__hint--error" id="photo-error">
                    {errors.photo}
                  </p>
                ) : (
                  <p className="field__hint">JPG or PNG, up to 5 MB. Optional.</p>
                )}
              </div>
              {pendingFile ? (
                <ReviewPhotoCropper
                  file={pendingFile}
                  onResult={onCropResult}
                  onCancel={onCropCancel}
                />
              ) : null}
            </div>
          </div>

          <div className="review-form__foot">
            <p
              className={`review-form__status${statusKind === 'ok' ? ' review-form__status--ok' : ''}${
                statusKind === 'error' ? ' review-form__status--error' : ''
              }`}
              role="status"
              aria-live="polite"
            >
              {status}
            </p>
            <button className="btn btn--lime" type="submit" disabled={submitting}>
              <span>{submitting ? 'Sending…' : 'Send review'}</span>
              <span className="btn__icon" aria-hidden="true">
                <svg className="icon">
                  <use href="#i-arrow" />
                </svg>
              </span>
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
