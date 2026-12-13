'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

/* ==========================================================================
   REAL-TIME ENQUIRY ALERTS

   The admin panel listens on the API's realtime channel. A connection is only
   ever established with the administrator's own session cookie — the server
   verifies it during the handshake and refuses anyone who is not an
   administrator — so this component cannot be used to eavesdrop on enquiries
   without already being signed in as one.

   Web Push stays exactly as it was. This is an additional channel for when the
   dashboard is open; the push remains the path that works when it is closed.
   ========================================================================== */

/** What the server sends. Deliberately minimal — no customer detail. */
type EnquiryEvent = {
  id: string;
  source: string;
  at: string;
};

const SOUND_KEY = 'gymboxx-enquiry-sound';
const TONE = '/assets/audio/enquiry-tone.wav';

/* Where the API lives. The live enquiry channel uses HTTP long-polling, which
   is ordinary HTTP and therefore goes through the Next.js `/socket.io/*`
   rewrite. Staying same-origin is what lets the httpOnly session cookie
   authorise the handshake: a direct connection to a separate API host would
   not receive a cookie that belongs to the front-end host.

   `NEXT_PUBLIC_SOCKET_URL` remains as an explicit override for a deployment
   that serves both from one host under another name. */
const SOCKET_URL = (process.env.NEXT_PUBLIC_SOCKET_URL || '').trim().replace(/\/+$/, '');

const soundWanted = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
};

export default function EnquiryAlerts() {
  const [connected, setConnected] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [alert, setAlert] = useState<EnquiryEvent | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastHeardRef = useRef<string>('');

  useEffect(() => {
    setSoundOn(soundWanted());
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn(current => {
      const next = !current;
      try {
        localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
      } catch {
        /* the choice only lasts this visit */
      }
      return next;
    });
  }, []);

  /**
   * Plays the tone.
   *
   * Browsers refuse to start audio before the visitor has interacted with the
   * page, so this is only ever called from a socket event that follows a real
   * interaction. A refusal is silent, never a broken player: the alert itself
   * still appears.
   */
  const playTone = useCallback(() => {
    if (!soundWanted()) return;
    try {
      if (!audioRef.current) audioRef.current = new Audio(TONE);
      audioRef.current.currentTime = 0;
      const attempt = audioRef.current.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => {
          /* autoplay refused — the visual alert is unaffected */
        });
      }
    } catch {
      /* no audio available at all */
    }
  }, []);

  useEffect(() => {
    /* The connection is created once and reused; reconnects are Socket.IO's
       own job, and the server re-authorises every one of them. HTTP
       long-polling is used so the connection travels through the Next.js
       rewrite as plain HTTP — no WebSocket upgrade, no third-party origin. */
    const socket = io(SOCKET_URL || undefined, {
      path: '/socket.io',
      withCredentials: true,
      transports: ['polling']
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('enquiry:new', (event: EnquiryEvent) => {
      /* The same enquiry twice is announced once. */
      if (lastHeardRef.current === event.id) return;
      lastHeardRef.current = event.id;

      setAlert(event);
      playTone();
      window.setTimeout(() => setAlert(current => (current === event ? null : current)), 9000);
    });

    return () => {
      socket.off('enquiry:new');
      socket.off('connect');
      socket.off('disconnect');
      socket.close();
      socketRef.current = null;
    };
  }, [playTone]);

  return (
    <>
      <div className="alerts" role="status" aria-live="polite">
        <span className={`alerts__dot${connected ? ' is-live' : ''}`} aria-hidden="true" />
        <span className="alerts__label">{connected ? 'Live' : 'Reconnecting'}</span>
        <button
          type="button"
          className="alerts__sound"
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Turn the enquiry alert sound off' : 'Turn the enquiry alert sound on'}
          title={soundOn ? 'Alert sound on' : 'Alert sound off'}
        >
          <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
            {soundOn ? (
              <>
                <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </>
            ) : (
              <path d="m16 9 5 6m0-6-5 6" fill="none" stroke="currentColor" strokeWidth="1.6" />
            )}
          </svg>
        </button>
      </div>

      {alert ? (
        <div className="toast" role="alert">
          <div className="toast__body">
            <p className="toast__title">New enquiry</p>
            <p className="toast__text">
              A {alert.source} enquiry has just arrived. Open Enquiries to read it.
            </p>
          </div>
          <div className="toast__actions">
            <a className="toast__link" href="/admin/enquiries">
              Open enquiries
            </a>
            <button type="button" className="toast__close" onClick={() => setAlert(null)} aria-label="Dismiss">
              ×
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}