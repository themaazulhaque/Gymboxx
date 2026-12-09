'use client';

import { useEffect, useRef } from 'react';
import type { Offer } from '@/lib/types';

/**
 * The announcement ticker.
 *
 * Two identical groups make the loop seamless (the track translates -50%).
 * The first group is repeated until it is at least as wide as the viewport,
 * measured with the real font metrics, so the strip never shows a gap.
 */
export default function OffersStrip({ offers }: { offers: Offer[] }) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const group = groupRef.current;
    if (!viewport || !track || !group) return;

    const items = offers.map(o => o.label);

    const markup = (item: Offer) => `
      <li class="offers__item${item.tone === 'lime' ? ' offers__item--lime' : ''}">
        ${item.tone === 'lime' ? '' : '<span class="offers__star" aria-hidden="true">✳</span>'}<span>${item.label}</span>
      </li>`;

    const measure = () => {
      group.innerHTML = items.map((_, i) => markup(offers[i])).join('');

      const needed = Math.max(1, viewport.clientWidth);
      let width = group.getBoundingClientRect().width;
      let repeats = 0;

      while (width < needed && repeats < 4) {
        group.innerHTML += items.map((_, i) => markup(offers[i])).join('');
        width = group.getBoundingClientRect().width;
        repeats += 1;
      }

      return width;
    };

    let width = measure();

    const mirror = group.cloneNode(true) as HTMLUListElement;
    mirror.setAttribute('aria-hidden', 'true');
    track.replaceChildren(group, mirror);

    const applyDuration = (w: number) => {
      if (w <= 0) return;
      const speed = parseFloat(getComputedStyle(viewport).getPropertyValue('--speed')) || 74;
      track.style.setProperty('--duration', `${Math.round(w / speed)}s`);
    };
    applyDuration(width);

    // Re-measure once the webfonts land — text width changes with the real
    // metrics and the loop would otherwise be slightly short.
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => {
        if (!viewport.isConnected) return;
        width = measure();
        const fresh = group.cloneNode(true) as HTMLUListElement;
        fresh.setAttribute('aria-hidden', 'true');
        track.replaceChildren(group, fresh);
        applyDuration(width);
      });
    }

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!viewport.isConnected) return;
        const w = measure();
        const fresh = group.cloneNode(true) as HTMLUListElement;
        fresh.setAttribute('aria-hidden', 'true');
        track.replaceChildren(group, fresh);
        applyDuration(w);
      }, 250);
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [offers]);

  if (!offers.length) {
    return (
      <div className="offers" aria-label="Live offers">
        <div className="offers__badge">
          <span className="dot" aria-hidden="true" />
          Live
        </div>
        <div className="offers__viewport">
          <p className="offers__static">Membership open · Okhla, New Delhi</p>
        </div>
        <p className="offers__note" aria-hidden="true">
          No announcements
        </p>
      </div>
    );
  }

  return (
    <div className="offers" aria-label="Live offers">
      <div className="offers__badge">
        <span className="dot" aria-hidden="true" />
        Live
      </div>
      <div className="offers__viewport" ref={viewportRef} data-offers>
        <noscript>
          <p className="offers__static">{offers.map(o => o.label).join(' · ')}</p>
        </noscript>
        <div className="offers__track" ref={trackRef}>
          <ul className="offers__group" ref={groupRef} />
        </div>
      </div>
      <p className="offers__note" aria-hidden="true">
        Demo messages · no live prices
      </p>
    </div>
  );
}
