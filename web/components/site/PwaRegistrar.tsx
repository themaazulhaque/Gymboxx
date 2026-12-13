'use client';

import { useEffect, useState } from 'react';

/**
 * The single place the service worker is registered and the single place the
 * browser's install prompt is captured.
 *
 * There is exactly one registration call in the project and exactly one
 * `beforeinstallprompt` listener, so no page can end up with a second worker
 * or a second competing install button. The event is kept here and replayed on
 * demand by `useInstallPrompt()`, which is what the install card calls.
 *
 * `beforeinstallprompt` cannot be called speculatively: the browser only fires
 * it when it believes the site is installable, and the prompt may only be
 * shown once. Both facts are handled by storing the event and reporting the
 * platform's real capability to the card.
 */

/** The one shared install event, replayed when the visitor asks. */
let deferredPrompt: (Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> }) | null = null;
const listeners = new Set<(available: boolean) => void>();

function setDeferred(event: typeof deferredPrompt) {
  deferredPrompt = event;
  listeners.forEach(listener => listener(Boolean(event)));
}

/** The browser's real install capability, kept in step with its events. */
export function useInstallPrompt() {
  const [available, setAvailable] = useState(() => Boolean(deferredPrompt));

  useEffect(() => {
    listeners.add(setAvailable);
    return () => {
      listeners.delete(setAvailable);
    };
  }, []);

  const prompt = async () => {
    if (!deferredPrompt) return 'unavailable' as const;
    await (deferredPrompt as { prompt: () => Promise<void> }).prompt();
    const choice = await (deferredPrompt as unknown as { userChoice: Promise<{ outcome: string }> }).userChoice;
    /* The event may only be used once. */
    setDeferred(null);
    return choice?.outcome === 'accepted' ? ('accepted' as const) : ('dismissed' as const);
  };

  return { available, prompt };
}

/** True once the site is running as an installed app. */
export function useInstalledStandalone() {
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const read = () => {
      const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setStandalone(iosStandalone || window.matchMedia('(display-mode: standalone)').matches);
    };
    read();
    window.matchMedia('(display-mode: standalone)').addEventListener?.('change', read);
    return () => window.matchMedia('(display-mode: standalone)').removeEventListener?.('change', read);
  }, []);

  return standalone;
}

export default function PwaRegistrar() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const onLoad = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        /* An installable-but-unregistered worker only costs offline support;
           the site itself is unaffected. */
      });
    };

    /* After load, so registration never competes with the first paint. */
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });
    return () => window.removeEventListener('load', onLoad);
  }, []);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      /* Keeping the event is what allows the card to show the real prompt. */
      event.preventDefault();
      setDeferred(event as typeof deferredPrompt);
    };
    const onInstalled = () => setDeferred(null);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  return null;
}