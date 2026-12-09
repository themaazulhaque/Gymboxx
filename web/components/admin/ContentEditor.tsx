'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, content as contentApi } from '@/lib/adminApi';
import type { SiteCopy } from '@/lib/types';
import {
  Button,
  Card,
  Field,
  Notice,
  Spinner,
  TextArea,
  TextInput,
  Thumb
} from './kit';

/* -------------------------------------------------------------------------- */
/*  Section definitions — one entry per editable block of the public pages.   */
/* -------------------------------------------------------------------------- */

type FieldDef =
  | { kind: 'text'; path: string; label: string; hint?: string; placeholder?: string }
  | { kind: 'area'; path: string; label: string; hint?: string; rows?: number }
  | { kind: 'media'; path: string; label: string; hint?: string }
  | { kind: 'html'; path: string; label: string; hint?: string; rows?: number }
  | { kind: 'lines'; path: string; label: string; hint?: string; italicPath?: string };

type SectionDef = { id: string; label: string; note: string; fields: FieldDef[] };

const SECTIONS: SectionDef[] = [
  {
    id: 'site',
    label: 'Contact & location',
    note: 'The details that appear in the footer, the join card and the membership buttons.',
    fields: [
      { kind: 'text', path: 'site.name', label: 'Gym name' },
      { kind: 'text', path: 'site.tagline', label: 'Tagline' },
      { kind: 'text', path: 'site.location', label: 'Location' },
      { kind: 'text', path: 'site.email', label: 'Email address', hint: 'Used by every “Email the gym” button.' },
      { kind: 'text', path: 'site.instagram', label: 'Instagram URL', hint: 'Left empty, the footer says the link is still to be added — nothing is faked.' },
      { kind: 'text', path: 'site.instagramHandle', label: 'Instagram handle' },
      { kind: 'text', path: 'site.youtube', label: 'YouTube URL', hint: 'Empty by default on purpose: no channel link is invented.' },
      { kind: 'text', path: 'site.address', label: 'Street address', hint: 'Currently a placeholder — replace with the real address before launch.' },
      { kind: 'text', path: 'site.hours', label: 'Opening hours' },
      { kind: 'text', path: 'site.hoursNote', label: 'Hours note' },
      { kind: 'text', path: 'site.mapUrl', label: 'Map link' },
      { kind: 'text', path: 'site.footerNote', label: 'Footer note' }
    ]
  },
  {
    id: 'hero',
    label: 'Hero',
    note: 'The opening screen: headline, film and the two calls to action.',
    fields: [
      { kind: 'text', path: 'hero.eyebrow', label: 'Eyebrow' },
      { kind: 'lines', path: 'hero.titleLines', label: 'Headline lines', italicPath: 'hero.italicLine' },
      { kind: 'area', path: 'hero.sub', label: 'Standfirst', rows: 3 },
      { kind: 'text', path: 'hero.ctaPrimary', label: 'Primary button' },
      { kind: 'text', path: 'hero.ctaSecondary', label: 'Secondary button' },
      { kind: 'media', path: 'hero.poster', label: 'Poster image' },
      { kind: 'text', path: 'hero.video', label: 'Video file path', hint: 'Relative path inside web/public, e.g. /hero-video.mp4' },
      { kind: 'text', path: 'hero.filmTag', label: 'Film tag' }
    ]
  },
  {
    id: 'premise',
    label: '01 Premise',
    note: 'The first section below the hero.',
    fields: [
      { kind: 'text', path: 'premise.label', label: 'Section label' },
      { kind: 'text', path: 'premise.note', label: 'Section note' },
      { kind: 'lines', path: 'premise.heading', label: 'Heading lines', italicPath: 'premise.italicLine' },
      { kind: 'area', path: 'premise.lead', label: 'Lead paragraph', rows: 3 },
      { kind: 'area', path: 'premise.body', label: 'Body paragraph', rows: 3 }
    ]
  },
  {
    id: 'training',
    label: '02 Training',
    note: 'The five disciplines, managed in the same order they appear.',
    fields: [
      { kind: 'text', path: 'training.label', label: 'Section label' },
      { kind: 'text', path: 'training.note', label: 'Section note' },
      { kind: 'lines', path: 'training.heading', label: 'Heading lines', italicPath: 'training.italicLine' },
      { kind: 'area', path: 'training.intro', label: 'Introduction', rows: 3 },
      { kind: 'text', path: 'training.foot', label: 'Footer line' },
      { kind: 'text', path: 'training.footLink', label: 'Footer link label' }
    ]
  },
  {
    id: 'equipment',
    label: '03 Equipment',
    note: 'Copy only — the equipment items themselves are managed under Equipment.',
    fields: [
      { kind: 'text', path: 'equipment.label', label: 'Section label' },
      { kind: 'text', path: 'equipment.note', label: 'Section note' },
      { kind: 'lines', path: 'equipment.heading', label: 'Heading lines', italicPath: 'equipment.italicLine' },
      { kind: 'area', path: 'equipment.noteBody', label: 'Note', rows: 4 },
      { kind: 'area', path: 'equipment.fine', label: 'Fine print', rows: 3 }
    ]
  },
  {
    id: 'trainers',
    label: '04 Trainers',
    note: 'Copy only — profiles are managed under Trainers.',
    fields: [
      { kind: 'text', path: 'trainers.label', label: 'Section label' },
      { kind: 'text', path: 'trainers.note', label: 'Section note' },
      { kind: 'lines', path: 'trainers.heading', label: 'Heading lines', italicPath: 'trainers.italicLine' },
      { kind: 'area', path: 'trainers.intro', label: 'Introduction', rows: 3 },
      { kind: 'area', path: 'trainers.hint', label: 'Carousel hint', rows: 2 }
    ]
  },
  {
    id: 'gallery',
    label: '05 Gallery',
    note: 'Copy only — frames are managed under Gallery.',
    fields: [
      { kind: 'text', path: 'gallery.label', label: 'Section label' },
      { kind: 'text', path: 'gallery.note', label: 'Section note' },
      { kind: 'lines', path: 'gallery.heading', label: 'Heading lines', italicPath: 'gallery.italicLine' },
      { kind: 'area', path: 'gallery.noteBody', label: 'Note', rows: 3 },
      { kind: 'text', path: 'gallery.tileNumber', label: 'Feature tile number' },
      { kind: 'lines', path: 'gallery.tileLines', label: 'Feature tile lines' },
      { kind: 'text', path: 'gallery.tileFoot', label: 'Feature tile footer' },
      { kind: 'area', path: 'gallery.fine', label: 'Fine print', rows: 3 }
    ]
  },
  {
    id: 'reviews',
    label: '06 Reviews',
    note: 'The honesty note alongside the review cards. Only inline <strong>, <em> and links are kept.',
    fields: [
      { kind: 'text', path: 'reviews.label', label: 'Section label' },
      { kind: 'text', path: 'reviews.note', label: 'Section note' },
      { kind: 'lines', path: 'reviews.heading', label: 'Heading lines', italicPath: 'reviews.italicLine' },
      { kind: 'html', path: 'reviews.noteBody', label: 'First note', rows: 4, hint: 'Inline tags only: <strong>, <em>, <a href>.' },
      { kind: 'html', path: 'reviews.noteBody2', label: 'Second note', rows: 4, hint: 'Inline tags only: <strong>, <em>, <a href>.' }
    ]
  },
  {
    id: 'social',
    label: '07 Social',
    note: 'Copy only — posts and testimonial slots are managed under Social & testimonials.',
    fields: [
      { kind: 'text', path: 'social.label', label: 'Section label' },
      { kind: 'text', path: 'social.note', label: 'Section note' },
      { kind: 'lines', path: 'social.heading', label: 'Heading lines', italicPath: 'social.italicLine' },
      { kind: 'area', path: 'social.noteBody', label: 'Note', rows: 3 },
      { kind: 'area', path: 'social.foot', label: 'Fine print', rows: 3 }
    ]
  },
  {
    id: 'membership',
    label: '08 Membership',
    note: 'The membership section. Prices stay out of this build until the gym supplies them.',
    fields: [
      { kind: 'text', path: 'membership.label', label: 'Section label' },
      { kind: 'text', path: 'membership.note', label: 'Section note' },
      { kind: 'lines', path: 'membership.heading', label: 'Heading lines', italicPath: 'membership.italicLine' },
      { kind: 'area', path: 'membership.copy', label: 'Copy', rows: 3 },
      { kind: 'text', path: 'membership.ctaPrimary', label: 'Primary button' },
      { kind: 'text', path: 'membership.ctaSecondary', label: 'Secondary button' },
      { kind: 'area', path: 'membership.fine', label: 'Fine print', rows: 3 }
    ]
  },
  {
    id: 'join',
    label: '09 Join',
    note: 'The closing section with the contact card.',
    fields: [
      { kind: 'text', path: 'join.label', label: 'Section label' },
      { kind: 'text', path: 'join.note', label: 'Section note' },
      { kind: 'lines', path: 'join.heading', label: 'Heading lines', italicPath: 'join.italicLine' },
      { kind: 'area', path: 'join.copy', label: 'Copy', rows: 3 },
      { kind: 'text', path: 'join.ctaPrimary', label: 'Primary button' },
      { kind: 'text', path: 'join.ctaSecondary', label: 'Secondary button' },
      { kind: 'area', path: 'join.fineprint', label: 'Fine print', rows: 3 }
    ]
  },
  {
    id: 'about',
    label: 'About page',
    note: 'Every block of the About page, including the founder placeholders.',
    fields: [
      { kind: 'media', path: 'about.heroImage', label: 'Hero image' },
      { kind: 'lines', path: 'about.heroTitle', label: 'Hero heading', italicPath: 'about.heroItalicLine' },
      { kind: 'area', path: 'about.heroSub', label: 'Hero standfirst', rows: 3 },
      { kind: 'media', path: 'about.storyImage', label: 'Story image' },
      { kind: 'text', path: 'about.storyLabel', label: 'Story label' },
      { kind: 'lines', path: 'about.storyHeading', label: 'Story heading', italicPath: 'about.storyItalicLine' },
      { kind: 'area', path: 'about.storyLead', label: 'Story lead', rows: 3 },
      { kind: 'area', path: 'about.storyBody1', label: 'Story body 1', rows: 3 },
      { kind: 'area', path: 'about.storyBody2', label: 'Story body 2', rows: 3 },
      { kind: 'lines', path: 'about.philosophyHeading', label: 'Philosophy heading', italicPath: 'about.philosophyItalicLine' },
      { kind: 'area', path: 'about.philosophyBody', label: 'Philosophy body', rows: 3 },
      { kind: 'media', path: 'about.founderImage', label: 'Founder portrait' },
      { kind: 'text', path: 'about.founderCaption', label: 'Founder caption' },
      { kind: 'lines', path: 'about.founderQuote', label: 'Founder quote' },
      { kind: 'text', path: 'about.founderRole', label: 'Founder role' },
      { kind: 'area', path: 'about.founderMessage1', label: 'Founder message 1', rows: 3 },
      { kind: 'area', path: 'about.founderMessage2', label: 'Founder message 2', rows: 3 },
      { kind: 'area', path: 'about.founderStory', label: 'Founder story', rows: 3 },
      { kind: 'area', path: 'about.founderVision', label: 'Founder vision', rows: 3 },
      { kind: 'lines', path: 'about.voicesHeading', label: 'Testimonials heading', italicPath: 'about.voicesItalicLine' },
      { kind: 'area', path: 'about.voicesNoteBody', label: 'Testimonials note', rows: 3 },
      { kind: 'lines', path: 'about.visitHeading', label: 'Visit heading', italicPath: 'about.visitItalicLine' },
      { kind: 'area', path: 'about.visitBody', label: 'Visit body', rows: 3 },
      { kind: 'area', path: 'about.visitFine', label: 'Visit fine print', rows: 3 }
    ]
  }
];

