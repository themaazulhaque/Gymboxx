'use client';

import CollectionManager from '@/components/admin/CollectionManager';
import { Badge, Thumb } from '@/components/admin/kit';

export default function AdminGalleryPage() {
  return (
    <CollectionManager
      eyebrow="Gallery"
      title="The room, frame by frame"
      lede="The public gallery shows every published frame in order. Every upload is cropped to the mosaic slot it lands in, so a photograph arrives the shape the layout expects."
      collection="gallery"
      itemName={item => String(item.caption || item.image || 'frame')}
      emptyBody="The gallery section shows an empty state until a frame is published."
      columns={[
        {
          key: 'image',
          label: 'Frame',
          width: '96px',
          render: item => <Thumb src={String(item.image || '')} alt={String(item.alt || '')} />
        },
        {
          key: 'caption',
          label: 'Caption',
          render: item => <span className="cell-stack"><strong>{String(item.caption || '—')}</strong></span>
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
        { kind: 'media', key: 'image', label: 'Photograph', required: true, wide: true, hint: 'Landscape frames work best in the mosaic.' },
        { kind: 'text', key: 'caption', label: 'Caption', placeholder: 'Floor / 01' },
        { kind: 'text', key: 'alt', label: 'Image description', wide: true, required: true, placeholder: 'Describe what the photograph shows.' },
        { kind: 'number', key: 'position', label: 'Order', hint: 'Lower numbers appear first. Blank appends on create; blank leaves order unchanged on edit.' },
        { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this frame on the site' }
      ]}
    />
  );
}