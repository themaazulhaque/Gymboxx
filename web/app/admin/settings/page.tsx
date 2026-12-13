'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, collections, session } from '@/lib/adminApi';
import type { AdminUser } from '@/lib/types';
import { Button, Card, Field, Notice, TextInput } from '@/components/admin/kit';
import NotificationsPanel from '@/components/admin/NotificationsPanel';

export default function AdminSettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [users, setUsers] = useState<(AdminUser & { _id?: string })[]>([]);
  const [canSeeUsers, setCanSeeUsers] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    session
      .me()
      .then(async res => {
        if (!alive) return;
        setUser(res.user);
        if (res.user?.role === 'owner' || res.user?.role === 'admin') {
          setCanSeeUsers(true);
          try {
            const res2 = await collections.users();
            if (alive) setUsers(res2.items);
          } catch {
            /* editors cannot list accounts — that is expected */
          }
        }
      })
      .catch(() => {
        /* the shell already guards the route */
      });
    return () => {
      alive = false;
    };
  }, []);

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice('');
    setError('');

    const next: Record<string, string> = {};
    if (!currentPassword) next.currentPassword = 'Enter your current password.';
    if (newPassword.length < 10) next.newPassword = 'Use at least 10 characters.';
    else if (!/[a-z]/.test(newPassword)) next.newPassword = 'Include a lowercase letter.';
    else if (!/[A-Z]/.test(newPassword)) next.newPassword = 'Include an uppercase letter.';
    else if (!/\d/.test(newPassword)) next.newPassword = 'Include a number.';
    if (newPassword !== confirm) next.confirm = 'Both passwords must match.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await session.changePassword(currentPassword, newPassword);
      setNotice('Your password has been changed. Use it next time you sign in.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        setError(err.message);
      } else {
        setError('The password could not be changed.');
      }
    } finally {
      setSaving(false);
    }
  };

  const signOutEverywhere = async () => {
    try {
      await session.logout();
    } finally {
      router.replace('/admin/login');
    }
  };

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Account</p>
        <h1 className="page-head__title">Signed in as {user?.email || '…'}</h1>
        <p className="page-head__lede">
          The session lives in an httpOnly cookie, so no token is ever stored in the browser. Roles
          are enforced by the API on every request — the panel only hides what your role cannot do.
        </p>
      </header>

      {notice ? <Notice kind="ok">{notice}</Notice> : null}
      {error ? <Notice kind="error">{error}</Notice> : null}

      <Card>
        <header className="panel__head">
          <h2>Change password</h2>
          <p>Ten characters minimum, with an uppercase letter and a number.</p>
        </header>

        <form className="form-a" onSubmit={changePassword} noValidate>
          <div className="form-a__grid">
            <Field label="Current password" htmlFor="current-password" error={errors.currentPassword}>
              <TextInput
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={value => setCurrentPassword(value)}
                autoComplete="current-password"
                invalid={Boolean(errors.currentPassword)}
                describedBy={errors.currentPassword ? 'current-password-error' : undefined}
              />
            </Field>

            <Field label="New password" htmlFor="new-password" error={errors.newPassword}>
              <TextInput
                id="new-password"
                type="password"
                value={newPassword}
                onChange={value => setNewPassword(value)}
                autoComplete="new-password"
                invalid={Boolean(errors.newPassword)}
                describedBy={errors.newPassword ? 'new-password-error' : undefined}
              />
            </Field>

            <Field label="Confirm new password" htmlFor="confirm-password" error={errors.confirm}>
              <TextInput
                id="confirm-password"
                type="password"
                value={confirm}
                onChange={value => setConfirm(value)}
                autoComplete="new-password"
                invalid={Boolean(errors.confirm)}
                describedBy={errors.confirm ? 'confirm-password-error' : undefined}
              />
            </Field>
          </div>

          <div className="modal-a__foot">
            <Button type="submit" loading={saving}>
              Change password
            </Button>
          </div>
        </form>
      </Card>

      {canSeeUsers ? (
        <Card>
          <header className="panel__head">
            <h2>Administrator accounts</h2>
            <p>Accounts are added by an existing owner through the setup endpoint — never invented here.</p>
          </header>
          {users.length ? (
            <div className="table-a">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(entry => (
                    <tr key={entry._id}>
                      <td>{entry.name}</td>
                      <td>{entry.email}</td>
                      <td>
                        <span className="cell-note">{entry.role}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="panel__meta">No other accounts.</p>
          )}
        </Card>
      ) : null}

      <Card>
        <header className="panel__head">
          <h2>Session</h2>
          <p>Signing out clears the cookie on the API; the panel never keeps a local copy.</p>
        </header>
        <div className="modal-a__foot">
          <Button variant="ghost" onClick={signOutEverywhere}>
            Sign out now
          </Button>
        </div>
      </Card>

      <NotificationsPanel />
    </div>
  );
}