'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, session } from '@/lib/adminApi';
import { Field, Notice, TextInput } from '@/components/admin/kit';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reveal, setReveal] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const validate = () => {
    const next: typeof errors = {};
    if (!email.trim()) next.email = 'Enter your email address.';
    else if (!EMAIL_RE.test(email.trim())) next.email = 'That email address does not look right.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (busy) return;
    if (!validate()) return;

    setBusy(true);
    try {
      await session.login(email.trim(), password);
      // A hard navigation re-reads the session cookie server-side, so the
      // panel can never render stale "signed out" state.
      router.replace('/admin');
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fields.email) setErrors(current => ({ ...current, email: error.fields.email }));
        if (error.fields.password) {
          setErrors(current => ({ ...current, password: error.fields.password }));
        }
        setFormError(error.message);
      } else {
        setFormError('The sign-in could not be completed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="login__card">
        <p className="login__brand">
          GYMBO<span>XX</span>
        </p>
        <p className="login__eyebrow">Admin panel</p>
        <h1 className="login__title">Sign in</h1>
        <p className="login__lede">
          This area manages the live site: reviews, enquiries, trainers, gallery, social content and
          every line of website copy.
        </p>

        <form className="login__form" onSubmit={onSubmit} noValidate>
          <Field label="Email address" htmlFor="login-email" error={errors.email}>
            <TextInput
              id="login-email"
              type="email"
              value={email}
              onChange={value => {
                setEmail(value);
                setErrors(current => ({ ...current, email: undefined }));
                setFormError('');
              }}
              placeholder="you@gymboxx.example"
              autoComplete="username"
              invalid={Boolean(errors.email)}
              describedBy={errors.email ? 'login-email-error' : undefined}
            />
          </Field>

          <Field label="Password" htmlFor="login-password" error={errors.password}>
            <div className="login__password">
              <TextInput
                id="login-password"
                type={reveal ? 'text' : 'password'}
                value={password}
                onChange={value => {
                  setPassword(value);
                  setErrors(current => ({ ...current, password: undefined }));
                  setFormError('');
                }}
                placeholder="Your password"
                autoComplete="current-password"
                invalid={Boolean(errors.password)}
                describedBy={errors.password ? 'login-password-error' : undefined}
              />
              <button
                className="login__reveal"
                type="button"
                onClick={() => setReveal(value => !value)}
                aria-pressed={reveal}
              >
                {reveal ? 'Hide' : 'Show'}
              </button>
            </div>
          </Field>

          {formError ? <Notice kind="error">{formError}</Notice> : null}

          <button className="btn-a btn-a--primary login__submit" type="submit" disabled={busy}>
            {busy ? <span className="btn-a__spinner" aria-hidden="true" /> : null}
            <span>{busy ? 'Signing in…' : 'Sign in'}</span>
          </button>
        </form>

        <p className="login__foot">
          <Link href="/">← Back to the site</Link>
        </p>
        <noscript>
          <p className="notice notice--error">
            The admin panel needs JavaScript enabled to run.
          </p>
        </noscript>
      </div>
    </main>
  );
}