'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, enquiries as enquiriesApi, formatDateTime } from '@/lib/adminApi';
import type { Enquiry } from '@/lib/types';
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
  TextArea
} from '@/components/admin/kit';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'closed', label: 'Closed' }
] as const;

const STATUS_TONE: Record<Enquiry['status'], 'warn' | 'info' | 'neutral'> = {
  new: 'warn',
  contacted: 'info',
  closed: 'neutral'
};

const STATUS_LABEL: Record<Enquiry['status'], string> = {
  new: 'New',
  contacted: 'Contacted',
  closed: 'Closed'
};

export default function AdminEnquiriesPage() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Enquiry[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      const res = await enquiriesApi.list({
        status: status || undefined,
        search: query || undefined,
        limit: 100
      });
      setItems(res.items);
      setCounts(res.counts || {});
      setTotal(res.total);
      setState('ready');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The enquiries could not be loaded.');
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

  const open = (enquiry: Enquiry) => {
    setSelected(enquiry);
    setNote(enquiry.note);
  };

  const setStatusOf = async (enquiry: Enquiry, next: Enquiry['status'], withNote?: string) => {
    setBusyId(enquiry._id);
    setNotice('');
    setError('');
    try {
      await enquiriesApi.update(enquiry._id, {
        status: next,
        ...(withNote !== undefined ? { note: withNote } : {})
      });
      setNotice(`Enquiry from ${enquiry.name} marked ${STATUS_LABEL[next].toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That change could not be saved.');
    } finally {
      setBusyId('');
    }
  };

  const remove = async (enquiry: Enquiry) => {
    setNotice('');
    setError('');
    try {
      await enquiriesApi.remove(enquiry._id);
      setNotice('The enquiry was deleted.');
      if (selected?._id === enquiry._id) setSelected(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The enquiry could not be deleted.');
    }
  };

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Enquiries</p>
        <h1 className="page-head__title">Membership requests</h1>
        <p className="page-head__lede">
          Submitted from the membership section of the public site. Nothing is auto-replied — the
          details are here for the team to action.
        </p>
      </header>

      {notice ? <Notice kind="ok">{notice}</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <div className="filters">
          <div className="filters__tabs" role="group" aria-label="Filter by status">
            {STATUS_TABS.map(tab => {
              const active = status === tab.value;
              const count = tab.value
                ? counts[tab.value] ?? 0
                : Object.values(counts).reduce((a, b) => a + b, 0);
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
            <label className="visually-hidden" htmlFor="enquiry-search">
              Search enquiries
            </label>
            <input
              id="enquiry-search"
              className="input-a"
              type="search"
              value={search}
              placeholder="Search name, email, goal or message"
              onChange={event => setSearch(event.target.value)}
            />
            <Button variant="ghost" size="sm" onClick={() => setQuery(search.trim())}>
              Search
            </Button>
          </form>
        </div>

        <p className="panel__meta">
          Showing {items.length} of {total} enquiries
        </p>

        {state === 'loading' ? <Spinner label="Loading enquiries…" /> : null}

        {state === 'ready' && !items.length ? (
          <EmptyState
            title="No enquiries yet"
            body="When someone asks about membership, coaching or a trial session, the request appears here."
          />
        ) : null}

        {state === 'ready' && items.length ? (
          <ul className="enquiry-rows">
            {items.map(enquiry => (
              <li className="enquiry-row" key={enquiry._id}>
                <div className="enquiry-row__top">
                  <div className="enquiry-row__who">
                    <strong>{enquiry.name}</strong>
                    <span>
                      <a href={`mailto:${enquiry.email}`}>{enquiry.email}</a>
                      {enquiry.phone ? ` · ${enquiry.phone}` : ''}
                    </span>
                  </div>
                  <Badge tone={STATUS_TONE[enquiry.status]}>{STATUS_LABEL[enquiry.status]}</Badge>
                </div>

                {enquiry.goal ? <p className="enquiry-row__goal">{enquiry.goal}</p> : null}
                {enquiry.message ? <p className="enquiry-row__body">{enquiry.message}</p> : null}

                <div className="enquiry-row__meta">
                  <span>Source: {enquiry.source}</span>
                  <span>Received {formatDateTime(enquiry.createdAt)}</span>
                </div>

                {enquiry.note ? (
                  <p className="enquiry-row__note">
                    <strong>Team note:</strong> {enquiry.note}
                  </p>
                ) : null}

                <div className="enquiry-row__actions">
                  <Button size="sm" onClick={() => open(enquiry)}>
                    Open
                  </Button>
                  {enquiry.status !== 'contacted' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setStatusOf(enquiry, 'contacted')}
                      loading={busyId === enquiry._id}
                    >
                      Mark contacted
                    </Button>
                  ) : null}
                  {enquiry.status !== 'closed' ? (
                    <Button variant="ghost" size="sm" onClick={() => setStatusOf(enquiry, 'closed')}>
                      Close
                    </Button>
                  ) : null}
                  <ConfirmButton
                    onConfirm={() => remove(enquiry)}
                    message={`Permanently delete the enquiry from ${enquiry.name}? This cannot be undone.`}
                  >
                    Delete
                  </ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <Modal
        open={Boolean(selected)}
        title={selected ? `Enquiry from ${selected.name}` : 'Enquiry'}
        onClose={() => setSelected(null)}
        wide
      >
        {selected ? (
          <div className="stack">
            <dl className="detail-a">
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${selected.email}`}>{selected.email}</a>
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{selected.phone || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Goal</dt>
                <dd>{selected.goal || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{selected.source}</dd>
              </div>
              <div>
                <dt>Received</dt>
                <dd>{formatDateTime(selected.createdAt)}</dd>
              </div>
            </dl>

            {selected.message ? (
              <div>
                <h3 className="detail-a__title">Message</h3>
                <p className="detail-a__message">{selected.message}</p>
              </div>
            ) : null}

            <Field label="Team note" htmlFor="enquiry-note" hint="Internal only — never shown on the site.">
              <TextArea
                id="enquiry-note"
                rows={3}
                value={note}
                onChange={value => setNote(value)}
                placeholder="What did the team agree with this member?"
              />
            </Field>

            <Field label="Status" htmlFor="enquiry-status">
              <Select
                id="enquiry-status"
                value={selected.status}
                onChange={value => setStatusOf(selected, value as Enquiry['status'], note)}
                options={[
                  { value: 'new', label: 'New' },
                  { value: 'contacted', label: 'Contacted' },
                  { value: 'closed', label: 'Closed' }
                ]}
              />
            </Field>

            <div className="modal-a__foot">
              <Button variant="ghost" onClick={() => setSelected(null)}>
                Close
              </Button>
              <Button
                onClick={() => setStatusOf(selected, selected.status, note)}
                loading={busyId === selected._id}
              >
                Save note
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}