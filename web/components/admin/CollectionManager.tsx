'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, crud, uploadFile, uploadImage } from '@/lib/adminApi';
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
} from './kit';

/* -------------------------------------------------------------------------- */
/*  Field descriptors — the screens only describe their forms, the manager    */
/*  renders, validates and saves them.                                        */
/* -------------------------------------------------------------------------- */

type SelectOption = { value: string; label: string };

type BaseField = {
  key: string;
  label: string;
  hint?: string;
  /** A value is required before the form can be saved. */
  required?: boolean;
  wide?: boolean;
};

export type FieldDef =
  | (BaseField & { kind: 'text' | 'textarea' | 'media'; placeholder?: string; rows?: number })
  | (BaseField & { kind: 'select'; options: SelectOption[] })
  | (BaseField & { kind: 'toggle'; toggleLabel?: string })
  | (BaseField & { kind: 'list'; placeholder?: string })
  | (BaseField & { kind: 'pairs' })
  /* One dynamic media block: pick a source, and only the fields that source
     needs are shown. Used by the social manager. */
  | (BaseField & {
      kind: 'mediaSource';
      /** Field holding 'image' | 'video' | 'instagram'. */
      source: string;
      image: string;
      video: string;
      cover: string;
      url: string;
    });

type Item = Record<string, unknown> & { _id: string };

const asString = (value: unknown) => (typeof value === 'string' ? value : '');
const asBool = (value: unknown) => value === true;
const asList = (value: unknown) =>
  Array.isArray(value) ? value.map(entry => String(entry ?? '')).filter(Boolean) : [];
const asPairs = (value: unknown) =>
  Array.isArray(value)
    ? value.map(entry => {
        const pair = entry as { label?: unknown; value?: unknown };
        return { label: asString(pair?.label), value: asString(pair?.value) };
      })
    : [];

