'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/adminApi';
import { Badge, Button, Notice } from './kit';

/*
  Device notifications.

  The administrator opts in with a deliberate click. Nothing here asks the
  browser for permission on page load — a notification permission prompt that
  appears before anyone has chosen to be told about enquiries is both rude and,
  in every current browser, still refused.

  The subscription is created here and stored server-side against the signed-in
  user, so a second device is simply a second record and both are told.
*/

type Device = {
  id: string;
  endpoint: string;
  userAgent: string;
  lastNotifiedAt: string | null;
  createdAt: string;
};

type Status = {
  ok: boolean;
  enabled: boolean;
  devices: Device[];
};

type Permission = NotificationPermission | 'unsupported';

const permissionOf = (): Permission =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;

/** base64url -> Uint8Array, the shape pushManager.subscribe wants. */
function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

const deviceLabel = (device: Device) => {
  const ua = device.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'This iPhone or iPad';
  if (/Android/i.test(ua)) return 'This Android device';
  if (/Edg\//i.test(ua)) return 'Edge on this computer';
  if (/Chrome\//i.test(ua)) return 'Chrome on this computer';
  if (/Firefox\//i.test(ua)) return 'Firefox on this computer';
  if (/Safari\//i.test(ua)) return 'Safari on this computer';
  return 'This device';
};

export default function NotificationsPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [permission, setPermission] = useState<Permission>('default');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const subscriptionRef = useRef<PushSubscription | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/push/status', {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new ApiError(data.error || 'Could not be loaded', res.status);
      setStatus(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The notification status could not be read.');
    }
  }, []);

  useEffect(() => {
    setPermission(permissionOf());
    load();
  }, [load]);

  const enable = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      /* 1. the browser's own permission prompt, from the click. */
      const asked = permissionOf();
      if (asked === 'unsupported') {
        throw new ApiError('This browser cannot show notifications.', 0);
      }
      if (asked === 'denied') {
        throw new ApiError(
          'Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.',
          0
        );
      }
      if (asked === 'default') {
        const result = await Notification.requestPermission();
        setPermission(result);
        if (result !== 'granted') {
          setNotice('No problem — you can enable notifications whenever you like.');
          return;
        }
      }

      /* 2. the worker must be ready before it can hold a subscription. */
      const registration = await navigator.serviceWorker?.ready;
      if (!registration) {
        throw new ApiError(
          'The site’s service worker is not running yet. Reload the page, then try again.',
          0
        );
      }

      /* 3. the public key — never the private one. */
      const keyRes = await fetch('/api/admin/push/key', {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      const keyData = await keyRes.json();
      if (!keyRes.ok || keyData.ok === false) {
        throw new ApiError(keyData.error || 'The server is not accepting notifications.', keyRes.status || 0);
      }
      if (!keyData.enabled) {
        throw new ApiError(
          'Push notifications are not configured on this server yet. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY, then restart the API.',
          0
        );
      }

      /* 4. one subscription per browser, reused if it already exists. */
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
        }));
      subscriptionRef.current = subscription;

      /* 5. tell the server, which stores it against this administrator. */
      const raw = subscription.toJSON();
      const res = await fetch('/api/admin/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          endpoint: raw.endpoint,
          keys: { p256dh: raw.keys?.p256dh, auth: raw.keys?.auth }
        })
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        throw new ApiError(
          data.error || 'The device could not be registered.',
          res.status || 0,
          data.fields || {}
        );
      }

      await load();
      setNotice('Notifications are on for this device. New enquiries will be pushed to it.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Notifications could not be enabled.');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker?.ready;
      const subscription = subscriptionRef.current || (await registration?.pushManager.getSubscription());
      if (subscription) {
        const raw = subscription.toJSON();
        await fetch('/api/admin/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ endpoint: raw.endpoint })
        }).catch(() => {
          /* The browser copy is removed either way, below. */
        });
        await subscription.unsubscribe().catch(() => {});
      }
      subscriptionRef.current = null;
      await load();
      setNotice('Notifications are off on this device.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Notifications could not be turned off.');
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/push/test', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin'
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        throw new ApiError(data.error || 'The test notification could not be sent.', res.status);
      }
      setNotice(data.message);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The test notification could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  const thisDevice = status?.devices?.[0];

  return (
    <section className="panel" aria-labelledby="notifications-title">
      <header className="panel__head">
        <h2 id="notifications-title">Enquiry notifications</h2>
        <p>
          A push notification the moment a customer enquiry is saved. It reaches this device even when
          the dashboard tab is closed, as long as the browser and the operating system allow it.
        </p>
      </header>

      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="ok">{notice}</Notice> : null}

      <dl className="panel__meta">
        <div>
          <dt>Server</dt>
          <dd>
            {status ? (
              status.enabled ? (
                <Badge tone="ok">Configured</Badge>
              ) : (
                <Badge tone="neutral">Not configured</Badge>
              )
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div>
          <dt>Browser permission</dt>
          <dd>
            {permission === 'granted' ? (
              <Badge tone="ok">Allowed</Badge>
            ) : permission === 'denied' ? (
              <Badge tone="warn">Blocked</Badge>
            ) : permission === 'unsupported' ? (
              <Badge tone="neutral">Unsupported</Badge>
            ) : (
              <Badge tone="neutral">Not asked</Badge>
            )}
          </dd>
        </div>
        <div>
          <dt>This device</dt>
          <dd>
            {thisDevice ? <Badge tone="ok">Subscribed</Badge> : <Badge tone="neutral">Not subscribed</Badge>}
          </dd>
        </div>
      </dl>

      <div className="modal-a__foot">
        <Button onClick={enable} disabled={busy || status?.enabled === false} loading={busy && !thisDevice}>
          {thisDevice ? 'Re-check this device' : 'Enable notifications'}
        </Button>
        {thisDevice ? (
          <Button variant="ghost" onClick={disable} disabled={busy}>
            Turn off this device
          </Button>
        ) : null}
        <Button variant="ghost" onClick={test} disabled={busy || !thisDevice}>
          Send a test notification
        </Button>
      </div>

      {status && status.devices.length ? (
        <div className="table-a">
          <table>
            <caption className="visually-hidden">Devices that receive enquiry notifications</caption>
            <thead>
              <tr>
                <th>Device</th>
                <th>Last notified</th>
                <th>Added</th>
              </tr>
            </thead>
            <tbody>
              {status.devices.map(device => (
                <tr key={device.id}>
                  <td>{deviceLabel(device)}</td>
                  <td>{device.lastNotifiedAt ? new Date(device.lastNotifiedAt).toLocaleString() : '—'}</td>
                  <td>{new Date(device.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {status && !status.enabled ? (
        <p className="field-a__hint">
          The server has no VAPID keys yet, so nothing can be delivered. Add <code>VAPID_PUBLIC_KEY</code>{' '}
          and <code>VAPID_PRIVATE_KEY</code> to the API’s environment and restart it — enquiries are
          still saved either way.
        </p>
      ) : null}
    </section>
  );
}