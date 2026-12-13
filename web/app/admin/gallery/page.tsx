'use client';

import { useEffect, useState } from 'react';
import CollectionManager, { type FieldDef } from '@/components/admin/CollectionManager';
import { Badge, Thumb } from '@/components/admin/kit';

/** The mosaic frame the website has assigned to the next upload. */
type NextSlot = { slot: string; ratio: number; index: number; total: number };

const FRAME_LABEL: Record<string, string> = {
  gallery: 'landscape 3:2',
  'gallery-tall': 'portrait 2:3',
  'gallery-cinema': 'cinema 16:10',
  'gallery-wide': 'band 3:1'
};

/**
 * Gallery administration.
 *
 * The website owns the mosaic: frames are added in a fixed repeating rhythm —
 * landscape, portrait, cinema, band — so the rhythm holds however many frames
 * exist. There is deliberately no shape or position control here. The
 * administrator positions and zooms the photograph inside the frame the layout
 * has already assigned, and the public mosaic shows exactly that crop.
 */
export default function AdminGalleryPage() {
  const [next, setNext] = useState<NextSlot | null>(null);

  /* The framer has to know which frame the next upload lands in, so the shape
     it locks to is the one the website will actually use. */
  useEffect(() => {
    let alive = true;
    fetch('/api/admin/gallery/next-slot', {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin'
    })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (alive && data?.ok) setNext(data);
      })
      .catch(() => {
        /* Without this the framer still locks to the lead frame; the server
           assigns the real position on create either way. */
      });
    return () => {
      alive = false;
    };
  }, []);

  const frameLabel = next ? FRAME_LABEL[next.slot] || next.slot : 'landscape 3:2';
  const slot = next?.slot || 'gallery';

  const fields: FieldDef[] = [
    {
      kind: 'media',
      key: 'image',
      label: 'Photograph',
      required: true,
      wide: true,
      slot,
      lockRatio: true,
      ratioKey: 'ratio',
      hint: `The next frame is ${frameLabel} — position the photograph inside it and zoom as far as you need. The shape is fixed by the layout, and what you see is what is stored.`
    },
    { kind: 'hidden', key: 'ratio', label: 'Framed shape' },
    { kind: 'hidden', key: 'slot', label: 'Mosaic frame' },
    { kind: 'text', key: 'caption', label: 'Caption', placeholder: 'Floor / 01' },
    {
      kind: 'text',
      key: 'alt',
      label: 'Image description',
      wide: true,
      required: true,
      placeholder: 'Describe what the photograph shows.'
    },
    {
      kind: 'number',
      key: 'position',
      label: 'Order',
      hint: 'Lower numbers appear first. Blank appends on create; blank leaves order unchanged on edit.'
    },
    { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this frame on the site' }
  ];

  return (
    <CollectionManager
      eyebrow="Gallery"
      title="The room, frame by frame"
      lede="Frames are added in the mosaic's fixed rhythm — landscape, portrait, cinema, band — and the website assigns each one its frame. Position and zoom the photograph inside it; the public gallery shows exactly that crop."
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
          render: item => (
            <span className="cell-stack">
              <strong>{String(item.caption || '—')}</strong>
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
        {
          key: 'slot',
          label: 'Shape',
          width: '96px',
          render: item => <Badge tone="neutral">{FRAME_LABEL[String(item.slot || '')] || 'sequence'}</Badge>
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
      fields={fields}
    />
  );
}