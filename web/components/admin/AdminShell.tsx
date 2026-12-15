'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, session } from '@/lib/adminApi';
import type { AdminUser } from '@/lib/types';
import { Spinner } from './kit';
import EnquiryAlerts from './EnquiryAlerts';

/* Navigation — mirrors the sections an administrator actually maintains. */
const NAV = [
  { href: '/admin', label: 'Dashboard', hint: 'Counts and recent activity' },
  { href: '/admin/reviews', label: 'Reviews', hint: 'Approve or reject member feedback' },
  { href: '/admin/enquiries', label: 'Enquiries', hint: 'Membership requests' },
  { href: '/admin/trainers', label: 'Trainers', hint: 'Coaching profiles' },
  { href: '/admin/gallery', label: 'Gallery', hint: 'The room, frame by frame' },
  { href: '/admin/equipment', label: 'Equipment', hint: 'The kit on the floor' },
  { href: '/admin/achievements', label: 'Achievements', hint: 'Proof points on the About page' },
  { href: '/admin/social', label: 'Social & testimonials', hint: 'Reels, films, member slots' },
  { href: '/admin/membership', label: 'Membership', hint: 'Membership passes + cards' },
  { href: '/admin/offers', label: 'Ticker', hint: 'Announcement strip' },
  { href: '/admin/settings', label: 'Account', hint: 'Password and session' }
];

/**
 * The admin frame.
 *
 * The session is checked on the client against `/api/auth/me`; an
 * unauthenticated visitor is sent to `/admin/login` before any panel is
 * rendered. All data access stays server-side — this only gates the UI.
 */
export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [state, setState] = useState<'checking' | 'ready' | 'out'>('checking');
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');

  const isLogin = pathname === '/admin/login';

  useEffect(() => {
    if (isLogin) {
      setState('ready');
      return;
    }
    let alive = true;
    session
      .me()
      .then(res => {
        if (!alive) return;
        if (res.authenticated && res.user) {
          setUser(res.user);
          setState('ready');
        } else {
          setState('out');
        }
      })
      .catch(() => {
        if (alive) setError('The API is not reachable, so the admin panel cannot verify your session.');
      });
    return () => {
      alive = false;
    };
  }, [isLogin]);

  useEffect(() => {
    if (state === 'out') router.replace('/admin/login');
  }, [state, router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  /* The mobile drawer is a modal surface: Escape closes it, exactly as it does
     the panel's dialogs. Desktop never opens it, so this is inert there. */
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const signOut = async () => {
    try {
      await session.logout();
    } catch {
      /* the cookie is cleared server-side regardless */
    }
    setUser(null);
    router.replace('/admin/login');
  };

  if (isLogin) {
    return <div className="admin admin--login">{children}</div>;
  }

  if (state === 'checking') {
    return (
      <div className="admin admin--checking">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  if (state === 'out' || !user) {
    return (
      <div className="admin admin--checking">
        {error ? <p className="notice notice--error">{error}</p> : <Spinner label="Redirecting to sign in…" />}
      </div>
    );
  }

  const roleLabel = user.role === 'owner' ? 'Owner' : user.role === 'admin' ? 'Administrator' : 'Editor';

  return (
    <div className="admin">
      <a className="skip" href="#admin-main">
        Skip to content
      </a>

      <header className="admin__top">
        <p className="admin__brand">
          GYMBO<span>XX</span> <em>Admin</em>
        </p>
        <button
          className="admin__menu-btn"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setMenuOpen(open => !open)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        <div className="admin__top-right">
          <span className="admin__who">
            <strong>{user.name}</strong>
            <em>{roleLabel}</em>
          </span>
          {/* Real-time enquiry channel. It only connects once the session is
              verified, so an unauthenticated visitor never reaches it. */}
          {state === 'ready' ? <EnquiryAlerts /> : null}
          <Link className="admin__view" href="/" target="_blank" rel="noopener">
            View site
          </Link>
          <button className="admin__signout" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>

      <div className="admin__body">
        {/* The scrim only exists on the narrow layouts where the rail becomes a
            drawer; it is inert markup on desktop, where the rail is always
            visible and this element is display:none. */}
        <button
          className="admin__scrim"
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
        <nav
          className={`admin__nav${menuOpen ? ' is-open' : ''}`}
          id="admin-nav"
          aria-label="Admin sections"
          /* A press on the rail's own empty space — the padding below the
             links, not a link itself — is a backdrop press: close. */
          onClick={event => {
            if (event.target === event.currentTarget) setMenuOpen(false);
          }}
        >
          <ul>
            {NAV.map(item => {
              const active =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={active ? 'is-active' : undefined}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="admin__nav-label">{item.label}</span>
                    <span className="admin__nav-hint">{item.hint}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="admin__nav-foot">
            Changes save straight to the live site. Nothing is published until an administrator
            approves it.
          </p>
        </nav>

        <main className="admin__main" id="admin-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}