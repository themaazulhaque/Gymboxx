'use client';

import { useEffect, useRef, useState } from 'react';
import type { Trainer } from '@/lib/types';
import SmartImage from './SmartImage';

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * The trainer carousel.
 *
 * Ported from the original `showcase.js`: a stack of portrait plates, arrow
 * buttons, thumbnail strip, keyboard support and touch swipe. The details
 * panel swaps with a short cross-fade.
 */
export default function TrainersCarousel({
  trainers,
  intro
}: {
  trainers: Trainer[];
  intro: string;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [swapping, setSwapping] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const count = trainers.length;
  const current = trainers[index];

  useEffect(() => {
    if (!count) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSwapping(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => setSwapping(false),
      reduceMotion ? 0 : 180
    );
    return () => window.clearTimeout(timer.current);
  }, [index, count]);

  if (!count || !current) {
    return (
      <div className="trainers__stage is-empty">
        <div className="empty-state">
          <span className="empty-state__title">No trainer profiles yet</span>
          <p className="empty-state__body">
            Profiles are added in the admin panel. Until then there is nobody to introduce.
          </p>
        </div>
      </div>
    );
  }

  const goTo = (target: number, dir: 'next' | 'prev' = 'next') => {
    const next = (target + count) % count;
    if (next === index) return;
    setDirection(dir);
    setIndex(next);
  };

  const step = (dir: 1 | -1) => goTo(index + dir, dir > 0 ? 'next' : 'prev');

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      goTo(0, 'prev');
    } else if (event.key === 'End') {
      event.preventDefault();
      goTo(count - 1, 'next');
    }
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') return;
    const el = event.currentTarget as HTMLElement;
    el.dataset.startX = String(event.clientX);
    el.dataset.startY = String(event.clientY);
  };

  const onPointerUp = (event: React.PointerEvent) => {
    const el = event.currentTarget as HTMLElement;
    const startX = Number(el.dataset.startX || 0);
    const startY = Number(el.dataset.startY || 0);
    if (!startX) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    el.dataset.startX = '0';
    el.dataset.startY = '0';
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      step(dx < 0 ? 1 : -1);
    }
  };

  return (
    <>
      <div className="trainers__stage" ref={stageRef} data-dir={direction} role="group" aria-roledescription="carousel" aria-label="Trainer profiles" onKeyDown={onKeyDown} tabIndex={0}>
        <div className="trainers__visual">
          <span className="trainers__ghost" aria-hidden="true">
            {pad(index + 1)}
          </span>

          <div className="trainers__stack" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
            {trainers.map((trainer, i) => (
              <figure className={`tr-plate${i === index ? ' is-active' : ''}`} data-slide={i} key={trainer._id}>
                <SmartImage
                  src={trainer.image}
                  alt={trainer.alt || trainer.name}
                  width={1200}
                  height={1800}
                  loading={i === 0 ? 'eager' : 'lazy'}
                />
                <span className="tr-plate__wash" aria-hidden="true" />
                <span className="tr-plate__rule" aria-hidden="true" />
              </figure>
            ))}
          </div>

          <span className="trainers__frame" aria-hidden="true" />
          <span className="trainers__plate-tag">
            <span className="dot" />
            Portrait / placeholder
          </span>

          <div className="trainers__pager">
            <button className="tr-btn" type="button" onClick={() => step(-1)} aria-label="Previous trainer">
              <svg className="icon" aria-hidden="true">
                <use href="#i-arrow-left" />
              </svg>
            </button>
            <p className="tr-count" aria-hidden="true">
              <span>{pad(index + 1)}</span>
              <span className="tr-count__slash">/</span>
              <span>{pad(count)}</span>
            </p>
            <button className="tr-btn" type="button" onClick={() => step(1)} aria-label="Next trainer">
              <svg className="icon" aria-hidden="true">
                <use href="#i-arrow-right" />
              </svg>
            </button>
          </div>
        </div>

        <div className={`trainers__details${swapping ? ' is-swapping' : ''}`}>
          <div className="trainers__meta tr-swap">
            <span>
              Trainer {pad(index + 1)} / {pad(count)}
            </span>
            <span className="chip chip--ghost">Placeholder profile</span>
          </div>
          <h3 className="trainers__name tr-swap">{current.name}</h3>
          <p className="trainers__role tr-swap">{current.role}</p>
          {current.quote ? <blockquote className="trainers__quote tr-swap">“{current.quote}”</blockquote> : null}
          <p className="trainers__bio tr-swap">{current.bio}</p>
          <ul className="trainers__focus tr-swap" aria-label="Focus areas">
            {current.focus.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <dl className="trainers__facts tr-swap">
            {current.facts.map(fact => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <p className="trainers__fine tr-swap">
            Profile, portrait and credentials are placeholders. Replace with verified team information
            before launch.
          </p>
        </div>
      </div>

      <div className="trainers__rail">
        <div className="trainers__thumbs" role="group" aria-label="Choose a trainer">
          {trainers.map((trainer, i) => (
            <button
              className="tr-thumb"
              type="button"
              key={trainer._id}
              onClick={() => goTo(i, i > index ? 'next' : 'prev')}
              aria-label={`Show ${trainer.name}`}
              aria-current={i === index ? 'true' : 'false'}
            >
              <SmartImage src={trainer.image} alt="" width={1200} height={1800} />
              <span>{pad(i + 1)}</span>
            </button>
          ))}
        </div>
        <div className="trainers__progress" aria-hidden="true">
          <span style={{ width: `${((index + 1) / count) * 100}%` }} />
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Trainer {index + 1} of {count}: {current.name}. {current.role}.
      </p>
      <p className="trainers__hint">{intro}</p>
    </>
  );
}
