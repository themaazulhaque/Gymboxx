'use client';

import { useEffect, useRef, useState } from 'react';
import { useInstalledStandalone, useInstallPrompt } from './PwaRegistrar';

/*
  The installation card.

  It is rendered once, from the site shell, so there is one install CTA on the
  whole website rather than one per page.

  Honesty rules the behaviour:
    - an installed PWA changes the card instead of asking again;
    - where the browser can prompt (Chromium, Android), the real prompt is used;
    - where it cannot (iOS Safari), the actual Share → Add to Home Screen steps
      are shown — no fake download, no invented progress bar;
    - a dismissed card stays dismissed.
*/

const DISMISS_KEY = 'gymboxx-install-dismissed';

/** iOS has no `beforeinstallprompt`; this is its only installation route. */
function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && safari;
}

export default function InstallApp() {
  const { available, prompt } = useInstallPrompt();
  const standalone = useInstalledStandalone();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [iosOpen, setIosOpen] = useState(false);
  const [message, setMessage] = useState('');
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      /* storage can be blocked; the card simply shows again next visit */
    }
  }, []);

  useEffect(() => {
    if (iosOpen) closeRef.current?.focus();
  }, [iosOpen]);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* nothing to do — the choice only lasts this visit */
    }
  };

  const onInstall = async () => {
    setMessage('');
    if (standalone) {
      setMessage('GYMBOXX is already installed. Open it from your home screen.');
      return;
    }
    if (available) {
      setBusy(true);
      const outcome = await prompt();
      setBusy(false);
      if (outcome === 'accepted') setMessage('Installing — GYMBOXX will appear on your home screen.');
      else if (outcome === 'dismissed') setMessage('No problem. The button stays here whenever you want it.');
      return;
    }
    if (isIosSafari()) {
      setIosOpen(true);
      return;
    }
    setMessage(
      'This browser cannot install apps directly. Open the site in Chrome or Edge, or use your browser menu’s “Install app” / “Add to Home screen”.'
    );
  };

  if (standalone || dismissed) return null;

  return (
    <section className="install" aria-labelledby="install-title">
      <div className="install__inner">
        {/* A device, not a rectangle: the frame, the screen and its content are
            the real site's own — a screenshot of this site's homepage, cropped
            to the screen's exact ratio so nothing is stretched or letterboxed. */}
        <div className="install__phone" aria-hidden="true">
          <div className="install__phone-frame">
            <div className="install__phone-screen">
              <img
                className="install__phone-art"
                src="/assets/img/app-screen.jpg"
                alt=""
                width={218}
                height={480}
              />
              {/* No drawn-on chrome here: the screen is a real screenshot of
                  this site, so its own navigation is the navigation. Overlaying
                  a second, invented menu put two headers on one screen. */}
            </div>
            <span className="install__phone-notch" />
          </div>
        </div>

        <div className="install__copy">
          <p className="install__eyebrow">GYMBOXX as an app</p>
          <h2 className="install__title" id="install-title">
            The floor, in your <em>pocket</em>
          </h2>
          <p className="install__lede">
            Install GYMBOXX Reloaded on your phone or computer and it opens like any other app —
            its own window, its own icon, the same pages you already know. It keeps working when the
            signal drops.
          </p>

          <div className="install__actions">
            <button type="button" className="install__cta" onClick={onInstall} disabled={busy}>
              <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
                <path d="M12 3v11m0 0 4-4m-4 4-4-4" fill="none" stroke="currentColor" strokeWidth="1.7" />
                <path d="M5 17v2a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2" fill="none" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              {busy ? 'Opening…' : 'Install App'}
            </button>
            <button type="button" className="install__dismiss" onClick={dismiss}>
              Not now
            </button>
          </div>

          <p className="install__hint">
            Nothing is downloaded from a store. Your browser installs the site itself — it is the
            same GYMBOXX, just launchable from your home screen or taskbar.
          </p>
          {message ? (
            <p className="install__message" role="status">
              {message}
            </p>
          ) : null}
        </div>
      </div>

      {iosOpen ? (
        <div className="install__modal" role="dialog" aria-modal="true" aria-labelledby="install-ios-title">
          <div className="install__modal-card">
            <h3 id="install-ios-title">Install on iPhone or iPad</h3>
            <ol className="install__steps">
              <li>
                Tap the <strong>Share</strong> button in Safari’s toolbar.
              </li>
              <li>
                Scroll down and choose <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong>. GYMBOXX then opens like any other app.
              </li>
            </ol>
            <button type="button" className="install__modal-close" onClick={() => setIosOpen(false)} ref={closeRef}>
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}