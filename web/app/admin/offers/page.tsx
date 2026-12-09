'use client';

import CollectionManager from '@/components/admin/CollectionManager';
import { Badge } from '@/components/admin/kit';

export default function AdminOffersPage() {
  return (
    <CollectionManager
      eyebrow="Ticker"
      title="Announcement strip"
      lede="The scrolling strip above the navigation. Keep it short — the ticker measures itself and repeats until it fills the viewport. No prices or offers are invented here."
      collection="offers"
      itemName={item => String(item.label || 'message')}
      emptyBody="The site falls back to a single static line until a message is published."
      columns={[
        { key: 'position', label: 'Order', width: '80px' },
        {
          key: 'label',
          label: 'Message',
          render: item => <strong>{String(item.label || '—')}</strong>
        },
        {
          key: 'tone',
          label: 'Style',
          render: item => (
            <Badge tone={item.tone === 'lime' ? 'warn' : 'neutral'}>
              {item.tone === 'lime' ? 'Highlighted' : 'Plain'}
            </Badge>
          )
        },
        {
          key: 'published',
          label: 'Shown',
          render: item => (
            <Badge tone={item.published ? 'ok' : 'neutral'}>{item.published ? 'Live' : 'Hidden'}</Badge>
          )
        }
      ]}
      fields={[
        { kind: 'text', key: 'label', label: 'Message', required: true, placeholder: 'Membership open' },
        {
          kind: 'select',
          key: 'tone',
          label: 'Style',
          options: [
            { value: 'plain', label: 'Plain' },
            { value: 'lime', label: 'Highlighted' }
          ],
          hint: 'Use the highlighted style for one message only — it sets the rhythm of the strip.'
        },
        { kind: 'text', key: 'position', label: 'Order', hint: 'Lower numbers appear first.' },
        { kind: 'toggle', key: 'published', label: 'Live', toggleLabel: 'Show this message in the ticker' }
      ]}
    />
  );
}