import type { Metadata } from 'next';
import AdminShell from '@/components/admin/AdminShell';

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
      {/* Loaded after the public stylesheets so the panel can override the
          site defaults without touching the public design. */}
      <link rel="stylesheet" href="/assets/css/admin.css" />
      <AdminShell>{children}</AdminShell>
    </>
  );
}