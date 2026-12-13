'use client';

import { useEffect } from 'react';

/**
 * Global scroll observers for the design system.
 *
 * The original site marked elements with `data-reveal` and `data-parallax`
 * and a single script handled both. Keeping that as one observer component
 * means every section can stay a server component — only this one ships
 * JavaScript for the motion.
 */
export default function MotionObserver() {
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');

    /* ------------------------------------------------------------- reveal */
    const revealItems = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      revealItems.forEach(el => el.classList.add('is-in'));
    } else {
      const observer = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
      );
      revealItems.forEach(el => observer.observe(el));
      // Safety net: nothing stays hidden if an observer callback is missed.
      window.setTimeout(() => revealItems.forEach(el => el.classList.add('is-in')), 3500);
    }

    /* ----------------------------------------------------------- parallax */
    const parallaxEls = Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'));
    let stopParallax: (() => void) | undefined;

    if (finePointer.matches && !reduceMotion.matches && parallaxEls.length) {
      let raf = 0;
      const update = () => {
        const vh = window.innerHeight;
        parallaxEls.forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.bottom < -80 || rect.top > vh + 80) return;
          /* A frame may hold a still or a founder clip; both drift alike. */
          const media = el.querySelector<HTMLImageElement | HTMLVideoElement>('img, video');
          if (!media) return;
          const progress = (vh / 2 - (rect.top + rect.height / 2)) / vh;
          const offset = Math.max(-13, Math.min(13, progress * 26));
          media.style.setProperty('--py', `${offset.toFixed(2)}px`);
        });
        raf = 0;
      };
      const request = () => {
        if (!raf) raf = requestAnimationFrame(update);
      };
      window.addEventListener('scroll', request, { passive: true });
      window.addEventListener('resize', request, { passive: true });
      update();
      stopParallax = () => {
        window.removeEventListener('scroll', request);
        window.removeEventListener('resize', request);
      };
    }

    /* ------------------------------------------- keep anchors clear of nav */
    const setScrollPadding = () => {
      const navH =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 78;
      document.documentElement.style.scrollPaddingTop = `${navH + 20}px`;
    };
    setScrollPadding();
    window.addEventListener('resize', setScrollPadding, { passive: true });

    return () => {
      stopParallax?.();
      window.removeEventListener('resize', setScrollPadding);
    };
  }, []);

  return null;
}
