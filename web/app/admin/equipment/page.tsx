'use client';

import CollectionManager from '@/components/admin/CollectionManager';
import { Badge, Thumb } from '@/components/admin/kit';

export default function AdminEquipmentPage() {
  return (
    <CollectionManager
      eyebrow="Equipment"
      title="The kit on the floor"
      lede="Each item takes its own photograph — the layout never reuses one image across slots. Titles and subtitles stay factual: describe the kit, do not claim a brand or specification the gym has not confirmed."
      collection="equipment"
      itemName={item => String(item.title || item.image || 'equipment')}
      emptyBody="The equipment section shows an empty state until an item is published."
      columns={[
        {
          key: 'image',
          label: 'Photo',
          width: '96px',
          render: item => <Thumb src={String(item.image || '')} alt={String(item.alt || '')} />
        },
        {
          key: 'title',
          label: 'Title',
          render: item => (
            <span className="cell-stack">
              <strong>{String(item.title || '—')}</strong>
              <span className="cell-note">{String(item.subtitle || '')}</span>
            </span>
          )
        },
        {
          key: 'alt',
          label: 'Description',
          render: item => (
            <span className="cell-clip" title={String(item.alt || '')}>
              {String(item.alt || '—').slice(0, 110)}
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
        { kind: 'text', key: 'title', label: 'Title', placeholder: 'Free weights' },
        { kind: 'text', key: 'subtitle', label: 'Subtitle', placeholder: 'Barbells · dumbbells · racks' },
        {
          kind: 'media',
          key: 'image',
          label: 'Photograph',
          required: true,
          wide: true,
          slot: 'equipment',
          lockRatio: true,
          ratioKey: 'ratio',
          hint: 'Every equipment plate is one fixed shape, 3:4 portrait — position the photograph inside it and zoom as far as you need. What you see is what is stored.'
        },
        { kind: 'hidden', key: 'ratio', label: 'Plate shape' },
        { kind: 'hidden', key: 'slot', label: 'Plate slot' },
        { kind: 'text', key: 'alt', label: 'Image description', wide: true, required: true, placeholder: 'Describe what the photograph shows.' },
        { kind: 'text', key: 'position', label: 'Order', hint: 'Lower numbers appear first.' },
        { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this item on the site' }
      ]}
    />
  );
}