/* -------------------------------------------------------------------------- */
/*  Editor                                                                    */
/* -------------------------------------------------------------------------- */

const get = (source: Record<string, unknown>, path: string): unknown =>
  path.split('.').reduce<unknown>((node, key) => {
    if (node && typeof node === 'object') return (node as Record<string, unknown>)[key];
    return undefined;
  }, source);

const set = (source: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> => {
  const clone = { ...source };
  const keys = path.split('.');
  let node: Record<string, unknown> = clone;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    node[key] = { ...((node[key] as Record<string, unknown>) || {}) };
    node = node[key] as Record<string, unknown>;
  }
  node[keys[keys.length - 1]] = value;
  return clone;
};

export default function ContentEditor() {
  const [form, setForm] = useState<Record<string, unknown> | null>(null);
  const [initial, setInitial] = useState('');
  const [active, setActive] = useState(SECTIONS[0].id);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    contentApi
      .get()
      .then(res => {
        if (!alive) return;
        setForm(res.content as unknown as Record<string, unknown>);
        setInitial(JSON.stringify(res.content));
        setState('ready');
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof ApiError ? err.message : 'The website copy could not be loaded.');
        setState('error');
      });
    return () => {
      alive = false;
    };
  }, []);

  const dirty = useMemo(() => {
    if (!form) return false;
    return JSON.stringify(form) !== initial;
  }, [form, initial]);

  const section = SECTIONS.find(entry => entry.id === active) || SECTIONS[0];

  const update = useCallback((path: string, value: unknown) => {
    setForm(current => (current ? set(current, path, value) : current));
  }, []);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      await contentApi.save(form as unknown as Record<string, unknown>);
      setInitial(JSON.stringify(form));
      setNotice('Website copy saved. The public pages pick it up on the next request.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The copy could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (state === 'loading') return <Spinner label="Loading the website copy…" />;

  if (state === 'error' || !form) {
    return <Notice kind="error">{error}</Notice>;
  }

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Website copy</p>
        <h1 className="page-head__title">Every heading and paragraph</h1>
        <p className="page-head__lede">
          Edits save straight into the live site. Headline lines break where the design breaks — keep
          each line short, and mark one line as italic.
        </p>
      </header>

      {notice ? <Notice kind="ok">{notice}</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}

      <div className="content-editor">
        <nav className="content-editor__nav" aria-label="Content sections">
          <ul>
            {SECTIONS.map(entry => (
              <li key={entry.id}>
                <button
                  type="button"
                  className={entry.id === active ? 'is-active' : undefined}
                  aria-current={entry.id === active ? 'true' : undefined}
                  onClick={() => setActive(entry.id)}
                >
                  {entry.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <Card className="panel--editor">
          <header className="panel__head">
            <h2>{section.label}</h2>
            <p>{section.note}</p>
          </header>

          <div className="form-a__grid form-a__grid--single">
            {section.fields.map(field => (
              <ContentFieldRow
                key={field.path}
                field={field}
                form={form}
                onChange={update}
              />
            ))}
          </div>

          <div className="modal-a__foot">
            <span className="form-a__dirty" aria-live="polite">
              {dirty ? 'Unsaved changes' : 'All changes saved'}
            </span>
            <Button onClick={save} loading={saving} disabled={!dirty}>
              Save copy
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  One content field                                                         */
/* -------------------------------------------------------------------------- */

/* Field ids double as CSS selectors in tests and in `label htmlFor`, so the
   dotted path (`hero.eyebrow`) becomes a dashed id (`hero--eyebrow`). */
const fieldId = (path: string) => path.replace(/\./g, '--');

function ContentFieldRow({
  field,
  form,
  onChange
}: {
  field: FieldDef;
  form: Record<string, unknown>;
  onChange: (path: string, value: unknown) => void;
}) {
  const value = get(form, field.path);

  if (field.kind === 'lines') {
    const lines = Array.isArray(value) ? (value as string[]) : [];
    const italicValue = field.italicPath ? Number(get(form, field.italicPath) ?? 0) : -1;

    return (
      <div className="field-a field-a--wide" key={field.path}>
        <span className="field-a__label">{field.label}</span>
        <div className="lines-a">
          {lines.map((line, index) => (
            <div className="lines-a__row" key={`${field.path}-${index}`}>
              <TextInput
                id={`${field.path}-${index}`}
                value={line}
                placeholder={`Line ${index + 1}`}
                onChange={next => {
                  const updated = lines.map((entry, i) => (i === index ? next : entry));
                  onChange(field.path, updated);
                }}
              />
              {field.italicPath ? (
                <button
                  type="button"
                  className={`lines-a__italic${italicValue === index ? ' is-on' : ''}`}
                  aria-pressed={italicValue === index}
                  onClick={() => onChange(field.italicPath!, index)}
                >
                  Italic
                </button>
              ) : null}
              <button
                type="button"
                className="lines-a__remove"
                aria-label={`Remove line ${index + 1}`}
                onClick={() => onChange(field.path, lines.filter((_, i) => i !== index))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="pairs__add"
          onClick={() => onChange(field.path, [...lines, ''])}
        >
          + Add a line
        </button>
        {field.hint ? <p className="field-a__hint">{field.hint}</p> : null}
      </div>
    );
  }

  if (field.kind === 'media') {
    return (
      <MediaRow
        key={field.path}
        id={fieldId(field.path)}
        label={field.label}
        hint={field.hint}
        value={typeof value === 'string' ? value : ''}
        onChange={next => onChange(field.path, next)}
      />
    );
  }

  if (field.kind === 'area' || field.kind === 'html') {
    return (
      <Field key={field.path} label={field.label} htmlFor={fieldId(field.path)} hint={field.hint} wide>
        <TextArea
          id={fieldId(field.path)}
          rows={field.rows ?? 4}
          value={typeof value === 'string' ? value : ''}
          onChange={next => onChange(field.path, next)}
        />
      </Field>
    );
  }

  return (
    <Field key={field.path} label={field.label} htmlFor={fieldId(field.path)} hint={field.hint}>
      <TextInput
        id={fieldId(field.path)}
        value={typeof value === 'string' ? value : ''}
        placeholder={field.placeholder}
        onChange={next => onChange(field.path, next)}
      />
    </Field>
  );
}

/* -------------------------------------------------------------------------- */
/*  Image path field with a real upload                                       */
/* -------------------------------------------------------------------------- */

function MediaRow({
  id,
  label,
  hint,
  value,
  onChange
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="field-a field-a--wide" key={id}>
      <label htmlFor={id}>{label}</label>
      <div className="media-a">
        <Thumb src={value} alt={`${label} preview`} />
        <div className="media-a__body">
          <TextInput id={id} value={value} onChange={onChange} placeholder="/assets/img/…" />
          <UploadButton onDone={onChange} label={label} />
        </div>
      </div>
      {hint ? <p className="field-a__hint">{hint}</p> : null}
    </div>
  );
}

function UploadButton({ onDone, label }: { onDone: (path: string) => void; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const { uploadImage } = await import('@/lib/adminApi');
      const result = await uploadImage(file);
      onDone(result.path);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The image could not be uploaded.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <label className="media-a__upload">
        <input
          type="file"
          accept="image/*"
          onChange={event => onFile(event.target.files?.[0])}
          aria-label={`Upload an image for ${label}`}
        />
        <span>{busy ? 'Uploading…' : 'Upload an image'}</span>
      </label>
      {error ? <p className="field-a__error">{error}</p> : null}
    </>
  );
}