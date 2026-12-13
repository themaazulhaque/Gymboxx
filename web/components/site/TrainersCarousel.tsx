'use client';

import { useEffect, useRef, useState } from 'react';
import type { Trainer } from '@/lib/types';
import SmartImage from './SmartImage';

const pad = (value: number) => String(value).padStart(2, '0');

/* Autoplay cadence: inside the 3–4s range, and comfortably longer than the
   0.9s plate transition, so a slide always settles before the next one. */
const AUTOPLAY_MS = 3500;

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

  /* ------------------------------------------------------------- autoplay */

  const autoTimer = useRef<number | undefined>(undefined);
  const [autoPaused, setAutoPaused] = useState(false);
  const [inView, setInView] = useState(true);

  /* Autoplay only while the carousel is actually on screen. Without an
     IntersectionObserver there is nothing to observe with, so it simply
     runs. */
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      entries => entries.forEach(entry => setInView(entry.isIntersecting)),
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* One stable interval until pause or visibility changes. `index` is updated
     by the interval itself, while manual navigation keeps the existing timer
     cadence. Cleanup clears the outgoing timer first.

     A reduced-motion visitor still gets the autoplay: what they asked for is
     no *animation*, and the swap effect above already drops the cross-fade to
     an instant change for them, so the slide changes without any movement. */
  useEffect(() => {
    if (count < 2 || autoPaused || !inView) return;

    autoTimer.current = window.setInterval(() => {
      setDirection('next');
      setIndex(i => (i + 1) % count);
    }, AUTOPLAY_MS);

    return () => {
      window.clearInterval(autoTimer.current);
      autoTimer.current = undefined;
    };
  }, [count, autoPaused, inView]);

  /* Hover pause. `pointerenter` also fires when the page scrolls a stationary
     cursor underneath an element, which used to latch the pause permanently
     under a reader's still mouse and stop the carousel for good. Waiting for a
     pointer that has actually *moved* onto the carousel keeps the pause for a
     real hover while letting the carousel run under a cursor that never moved.
     Leaving always resumes, so nothing stays stuck. */
  const movedRef = useRef(false);
  const pauseAuto = () => {
    if (movedRef.current) return;
    movedRef.current = true;
    setAutoPaused(true);
  };
  const resumeAuto = () => {
    movedRef.current = false;
    setAutoPaused(false);
  };

  if (!count || !current) return null;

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
      <div className="trainers__stage" ref={stageRef} data-dir={direction} role="group" aria-roledescription="carousel" aria-label="Trainer profiles" onKeyDown={onKeyDown} onPointerMove={pauseAuto} onPointerLeave={resumeAuto} tabIndex={0}>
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
            Portrait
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
        </div>
      </div>

      <div className="trainers__rail" onPointerMove={pauseAuto} onPointerLeave={resumeAuto}>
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
      {intro ? <p className="trainers__hint">{intro}</p> : null}
    </>
  );
}
