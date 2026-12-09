'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ApiError, dashboard, formatDateTime } from '@/lib/adminApi';
import type { ActivityEntry, DashboardStats } from '@/lib/types';
import { Card, EmptyState, Notice, Spinner } from '@/components/admin/kit';

const EMPTY_STATS: DashboardStats = {
  reviews: { total: 0, pending: 0, approved: 0, rejected: 0 },
  trainers: 0,
  enquiries: { total: 0, new: 0 },
  content: { gallery: 0, social: 0 }
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([dashboard.stats(), dashboard.activity(12)])
      .then(([statsRes, activityRes]) => {
        if (!alive) return;
        setStats(statsRes.stats);
        setActivity(activityRes.items);
        setState('ready');
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(
          err instanceof ApiError ? err.message : 'The dashboard figures could not be loaded.'
        );
        setState('error');
      });
    return () => {
      alive = false;
    };
  }, []);

  const tiles = [
    {
      label: 'Reviews awaiting approval',
      value: stats.reviews.pending,
      note: `${stats.reviews.approved} published · ${stats.reviews.rejected} rejected`,
      href: '/admin/reviews?status=pending',
      tone: stats.reviews.pending ? 'warn' : 'neutral'
    },
    {
      label: 'Published reviews',
      value: stats.reviews.approved,
      note: `${stats.reviews.total} reviews in total`,
      href: '/admin/reviews?status=approved',
      tone: 'ok'
    },
    {
      label: 'New enquiries',
      value: stats.enquiries.new,
      note: `${stats.enquiries.total} received in total`,
      href: '/admin/enquiries?status=new',
      tone: stats.enquiries.new ? 'warn' : 'neutral'
    },
    {
      label: 'Trainer profiles',
      value: stats.trainers,
      note: 'Placeholder profiles count as content',
      href: '/admin/trainers',
      tone: 'neutral'
    },
    {
      label: 'Gallery frames',
      value: stats.content.gallery,
      note: 'Photographs of the room',
      href: '/admin/gallery',
      tone: 'neutral'
    },
    {
      label: 'Social items',
      value: stats.content.social,
      note: 'Reels and films with real links',
      href: '/admin/social',
      tone: 'neutral'
    }
  ] as const;

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Dashboard</p>
        <h1 className="page-head__title">The site at a glance</h1>
        <p className="page-head__lede">
          Every number here is counted live from the database. Approving a review is the only thing
          that puts a review on the public site.
        </p>
      </header>

      {state === 'loading' ? <Spinner label="Loading the dashboard…" /> : null}

      {state === 'error' ? (
        <Notice kind="error">{error}</Notice>
      ) : (
        <>
          <div className="tiles">
            {tiles.map(tile => (
              <Link className="tile" href={tile.href} key={tile.label}>
                <span className="tile__label">{tile.label}</span>
                <span className="tile__value">{tile.value}</span>
                <span className="tile__note">{tile.note}</span>
              </Link>
            ))}
          </div>

          <Card className="panel--activity">
            <header className="panel__head">
              <h2>Recent activity</h2>
              <p>Written to the database whenever content changes.</p>
            </header>

            {activity.length ? (
              <ul className="activity">
                {activity.map(entry => (
                  <li key={entry._id}>
                    <span className="activity__dot" aria-hidden="true" />
                    <span className="activity__message">{entry.message}</span>
                    <span className="activity__meta">
                      {entry.actor} · {formatDateTime(entry.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No activity recorded yet"
                body="Approving a review, editing copy or saving a trainer profile will show up here."
              />
            )}
          </Card>

          <Card>
            <header className="panel__head">
              <h2>What still needs the gym</h2>
              <p>Placeholders that must be replaced with real information before launch.</p>
            </header>
            <ul className="todo">
              <li>Exact address, opening hours and a live email address in <Link href="/admin/content">Website copy</Link>.</li>
              <li>Verified trainer names, specialisms and portraits.</li>
              <li>Real Instagram and YouTube links — no social URL is invented anywhere in this build.</li>
              <li>Permissioned member reviews to replace the seeded demo cards.</li>
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}