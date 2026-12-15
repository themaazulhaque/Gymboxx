'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface NavLink {
  href: string;
  label: string;
  /** Same-page anchors take part in the scroll spy. */
  sectionId?: string;
  active?: boolean;
}

/**
 * The sticky navigation.
 *
 * Handles the three things the original script did: the stuck state once the
 * hero is behind the bar, the scroll progress line, and the full-screen
 * mobile menu. The menu is rendered through a portal so it sits outside the
 * shell — which is then marked `inert` while the menu is open.
 */
export default function SiteHeader({
  links,
  joinHref = '#join',
  brandHref = '/',
  brandSub = 'Reloaded / Okhla',
  location = 'Okhla, New Delhi',
  address = '',
  email = ''
}: {
  links: NavLink[];
  joinHref?: string;
  brandHref?: string;
  brandSub?: string;
  location?: string;
  address?: string;
  email?: string;
}) {
  const [stuck, setStuck] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mounted, setMounted] = useState(false);
  const lastFocus = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => setMounted(true), []);

  const navH = useCallback(
    () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 78,
    []
  );

  /* ------------------------------------------------------ scroll state */
  useEffect(() => {
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY || window.pageYOffset;
        const hero = document.querySelector('.hero');

        if (hero) {
          const heroEl = hero as HTMLElement;
          const threshold = heroEl.getBoundingClientRect().top + heroEl.offsetHeight - navH() - 12;
          setStuck(y > threshold);
        } else {
          setStuck(y > 80);
        }

        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0);

        ticking = false;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [navH]);

  /* ------------------------------------------------------- scroll spy */
  useEffect(() => {
    const sectionLinks = links.filter(l => l.sectionId);
    if (!sectionLinks.length || !('IntersectionObserver' in window)) return;

    const sections = sectionLinks
      .map(link => document.getElementById(link.sectionId!))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!sections.length) return;

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          links.forEach(link => {
            const active = link.sectionId === id;
            link.active = active;
          });
          // The DOM class is toggled directly so the active state never
          // depends on a React re-render of the whole header.
          document.querySelectorAll<HTMLAnchorElement>('.nav__links a[data-nav]').forEach(anchor => {
            const isActive = anchor.getAttribute('href') === `#${id}`;
            anchor.classList.toggle('is-active', isActive);
            if (isActive) anchor.setAttribute('aria-current', 'location');
            else anchor.removeAttribute('aria-current');
          });
        });
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
    );

    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [links]);

  /* ------------------------------------------------------ menu control */
  const openMenu = useCallback(() => {
    lastFocus.current = document.activeElement as HTMLElement;
    setMenuOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    const target = lastFocus.current;
    if (target && typeof target.focus === 'function') {
      window.setTimeout(() => target.focus(), 40);
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const shell = document.querySelector<HTMLElement>('.shell');
    shell?.setAttribute('inert', '');
    document.body.classList.add('menu-open');

    /* Moving focus into the sheet makes the keyboard path start at Close
       instead of wherever the page was before. */
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 60);

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
      }
    };
    document.addEventListener('keydown', closeOnEscape);

    /* The sheet is inset inside the frame, so a press on the exposed page
       around it is a backdrop press: close instead of leaving a dead area. */
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);

    const closeOnResize = () => {
      if (window.innerWidth > 980) closeMenu();
    };
    window.addEventListener('resize', closeOnResize);

    return () => {
      window.clearTimeout(focusTimer);
      shell?.removeAttribute('inert');
      document.body.classList.remove('menu-open');
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      window.removeEventListener('resize', closeOnResize);
    };
  }, [menuOpen, closeMenu]);
  const menu = (
    <div
      ref={menuRef}
      /* `.menu` is hidden by default; `is-open` is the class the stylesheet
         reveals it with and the one the legacy script used to toggle. */
      className={`menu${menuOpen ? ' is-open' : ''}`}
      id="site-menu"
      aria-hidden={!menuOpen}
      inert={!menuOpen}
      data-menu
    >
      <div className="menu__top">
        <p className="menu__brand">
          GYMBO<span>XX</span> <em>Reloaded</em>
        </p>
        <button
          ref={closeButtonRef}
          className="menu__close"
          type="button"
          aria-label="Close menu"
          onClick={closeMenu}
        >
          <span>Close</span>
          <svg className="icon" aria-hidden="true">
            <use href="#i-close" />
          </svg>
        </button>
      </div>

      <nav className="menu__nav" aria-label="Mobile">
        {links.map((link, index) => (
          <a
            key={link.href}
            href={link.href}
            onClick={closeMenu}
            data-menu-link
            className={link.active ? 'is-active' : undefined}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            {link.label}
            <svg className="icon" aria-hidden="true">
              <use href="#i-arrow" />
            </svg>
          </a>
        ))}
      </nav>

      <div className="menu__foot">
        <div>
          <p className="menu__label">Visit</p>
          <p>
            {location}
            {address ? (
              <>
                <br />
                <span>{address}</span>
              </>
            ) : null}
          </p>
        </div>
        {email ? (
          <div>
            <p className="menu__label">Write</p>
            <a href={`mailto:${email}`}>{email}</a>
          </div>
        ) : null}
        <a className="btn btn--lime menu__cta" href={joinHref} onClick={closeMenu} data-menu-link>
          <span>Join now</span>
          <span className="btn__icon" aria-hidden="true">
            <svg className="icon">
              <use href="#i-arrow" />
            </svg>
          </span>
        </a>
      </div>
    </div>
  );

  return (
    <>
      <header className={`site-header${stuck ? ' is-stuck' : ''}`} data-header>
        <div className="nav">
          <a className="brand" href={brandHref} aria-label="GYMBOXX Reloaded — home">
            {/* The shield emblem, supplied in the project root as `gemini-svg.svg`
                (512×512, transparent). It is byte-identical to the shared emblem
                already published with the site, so it is referenced here rather
                than copied: one asset, one cache entry, no duplicate file. */}
            <img
              className="brand__mark"
              src="/assets/img/gymboxx-emblem.svg"
              alt=""
              width={38}
              height={38}
              decoding="async"
            />
            <span className="brand__text">
              <span className="brand__name">
                GYMBO<span className="brand__x">XX</span>
              </span>
              <span className="brand__sub">{brandSub}</span>
            </span>
          </a>

          <nav className="nav__links" aria-label="Primary">
            {links.map(link => (
              <a key={link.href} href={link.href} data-nav className={link.active ? 'is-active' : undefined}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="nav__actions">
            <a className="btn btn--lime btn--sm nav__cta" href={joinHref}>
              <span>Join now</span>
              <span className="btn__icon" aria-hidden="true">
                <svg className="icon">
                  <use href="#i-arrow" />
                </svg>
              </span>
            </a>
            <button
              className="menu-btn"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={openMenu}
            >
              <span className="menu-btn__label">Menu</span>
              <span className="menu-btn__lines" aria-hidden="true">
                <i />
                <i />
              </span>
            </button>
          </div>
        </div>
        <div className="nav__progress" data-progress aria-hidden="true" style={{ transform: `scaleX(${progress})` }} />
      </header>

      {mounted && createPortal(menu, document.body)}
    </>
  );
}
