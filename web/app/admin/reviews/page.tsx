'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, formatDateTime, reviews as reviewsApi } from '@/lib/adminApi';
import type { Review } from '@/lib/types';
import {
  Badge,
  Button,
  Card,
  ConfirmButton,
  EmptyState,
  Field,
  Modal,
  Notice,
  Select,
  Spinner,
  TextArea,
  TextInput,
  Thumb,
  Toggle
} from '@/components/admin/kit';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Published' },
  { value: 'rejected', label: 'Rejected' }
] as const;

const STATUS_TONE: Record<Review['status'], 'warn' | 'ok' | 'bad'> = {
  pending: 'warn',
  approved: 'ok',
  rejected: 'bad'
};

const STATUS_LABEL: Record<Review['status'], string> = {
  pending: 'Awaiting approval',
  approved: 'Published',
  rejected: 'Rejected'
};

function Stars({ value }: { value: number }) {
  return (
    <span className="stars-a" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(star => (
        <svg key={star} className={star <= value ? 'is-on' : undefined} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9 2.9-6Z" />
        </svg>
      ))}
    </span>
  );
}

export default function AdminReviewsPage() {
  const [status, setStatus] = useState<string>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Review[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Review | null>(null);
  const [draft, setDraft] = useState<Partial<Review>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      const res = await reviewsApi.list({ status: status || undefined, search: query || undefined, limit: 100 });
      setItems(res.items);
      setCounts(res.counts || {});
      setTotal(res.total);
      setState('ready');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The reviews could not be loaded.');
      setState('error');
    }
  }, [status, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const openEdit = (review: Review) => {
    setEditing(review);
    setDraft({
      name: review.name,
      email: review.email,
      rating: review.rating,
      text: review.text,
      tone: review.tone,
      featured: review.featured,
      status: review.status,
      moderationNote: review.moderationNote
    });
    setFieldErrors({});
  };

  const moderate = async (review: Review, next: Review['status']) => {
    setBusyId(review._id);
    setNotice('');
    setError('');
    try {
      await reviewsApi.moderate(review._id, next);
      setNotice(
        next === 'approved'
          ? `Review from ${review.name} is now published on the site.`
          : next === 'rejected'
            ? `Review from ${review.name} was rejected — it is no longer public.`
            : `Review from ${review.name} was returned to pending.`
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That change could not be saved.');
    } finally {
      setBusyId('');
    }
  };

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFieldErrors({});
    setError('');
    try {
      await reviewsApi.update(editing._id, draft);
      setNotice('The review was updated.');
      setEditing(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields);
        setError(err.message);
      } else {
        setError('That change could not be saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (review: Review) => {
    setNotice('');
    setError('');
    try {
      await reviewsApi.remove(review._id);
      setNotice('The review was deleted.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The review could not be deleted.');
    }
  };

  const shown = useMemo(() => items.length, [items]);

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Reviews</p>
        <h1 className="page-head__title">Member feedback</h1>
        <p className="page-head__lede">
          Reviews submitted from the site arrive as <strong>pending</strong> and stay invisible to the
          public until an administrator approves them.
        </p>
      </header>

      {notice ? <Notice kind="ok">{notice}</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <div className="filters">
          <div className="filters__tabs" role="group" aria-label="Filter by status">
            {STATUS_TABS.map(tab => {
              const active = status === tab.value;
              const count = tab.value ? counts[tab.value] ?? 0 : Object.values(counts).reduce((a, b) => a + b, 0);
              return (
                <button
                  key={tab.value || 'all'}
                  type="button"
                  className={`chip-a${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setStatus(tab.value)}
                >
                  {tab.label}
                  <span className="chip-a__count">{count}</span>
                </button>
              );
            })}
          </div>

          <form
            className="filters__search"
            role="search"
            onSubmit={event => {
              event.preventDefault();
              setQuery(search.trim());
            }}
          >
            <label className="visually-hidden" htmlFor="review-search">
              Search reviews
            </label>
            <input
              id="review-search"
              className="input-a"
              type="search"
              value={search}
              placeholder="Search name, email or text"
              onChange={event => setSearch(event.target.value)}
            />
            <Button variant="ghost" size="sm" onClick={() => setQuery(search.trim())}>
              Search
            </Button>
          </form>
        </div>

        <p className="panel__meta">
          Showing {shown} of {total} reviews
        </p>

        {state === 'loading' ? <Spinner label="Loading reviews…" /> : null}

        {state === 'ready' && !items.length ? (
          <EmptyState
            title="No reviews match this filter"
            body="Submitted reviews land in Pending. Clear the search or switch tabs to see the rest."
          />
        ) : null}

        {state === 'ready' && items.length ? (
          <ul className="review-rows">
            {items.map(review => (
              <li className="review-row" key={review._id}>
                <div className="review-row__top">
                  <Thumb src={review.photo} alt={review.photoName || review.name} />
                  <div className="review-row__who">
                    <strong>{review.name}</strong>
                    <span>{review.email}</span>
                  </div>
                  <Badge tone={STATUS_TONE[review.status]}>{STATUS_LABEL[review.status]}</Badge>
                  {review.featured ? <Badge tone="info">Featured</Badge> : null}
                </div>

                <p className="review-row__body">{review.text}</p>

                <div className="review-row__meta">
                  <Stars value={review.rating} />
                  <span>
                    {review.role || 'Member'} · {review.date || 'No date'} · submitted{' '}
                    {formatDateTime(review.createdAt)}
                  </span>
                </div>

                {review.moderationNote ? (
                  <p className="review-row__note">
                    <strong>Moderation note:</strong> {review.moderationNote}
                  </p>
                ) : null}

                <div className="review-row__actions">
                  {review.status !== 'approved' ? (
                    <Button
                      size="sm"
                      onClick={() => moderate(review, 'approved')}
                      loading={busyId === review._id}
                    >
                      Approve & publish
                    </Button>
                  ) : null}
                  {review.status !== 'pending' ? (
                    <Button variant="ghost" size="sm" onClick={() => moderate(review, 'pending')}>
                      Return to pending
                    </Button>
                  ) : null}
                  {review.status !== 'rejected' ? (
                    <Button variant="ghost" size="sm" onClick={() => moderate(review, 'rejected')}>
                      Reject
                    </Button>
                  ) : null}
                  <Button variant="quiet" size="sm" onClick={() => openEdit(review)}>
                    Edit details
                  </Button>
                  <ConfirmButton
                    onConfirm={() => remove(review)}
                    message={`Permanently delete the review from ${review.name}? This cannot be undone.`}
                  >
                    Delete
                  </ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      {/* ------------------------------------------------------------ editing */}
      <Modal
        open={Boolean(editing)}
        title="Edit review"
        onClose={() => setEditing(null)}
        wide
      >
        {editing ? (
          <form className="form-a" onSubmit={saveEdit} noValidate>
            <div className="form-a__grid">
              <Field label="Full name" htmlFor="edit-name" error={fieldErrors.name}>
                <TextInput
                  id="edit-name"
                  value={draft.name || ''}
                  onChange={value => setDraft(current => ({ ...current, name: value }))}
                  invalid={Boolean(fieldErrors.name)}
                  describedBy={fieldErrors.name ? 'edit-name-error' : undefined}
                />
              </Field>

              <Field label="Email address" htmlFor="edit-email" error={fieldErrors.email}>
                <TextInput
                  id="edit-email"
                  type="email"
                  value={draft.email || ''}
                  onChange={value => setDraft(current => ({ ...current, email: value }))}
                  invalid={Boolean(fieldErrors.email)}
                  describedBy={fieldErrors.email ? 'edit-email-error' : undefined}
                />
              </Field>

              <Field
                label="Star rating"
                htmlFor="edit-rating"
                hint="Pick 1–5. Approved reviews keep the rating the member chose."
              >
                <Select
                  id="edit-rating"
                  value={String(draft.rating ?? 5)}
                  onChange={value => setDraft(current => ({ ...current, rating: Number(value) }))}
                  options={[5, 4, 3, 2, 1].map(value => ({ value: String(value), label: `${value} star${value > 1 ? 's' : ''}` }))}
                />
              </Field>

              <Field label="Status" htmlFor="edit-status">
                <Select
                  id="edit-status"
                  value={draft.status || 'pending'}
                  onChange={value => setDraft(current => ({ ...current, status: value as Review['status'] }))}
                  options={[
                    { value: 'pending', label: 'Pending' },
                    { value: 'approved', label: 'Approved' },
                    { value: 'rejected', label: 'Rejected' }
                  ]}
                />
              </Field>

              <Field label="Review text" htmlFor="edit-text" wide error={fieldErrors.text}>
                <TextArea
                  id="edit-text"
                  rows={5}
                  value={draft.text || ''}
                  onChange={value => setDraft(current => ({ ...current, text: value }))}
                  invalid={Boolean(fieldErrors.text)}
                  describedBy={fieldErrors.text ? 'edit-text-error' : undefined}
                />
              </Field>

              <Field label="Card tone" htmlFor="edit-tone">
                <Select
                  id="edit-tone"
                  value={draft.tone || 'lime'}
                  onChange={value => setDraft(current => ({ ...current, tone: value as Review['tone'] }))}
                  options={[
                    { value: 'lime', label: 'Lime' },
                    { value: 'cobalt', label: 'Cobalt' },
                    { value: 'bone', label: 'Bone' }
                  ]}
                />
              </Field>

              <div className="field-a field-a--wide">
                <Toggle
                  id="edit-featured"
                  label="Show as the lead review on the site"
                  checked={Boolean(draft.featured)}
                  onChange={value => setDraft(current => ({ ...current, featured: value }))}
                />
              </div>

              <Field label="Moderation note" htmlFor="edit-note" wide hint="Internal only — never shown on the site.">
                <TextArea
                  id="edit-note"
                  rows={2}
                  value={draft.moderationNote || ''}
                  onChange={value => setDraft(current => ({ ...current, moderationNote: value }))}
                />
              </Field>
            </div>

            <div className="modal-a__foot">
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save review
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}