import type { Metadata } from 'next';
import AdminShell from '@/components/admin/AdminShell';
import Sprite from '@/components/site/Sprite';

export const metadata: Metadata = {
  title: {
    default: 'Admin',
    template: '%s · Admin — GYMBOXX Reloaded'
  },
  robots: { index: false, follow: false, nocache: true }
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Placed after the public stylesheets in document order so the panel
          overrides the site defaults; it ships in the first SSR byte, so
          there is no flash of unstyled admin UI. */}
      <link rel="stylesheet" href="/assets/css/admin.css" />
      <Sprite />
      <AdminShell>{children}</AdminShell>
    </>
  );
}