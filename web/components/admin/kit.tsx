'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/* ==========================================================================
   Small form + layout primitives for the admin panel.
   Everything is keyboard reachable and labelled; nothing here tries to be a
   design system of its own beyond what the panel needs.
   ========================================================================== */

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  variant?: 'primary' | 'ghost' | 'danger' | 'quiet';
  size?: 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;
  title?: string;
};

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  title
}: ButtonProps) {
  return (
    <button
      className={`btn-a btn-a--${variant}${size === 'sm' ? ' btn-a--sm' : ''}`}
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
    >
      {loading ? <span className="btn-a__spinner" aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}

export function Card({
  children,
  className = '',
  as: Tag = 'section'
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}) {
  return <Tag className={`panel ${className}`.trim()}>{children}</Tag>;
}

export function Badge({
  children,
  tone = 'neutral'
}: {
  children: ReactNode;
  tone?: 'neutral' | 'ok' | 'warn' | 'bad' | 'info';
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function Notice({
  kind = 'info',
  children
}: {
  kind?: 'info' | 'ok' | 'error';
  children: ReactNode;
}) {
  return (
    <p className={`notice notice--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className="loading" role="status">
      <span className="loading__dot" aria-hidden="true" />
      <span className="loading__dot" aria-hidden="true" />
      <span className="loading__dot" aria-hidden="true" />
      <span className="loading__label">{label}</span>
    </p>
  );
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="empty-a">
      <p className="empty-a__title">{title}</p>
      {body ? <p className="empty-a__body">{body}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------- fields */

export function Field({
  label,
  htmlFor,
  hint,
  error,
  wide,
  children
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`field-a${wide ? ' field-a--wide' : ''}${error ? ' field-a--error' : ''}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? (
        <p className="field-a__error" id={htmlFor ? `${htmlFor}-error` : undefined}>
          {error}
        </p>
      ) : hint ? (
        <p className="field-a__hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextInput({
  id,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
  autoComplete,
  invalid,
  describedBy
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <input
      id={id}
      className="input-a"
      type={type}
      value={value}
      placeholder={placeholder}
      required={required}
      autoComplete={autoComplete}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={event => onChange(event.target.value)}
    />
  );
}

export function TextArea({
  id,
  value,
  onChange,
  rows = 4,
  placeholder,
  invalid,
  describedBy
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <textarea
      id={id}
      className="input-a input-a--area"
      rows={rows}
      value={value}
      placeholder={placeholder}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={event => onChange(event.target.value)}
    />
  );
}

export function Select({
  id,
  value,
  onChange,
  options,
  invalid,
  describedBy
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <select
      id={id}
      className="input-a input-a--select"
      value={value}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={event => onChange(event.target.value)}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function Toggle({
  id,
  label,
  checked,
  onChange
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="toggle-a">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
      />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

/* -------------------------------------------------------------------- modal */

export function Modal({
  open,
  title,
  onClose,
  children,
  wide
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <dialog
      className={`modal-a${wide ? ' modal-a--wide' : ''}`}
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={event => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="modal-a__bar">
        <h2>{title}</h2>
        <button className="modal-a__close" type="button" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="modal-a__body">{children}</div>
    </dialog>
  );
}

export function ConfirmButton({
  children,
  onConfirm,
  message,
  tone = 'danger'
}: {
  children: ReactNode;
  onConfirm: () => void | Promise<void>;
  message: string;
  tone?: 'danger' | 'primary';
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant={tone === 'danger' ? 'danger' : 'primary'} size="sm" onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Modal open={open} title="Please confirm" onClose={() => setOpen(false)}>
        <p className="modal-a__text">{message}</p>
        <div className="modal-a__foot">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={run} loading={busy}>
            Yes, continue
          </Button>
        </div>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ thumbs */

export function Thumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <span className="thumb thumb--empty" role="img" aria-label={alt || 'No image'}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 5h16v14H4zM4 15l4-4 3 3 3-4 6 6" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </span>
    );
  }

  return (
    <img
      className="thumb"
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}