export default function CollectionManager({
  title,
  eyebrow,
  lede,
  collection,
  columns,
  fields,
  itemName,
  emptyBody,
  extraActions
}: {
  title: string;
  eyebrow: string;
  lede: string;
  /** Collection segment on the API, e.g. `trainers`. */
  collection: string;
  columns: { key: string; label: string; render?: (item: Item) => ReactNode; width?: string }[];
  fields: FieldDef[];
  itemName: (item: Item) => string;
  emptyBody?: string;
  /** Buttons rendered in the header, e.g. "Filter Instagram". */
  extraActions?: ReactNode;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      /* 100 is the maximum the list endpoint accepts — anything larger is
           rejected with 422 "Invalid filters". */
      const endpoint = `/api/admin/${collection}?limit=100`;
      const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        throw new ApiError(data.error || 'The list could not be loaded.', res.status, data.fields || {});
      }
      setItems(data.items || []);
      setState('ready');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The list could not be loaded.');
      setState('error');
    }
  }, [collection]);

  useEffect(() => {
    load();
  }, [load]);

  const blank = useMemo(() => {
    const next: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.kind === 'toggle') next[field.key] = true;
      else if (field.kind === 'list') next[field.key] = '';
      else if (field.kind === 'pairs') next[field.key] = [{ label: '', value: '' }];
      else if (field.kind === 'select') next[field.key] = field.options[0]?.value ?? '';
      else if (field.kind === 'mediaSource') next[field.source] = 'image';
      else next[field.key] = '';
    }
    return next;
  }, [fields]);

  const toForm = (item: Item) => {
    const next: Record<string, unknown> = { ...blank };
    for (const field of fields) {
      if (field.kind === 'toggle') next[field.key] = asBool(item[field.key]);
      else if (field.kind === 'list') next[field.key] = asList(item[field.key]).join(', ');
      else if (field.kind === 'pairs') next[field.key] = asPairs(item[field.key]);
      else if (field.kind === 'mediaSource') {
        /* A record written before media sources existed is read as whatever the
           old fields describe, so the edit form opens on the right source. */
        const inferred =
          asString(item[field.source]) ||
          (asString(item.preview) ? 'video' : asString(item.image) || asString(item.thumb) ? 'image' : 'image');
        next[field.source] = inferred;
        next[field.image] = asString(item[field.image]) || asString(item.thumb);
        next[field.video] = asString(item[field.video]) || asString(item.preview);
        next[field.cover] = asString(item[field.cover]) || asString(item.thumb);
        next[field.url] = asString(item[field.url]);
      }
      else if (field.kind === 'select' || field.kind === 'text' || field.kind === 'textarea' || field.kind === 'media') {
        next[field.key] = asString(item[field.key]);
      }
    }
    return next;
  };

  const toPayload = () => {
    const payload: Record<string, unknown> = {};
    const errors: Record<string, string> = {};

    for (const field of fields) {
      const value = draft[field.key];
      if (field.kind === 'toggle') {
        payload[field.key] = value === true;
        continue;
      }
      if (field.kind === 'list') {
        payload[field.key] = String(value ?? '')
          .split(',')
          .map(entry => entry.trim())
          .filter(Boolean);
        if (field.required && !(payload[field.key] as string[]).length) {
          errors[field.key] = `Add at least one ${field.label.toLowerCase()}.`;
        }
        continue;
      }
      if (field.kind === 'pairs') {
        const pairs = (Array.isArray(value) ? value : []) as { label: string; value: string }[];
        const clean = pairs
          .map(pair => ({ label: String(pair.label ?? '').trim(), value: String(pair.value ?? '').trim() }))
          .filter(pair => pair.label && pair.value);
        payload[field.key] = clean;
        if (field.required && !clean.length) errors[field.key] = `Add at least one ${field.label.toLowerCase()}.`;
        continue;
      }

      /* A media block sends only the fields its chosen source needs, and
         clears the ones it does not, so switching source leaves no stale
         media behind. The legacy fields are left untouched — an existing
         record keeps them. */
      if (field.kind === 'mediaSource') {
        const source = String(draft[field.source] ?? '');
        payload[field.source] = source;
        payload[field.image] = source === 'image' ? String(draft[field.image] ?? '').trim() : '';
        payload[field.video] = source === 'video' ? String(draft[field.video] ?? '').trim() : '';
        payload[field.cover] = source === 'video' ? String(draft[field.cover] ?? '').trim() : '';
        payload[field.url] = source === 'instagram' ? String(draft[field.url] ?? '').trim() : String(draft[field.url] ?? '').trim();

        if (source === 'image' && !payload[field.image]) {
          errors[field.image] = 'Upload an image, or choose a different media source.';
        }
        if (source === 'video') {
          if (!payload[field.video]) errors[field.video] = 'Upload a video file.';
          if (!payload[field.cover]) {
            errors[field.cover] = 'A cover image is shown before the video plays — upload one.';
          }
        }
        if (source === 'instagram') {
          const link = String(payload[field.url] ?? '');
          if (!link) errors[field.url] = 'Paste the Instagram post or reel URL.';
          else if (!isInstagramUrl(link)) {
            errors[field.url] =
              'Paste a public Instagram post or reel link — for example https://www.instagram.com/reel/XXXXXXXX/';
          }
        }
        continue;
      }

      const text = String(value ?? '').trim();
      payload[field.key] = text;
      if (field.required && !text) errors[field.key] = `${field.label} is required.`;
    }

    setFieldErrors(errors);
    return { payload, valid: Object.keys(errors).length === 0 };
  };

  const openNew = () => {
    setEditing({ _id: '' });
    setDraft({ ...blank });
    setFieldErrors({});
  };

  const openEdit = (item: Item) => {
    setEditing(item);
    setDraft(toForm(item));
    setFieldErrors({});
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;

    const { payload, valid } = toPayload();
    if (!valid) return;

    setSaving(true);
    setNotice('');
    setError('');
    try {
      if (editing._id) {
        await crud.update(collection, editing._id, payload);
        setNotice('Changes saved. The public site picks them up immediately.');
      } else {
        await crud.create(collection, payload);
        setNotice('New entry created.');
      }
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

  const remove = async (item: Item) => {
    setNotice('');
    setError('');
    try {
      await crud.remove(collection, item._id);
      setNotice('Entry deleted.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The entry could not be deleted.');
    }
  };

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter(item =>
      fields.some(field => String(item[field.key] ?? '').toLowerCase().includes(term))
    );
  }, [items, search, fields]);

  const setValue = (key: string, value: unknown) => {
    setDraft(current => ({ ...current, [key]: value }));
    setFieldErrors(current => ({ ...current, [key]: '' }));
  };

  const renderField = (field: FieldDef) => {
    const id = `field-${field.key}`;
    const error = fieldErrors[field.key];

    if (field.kind === 'toggle') {
      return (
        <div className={`field-a${field.wide ? ' field-a--wide' : ''}`} key={field.key}>
          <Toggle
            id={id}
            label={field.toggleLabel || field.label}
            checked={asBool(draft[field.key])}
            onChange={value => setValue(field.key, value)}
          />
          {field.hint ? <p className="field-a__hint">{field.hint}</p> : null}
        </div>
      );
    }

    if (field.kind === 'select') {
      return (
        <Field key={field.key} label={field.label} htmlFor={id} hint={field.hint} error={error}>
          <Select
            id={id}
            value={String(draft[field.key] ?? '')}
            onChange={value => setValue(field.key, value)}
            options={field.options}
            invalid={Boolean(error)}
            describedBy={error ? `${id}-error` : undefined}
          />
        </Field>
      );
    }

    if (field.kind === 'textarea') {
      return (
        <Field key={field.key} label={field.label} htmlFor={id} hint={field.hint} error={error} wide={field.wide}>
          <TextArea
            id={id}
            rows={field.rows ?? 4}
            value={String(draft[field.key] ?? '')}
            placeholder={field.placeholder}
            onChange={value => setValue(field.key, value)}
            invalid={Boolean(error)}
            describedBy={error ? `${id}-error` : undefined}
          />
        </Field>
      );
    }

    if (field.kind === 'media') {
      return (
        <MediaField
          key={field.key}
          id={id}
          label={field.label}
          hint={field.hint}
          error={error}
          value={String(draft[field.key] ?? '')}
          onChange={value => setValue(field.key, value)}
        />
      );
    }

    if (field.kind === 'list') {
      return (
        <Field
          key={field.key}
          label={field.label}
          htmlFor={id}
          hint={field.hint || 'Separate each entry with a comma.'}
          error={error}
          wide={field.wide}
        >
          <TextInput
            id={id}
            value={String(draft[field.key] ?? '')}
            placeholder={field.placeholder}
            onChange={value => setValue(field.key, value)}
            invalid={Boolean(error)}
            describedBy={error ? `${id}-error` : undefined}
          />
        </Field>
      );
    }

    if (field.kind === 'pairs') {
      const rows = (Array.isArray(draft[field.key]) ? draft[field.key] : []) as { label: string; value: string }[];
      return (
        <div className={`field-a${field.wide ? ' field-a--wide' : ''}`} key={field.key}>
          <span className="field-a__label">{field.label}</span>
          <div className="pairs">
            {rows.map((row, index) => (
              <div className="pairs__row" key={`pair-${index}`}>
                <input
                  className="input-a"
                  type="text"
                  value={row.label ?? ''}
                  placeholder="Label — e.g. Certification"
                  aria-label={`${field.label} label ${index + 1}`}
                  onChange={event => {
                    const next = rows.map((entry, i) => (i === index ? { ...entry, label: event.target.value } : entry));
                    setValue(field.key, next);
                  }}
                />
                <input
                  className="input-a"
                  type="text"
                  value={row.value ?? ''}
                  placeholder="Value — e.g. To be added"
                  aria-label={`${field.label} value ${index + 1}`}
                  onChange={event => {
                    const next = rows.map((entry, i) => (i === index ? { ...entry, value: event.target.value } : entry));
                    setValue(field.key, next);
                  }}
                />
                <button
                  className="pairs__remove"
                  type="button"
                  aria-label={`Remove ${field.label} row ${index + 1}`}
                  onClick={() => setValue(field.key, rows.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            className="pairs__add"
            type="button"
            onClick={() => setValue(field.key, [...rows, { label: '', value: '' }])}
          >
            + Add a row
          </button>
          {error ? <p className="field-a__error">{error}</p> : null}
          {field.hint ? <p className="field-a__hint">{field.hint}</p> : null}
        </div>
      );
    }

    if (field.kind === 'mediaSource') {
      return (
        <MediaSourceField
          key={field.key}
          id={id}
          label={field.label}
          hint={field.hint}
          source={String(draft[field.source] ?? 'image')}
          image={String(draft[field.image] ?? '')}
          video={String(draft[field.video] ?? '')}
          cover={String(draft[field.cover] ?? '')}
          url={String(draft[field.url] ?? '')}
          errors={fieldErrors}
          onChange={(key, value) => setValue(key, value)}
          onSourceChange={value => {
            setValue(field.source, value);
          }}
        />
      );
    }

    return (
      <Field
        key={field.key}
        label={field.label}
        htmlFor={id}
        hint={field.hint}
        error={error}
        wide={field.wide}
      >
        <TextInput
          id={id}
          value={String(draft[field.key] ?? '')}
          placeholder={field.placeholder}
          onChange={value => setValue(field.key, value)}
          invalid={Boolean(error)}
          describedBy={error ? `${id}-error` : undefined}
        />
      </Field>
    );
  };

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">{eyebrow}</p>
        <h1 className="page-head__title">{title}</h1>
        <p className="page-head__lede">{lede}</p>
      </header>

      {notice ? <Notice kind="ok">{notice}</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <div className="filters">
          <div className="filters__search">
            <label className="visually-hidden" htmlFor="collection-search">
              Search entries
            </label>
            <input
              id="collection-search"
              className="input-a"
              type="search"
              value={search}
              placeholder="Search these entries"
              onChange={event => setSearch(event.target.value)}
            />
          </div>
          <div className="filters__actions">
            {extraActions}
            <Button onClick={openNew}>Add new</Button>
          </div>
        </div>

        <p className="panel__meta">
          Showing {visible.length} of {items.length} entries
        </p>

        {state === 'loading' ? <Spinner label={`Loading ${collection}…`} /> : null}

        {state === 'ready' && !visible.length ? (
          <EmptyState
            title="Nothing here yet"
            body={emptyBody || 'Use “Add new” to create the first entry.'}
          />
        ) : null}

        {state === 'ready' && visible.length ? (
          <div className="table-a">
            <table>
              <thead>
                <tr>
                  {columns.map(column => (
                    <th key={column.key} style={column.width ? { width: column.width } : undefined}>
                      {column.label}
                    </th>
                  ))}
                  <th className="table-a__actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(item => (
                  <tr key={item._id}>
                    {columns.map(column => (
                      <td key={column.key}>
                        {column.render ? column.render(item) : <span>{String(item[column.key] ?? '—')}</span>}
                      </td>
                    ))}
                    <td>
                      <div className="table-a__row-actions">
                        <Button variant="quiet" size="sm" onClick={() => openEdit(item)}>
                          Edit
                        </Button>
                        <ConfirmButton
                          onConfirm={() => remove(item)}
                          message={`Permanently delete “${itemName(item)}”? This cannot be undone.`}
                        >
                          Delete
                        </ConfirmButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>

      {/* ------------------------------------------------------------- form */}
      <Modal
        open={Boolean(editing)}
        title={editing?._id ? `Edit ${itemName(editing)}` : 'Add new entry'}
        onClose={() => setEditing(null)}
        wide
      >
        {editing ? (
          <form className="form-a" onSubmit={save} noValidate>
            <div className="form-a__grid">
              {fields.map(field => renderField(field))}
            </div>

            <div className="modal-a__foot">
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Instagram URL check — mirrors the server-side rule                        */
/* -------------------------------------------------------------------------- */

const INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'instagr.am',
  'www.instagr.am'
]);

/** True when the value is a public Instagram post, reel or IGTV link. */
function isInstagramUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const raw = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (!INSTAGRAM_HOSTS.has(parsed.hostname.toLowerCase())) return false;
  return /\/(reel|p|tv|reels)\/[\w-]+/.test(parsed.pathname);
}

/* -------------------------------------------------------------------------- */
/*  Media source — the dynamic block used by the social manager               */
/* -------------------------------------------------------------------------- */

const MEDIA_SOURCES = [
  {
    value: 'image',
    label: 'Image',
    hint: 'One photograph. It is the card — there is no separate cover to upload.'
  },
  {
    value: 'video',
    label: 'Video',
    hint: 'A video file plus a cover photograph shown before it plays.'
  },
  {
    value: 'instagram',
    label: 'Instagram Reel',
    hint: 'Paste a public Reel or post link and Instagram renders it on the site.'
  }
] as const;

function MediaSourceField({
  id,
  label,
  hint,
  source,
  image,
  video,
  cover,
  url,
  errors,
  onChange,
  onSourceChange
}: {
  id: string;
  label: string;
  hint?: string;
  source: string;
  image: string;
  video: string;
  cover: string;
  url: string;
  errors: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onSourceChange: (value: string) => void;
}) {
  /* Accepted types for each input, matching what the API will really accept. */
  const IMAGE_ACCEPT =
    'image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.avif,.gif,.heic,.heif';
  const VIDEO_ACCEPT =
    'video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm';

  return (
    <div className="field-a field-a--wide" id={id}>
      <span className="field-a__label">{label}</span>
      {hint ? <p className="field-a__hint">{hint}</p> : null}

      <div className="media-source" role="radiogroup" aria-labelledby={`${id}-label`}>
        {MEDIA_SOURCES.map(option => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={source === option.value}
            className={`media-source__opt${source === option.value ? ' is-active' : ''}`}
            onClick={() => onSourceChange(option.value)}
          >
            <strong>{option.label}</strong>
            <span>{option.hint}</span>
          </button>
        ))}
      </div>

      {/* ------------------------------------------------------------ image */}
      {source === 'image' ? (
        <UploadField
          id={`${id}-image`}
          label="Image"
          accept={IMAGE_ACCEPT}
          value={image}
          onChange={value => onChange('image', value)}
          error={errors.image}
          hint="JPG, PNG, WebP, AVIF, GIF, or an iPhone HEIC/HEIF photo — the HEIC is converted to JPEG automatically."
        />
      ) : null}

      {/* ------------------------------------------------------------ video */}
      {source === 'video' ? (
        <>
          <UploadField
            id={`${id}-video`}
            label="Video file"
            accept={VIDEO_ACCEPT}
            value={video}
            onChange={value => onChange('video', value)}
            error={errors.video}
            hint="MP4, MOV, M4V or WebM. iPhone MOV files are transcoded to browser-compatible MP4 (H.264/AAC) — the original is kept."
          />
          <UploadField
            id={`${id}-cover`}
            label="Cover image"
            accept={IMAGE_ACCEPT}
            value={cover}
            onChange={value => onChange('cover', value)}
            error={errors.cover}
            required
            hint="Shown before the video plays. JPG, PNG, WebP, AVIF or an iPhone HEIC photo."
          />
        </>
      ) : null}

      {/* -------------------------------------------------------- instagram */}
      {source === 'instagram' ? (
        <Field
          label="Instagram Reel URL"
          htmlFor={`${id}-url`}
          error={errors.url}
          wide
          hint="A public post, reel or IGTV link. The reel is embedded on the site — nothing else is used from it."
        >
          <TextInput
            id={`${id}-url`}
            value={url}
            onChange={value => onChange('url', value)}
            placeholder="https://www.instagram.com/reel/XXXXXXXX/"
            invalid={Boolean(errors.url)}
            describedBy={errors.url ? `${id}-url-error` : undefined}
          />
        </Field>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  A single upload box with a real preview and progress                      */
/* -------------------------------------------------------------------------- */

function UploadField({
  id,
  label,
  accept,
  value,
  onChange,
  error,
  hint,
  required
}: {
  id: string;
  label: string;
  accept: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const [warning, setWarning] = useState('');

  const isVideo = /\/video$/.test(id) || /video/i.test(label);
  const busyLabel = busy
    ? percent !== null && percent < 100
      ? `Uploading ${percent}%`
      : isVideo
        ? 'Uploading and converting…'
        : 'Uploading…'
    : `Choose ${isVideo ? 'a video' : 'an image'}`;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setProblem('');
    setWarning('');
    setBusy(true);
    setPercent(0);

    try {
      const result = await uploadFile(file, progress => setPercent(progress.percent));

      /* The API reports whether a browser can actually play or show what it
         stored. Surface that instead of pretending it is fine. */
      if (!result.playable) setWarning(result.warning || 'This file may not display in every browser.');
      else if (result.converted) {
        setWarning(
          result.kind === 'video'
            ? `Converted to MP4 (H.264/AAC) so it plays in the browser. Original kept at ${result.original}.`
            : 'iPhone photo converted to JPEG so it displays in the browser. Original kept.'
        );
      }
      onChange(result.path);
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : 'The upload failed.');
    } finally {
      setBusy(false);
      setPercent(null);
    }
  };

  return (
    <div className={`field-a media-a${error ? ' field-a--error' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required ? ' *' : ''}
      </label>

      <div className="media-a__row">
        <MediaPreview value={value} label={label} />
        <div className="media-a__body">
          <TextInput
            id={id}
            value={value}
            onChange={onChange}
            placeholder="/uploads/…"
            invalid={Boolean(error)}
            describedBy={error ? `${id}-error` : undefined}
          />
          <label className="media-a__upload">
            <input
              type="file"
              accept={accept}
              onChange={event => onFile(event.target.files?.[0])}
              disabled={busy}
            />
            <span>{busyLabel}</span>
          </label>
          {busy && percent !== null ? (
            <span className="media-a__progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
              <span className="media-a__progress-bar" style={{ width: `${percent}%` }} />
            </span>
          ) : null}
        </div>
      </div>

      {error ? <p className="field-a__error">{error}</p> : null}
      {problem ? <p className="field-a__error">{problem}</p> : null}
      {warning ? <p className="field-a__hint field-a__hint--warn">{warning}</p> : null}
      {hint && !warning ? <p className="field-a__hint">{hint}</p> : null}
    </div>
  );
}

/** A small preview that shows an image, or the cover/poster of a video. */
function MediaPreview({ value, label }: { value: string; label: string }) {
  const isVideo = /\.(mp4|mov|m4v|webm)$/i.test(value);
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [value]);

  if (!value || failed) {
    return (
      <span className="media-a__thumb media-a__thumb--empty" role="img" aria-label={`${label}: nothing selected yet`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 5h16v14H4zM4 15l4-4 3 3 3-4 6 6" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </span>
    );
  }

  if (isVideo) {
    return (
      <span className="media-a__thumb media-a__thumb--video" role="img" aria-label={`${label}: ${value}`}>
        <span className="media-a__thumb-badge">VIDEO</span>
      </span>
    );
  }

  return (
    <img
      className="media-a__thumb"
      src={value}
      alt={`${label} preview`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Media field — a URL box plus a real upload to the API.                    */
/* -------------------------------------------------------------------------- */

function MediaField({
  id,
  label,
  hint,
  error,
  value,
  onChange
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const result = await uploadImage(file);
      onChange(result.path);
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'The image could not be uploaded.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={`field-a${error ? ' field-a--error' : ''}`} key={id}>
      <label htmlFor={id}>{label}</label>
      <div className="media-a">
        <Thumb src={value} alt={`${label} preview`} />
        <div className="media-a__body">
          <TextInput
            id={id}
            value={value}
            onChange={onChange}
            placeholder="/assets/img/… or /uploads/…"
            invalid={Boolean(error)}
            describedBy={error ? `${id}-error` : undefined}
          />
          <label className="media-a__upload">
            <input
              type="file"
              accept="image/*"
              onChange={event => onFile(event.target.files?.[0])}
            />
            <span>{uploading ? 'Uploading…' : 'Upload an image'}</span>
          </label>
        </div>
      </div>
      {error ? <p className="field-a__error">{error}</p> : null}
      {uploadError ? <p className="field-a__error">{uploadError}</p> : null}
      {hint ? <p className="field-a__hint">{hint}</p> : null}
    </div>
  );
}