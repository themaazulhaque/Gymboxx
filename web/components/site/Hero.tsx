'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The hero.
 *
 * The film plays on load, pauses when it scrolls out of view or the tab is
 * hidden, and can be paused by the visitor. `prefers-reduced-motion` opts out
 * of playback entirely — the poster frame stays.
 */
export default function Hero({
  eyebrow,
  titleLines,
  italicLine,
  sub,
  ctaPrimary,
  ctaSecondary,
  video,
  poster,
  filmTag,
  location
}: {
  eyebrow: string;
  titleLines: string[];
  italicLine: number;
  sub: string;
  ctaPrimary: string;
  ctaSecondary: string;
  video: string;
  poster: string;
  filmTag: string;
  location: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = useState(false);
  const userPaused = useRef(false);
  const inView = useRef(true);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const play = () => {
      const attempt = element.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
    };

    if (reduceMotion.matches) {
      element.autoplay = false;
      element.pause();
      setPaused(true);
    } else {
      play();
    }

    const sync = () => setPaused(element.paused);
    element.addEventListener('play', sync);
    element.addEventListener('pause', sync);

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          inView.current = entry.isIntersecting;
          if (!entry.isIntersecting && !element.paused) element.pause();
          else if (entry.isIntersecting && !userPaused.current && !reduceMotion.matches) play();
        },
        { threshold: 0.05 }
      );
      observer.observe(element);
    }

    const onVisibility = () => {
      if (document.hidden && !element.paused) element.pause();
      else if (!document.hidden && !userPaused.current && !reduceMotion.matches && inView.current) play();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onMotionChange = () => {
      if (reduceMotion.matches) {
        element.autoplay = false;
        element.pause();
      } else if (!userPaused.current && inView.current) {
        play();
      }
    };
    reduceMotion.addEventListener?.('change', onMotionChange);

    return () => {
      element.removeEventListener('play', sync);
      element.removeEventListener('pause', sync);
      document.removeEventListener('visibilitychange', onVisibility);
      reduceMotion.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  const toggle = () => {
    const element = videoRef.current;
    if (!element) return;
    if (element.paused) {
      userPaused.current = false;
      const attempt = element.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
    } else {
      userPaused.current = true;
      element.pause();
    }
  };

  const eyebrowParts = eyebrow.split('/').map(part => part.trim());

  return (
    <section className="hero" id="home" aria-labelledby="hero-title">
      <div className="hero__media">
        <video
          className="hero__video"
          ref={videoRef}
          data-hero-video
          muted
          loop
          playsInline
          autoPlay
          preload="metadata"
          poster={poster}
          aria-label="Film of an athlete training with a dumbbell on the GYMBOXX floor"
        >
          <source src={video} type="video/mp4" />
        </video>
        <div className="hero__grade" aria-hidden="true" />
        <p className="hero__film-tag">
          <span className="dot" />
          {filmTag}
        </p>
      </div>

      <div className="hero__inner wrap">
        <div className="hero__lead">
          <p className="hero__eyebrow">
            <span className="dot" />
            {eyebrowParts[0]}
            {eyebrowParts[1] ? (
              <>
                <span className="sep">/</span>
                {eyebrowParts.slice(1).join(' / ')}
              </>
            ) : null}
          </p>
          <h1 className="hero__title" id="hero-title">
            {titleLines.map((line, index) => (
              <span className="line" key={line + index}>
                <span>{index === italicLine ? <em>{line}</em> : line}</span>
              </span>
            ))}
          </h1>
        </div>

        <div className="hero__bottom">
          <div className="hero__cta">
            <p className="hero__sub">{sub}</p>
            <div className="hero__actions">
              <a className="btn btn--lime" href="#join">
                <span>{ctaPrimary}</span>
                <span className="btn__icon" aria-hidden="true">
                  <svg className="icon">
                    <use href="#i-arrow" />
                  </svg>
                </span>
              </a>
              <a className="btn btn--ghost" href="#about">
                <span>{ctaSecondary}</span>
                <span className="btn__icon" aria-hidden="true">
                  <svg className="icon">
                    <use href="#i-arrow-down" />
                  </svg>
                </span>
              </a>
            </div>
          </div>

          <div className="hero__rail">
            <p className="hero__loc">
              <svg className="icon" aria-hidden="true">
                <use href="#i-pin" />
              </svg>
              {location.split('·')[0].trim()}
              <span>·</span>
              {location.split('·')[1]?.trim() || location}
            </p>
            <div className="hero__rail-right">
              <button
                className="film-btn"
                type="button"
                onClick={toggle}
                aria-pressed={paused}
                aria-label={paused ? 'Play the hero film' : 'Pause the hero film'}
              >
                <svg className="icon icon--pause" aria-hidden="true">
                  <use href="#i-pause" />
                </svg>
                <svg className="icon icon--play" aria-hidden="true">
                  <use href="#i-play" />
                </svg>
                <span className="film-btn__label">{paused ? 'Play film' : 'Pause film'}</span>
              </button>
              <a className="scroll-cue" href="#about" aria-label="Scroll to explore the gym">
                <span>Scroll to explore</span>
                <span className="scroll-cue__track" aria-hidden="true">
                  <i />
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
