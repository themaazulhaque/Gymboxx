'use client';

import CollectionManager from '@/components/admin/CollectionManager';
import { Badge, Thumb } from '@/components/admin/kit';

/* Achievements are the proof points on the About page. Each card carries a
   title and, optionally, a photograph or one of the site's own icons — the
   section only renders once at least one entry is published. */

export default function AdminAchievementsPage() {
  return (
    <CollectionManager
      eyebrow="Achievements"
      title="Proof on the About page"
      lede="Competition placings, certifications, milestones — only what the gym can stand behind. Add a photograph to carry the card, or pick an icon when there is no image. Order here is order on the site."
      collection="achievements"
      itemName={item => String(item.title || 'achievement')}
      emptyBody="The About page hides the achievements section until an entry is published."
      columns={[
        {
          key: 'image',
          label: 'Image',
          width: '96px',
          render: item =>
            item.image ? (
              <Thumb src={String(item.image)} alt={String(item.alt || '')} />
            ) : (
              <span className="cell-icon" aria-label={String(item.icon || 'icon')}>
                <svg className="icon" aria-hidden="true">
                  <use href={`#i-${String(item.icon || 'star')}`} />
                </svg>
              </span>
            )
        },
        {
          key: 'title',
          label: 'Achievement',
          render: item => (
            <span className="cell-stack">
              <strong>{String(item.title || '—')}</strong>
              <span className="cell-note">{String(item.description || '').slice(0, 90)}</span>
            </span>
          )
        },
        {
          key: 'meta',
          label: 'Year / category',
          render: item => (
            <span className="cell-stack">
              <span>{String(item.year || '—')}</span>
              <span className="cell-note">{String(item.category || '')}</span>
            </span>
          )
        },
        { key: 'position', label: 'Order', width: '80px' },
        {
          key: 'published',
          label: 'Shown',
          render: item => (
            <Badge tone={item.published ? 'ok' : 'neutral'}>{item.published ? 'Published' : 'Hidden'}</Badge>
          )
        }
      ]}
      fields={[
        { kind: 'text', key: 'title', label: 'Title', required: true, placeholder: 'State powerlifting bronze' },
        {
          kind: 'textarea',
          key: 'description',
          label: 'Description',
          rows: 3,
          wide: true,
          placeholder: 'What happened, and why it matters. Keep it factual.'
        },
        { kind: 'text', key: 'year', label: 'Year', placeholder: '2025' },
        { kind: 'text', key: 'category', label: 'Category', placeholder: 'Competition' },
        {
          kind: 'media',
          key: 'image',
          label: 'Photograph',
          slot: 'achievement',
          wide: true,
          hint: 'Optional. Framed to 4:3 for the achievement card.'
        },
        {
          kind: 'text',
          key: 'alt',
          label: 'Image description',
          wide: true,
          placeholder: 'Describe what the photograph shows.'
        },
        {
          kind: 'select',
          key: 'icon',
          label: 'Fallback icon',
          hint: 'Shown when there is no photograph.',
          options: [
            { value: '', label: 'No icon' },
            { value: 'star', label: 'Star' },
            { value: 'asterisk', label: 'Asterisk' },
            { value: 'pin', label: 'Pin' },
            { value: 'expand', label: 'Expand' },
            { value: 'arrow', label: 'Arrow' }
          ]
        },
        { kind: 'number', key: 'position', label: 'Order', hint: 'Lower numbers appear first.' },
        { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this achievement on the About page' }
      ]}
    />
  );
}
