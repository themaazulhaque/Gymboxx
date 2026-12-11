'use client';

import CollectionManager from '@/components/admin/CollectionManager';
import { Badge, Thumb } from '@/components/admin/kit';

export default function AdminTrainersPage() {
  return (
    <CollectionManager
      eyebrow="Trainers"
      title="Coaching profiles"
      lede="A profile marked as a placeholder is never published — the section stays hidden until the gym confirms a real name, specialism and portrait. Clear the flag once the profile is verified."
      collection="trainers"
      itemName={item => String(item.name || 'profile')}
      emptyBody="The trainers section of the site shows an empty state until a profile exists."
      columns={[
        {
          key: 'image',
          label: 'Portrait',
          width: '84px',
          render: item => <Thumb src={String(item.image || '')} alt={String(item.alt || item.name || '')} />
        },
        {
          key: 'name',
          label: 'Name',
          render: item => (
            <span className="cell-stack">
              <strong>{String(item.name || '—')}</strong>
              <span className="cell-note">{String(item.role || '')}</span>
            </span>
          )
        },
        {
          key: 'bio',
          label: 'Bio',
          render: item => (
            <span className="cell-clip" title={String(item.bio || '')}>
              {String(item.bio || '').slice(0, 120) || '—'}
            </span>
          )
        },
        {
          key: 'focus',
          label: 'Focus',
          render: item => (
            <span className="cell-tags">
              {Array.isArray(item.focus) && item.focus.length
                ? (item.focus as string[]).map(tag => <Badge key={tag}>{tag}</Badge>)
                : '—'}
            </span>
          )
        },
        {
          key: 'published',
          label: 'Shown',
          render: item => (
            <Badge tone={item.published ? 'ok' : 'neutral'}>{item.published ? 'Published' : 'Hidden'}</Badge>
          )
        }
      ]}
      fields={[
        { kind: 'text', key: 'name', label: 'Name', required: true, placeholder: 'Trainer 01' },
        { kind: 'text', key: 'role', label: 'Role / specialism', placeholder: 'Strength & power · specialism to be confirmed' },
        { kind: 'text', key: 'quote', label: 'Quote', wide: true, placeholder: 'The set you don’t want is usually the one that counts.' },
        { kind: 'textarea', key: 'bio', label: 'Biography', wide: true, rows: 4 },
        { kind: 'list', key: 'focus', label: 'Focus areas', wide: true, placeholder: 'Squat / hinge, Press, Pull', hint: 'Comma separated — three reads best.' },
        { kind: 'pairs', key: 'facts', label: 'Fact rows', wide: true, hint: 'Shown under the quote on the site. Keep “To be added” where the gym has not confirmed a value.' },
        { kind: 'media', key: 'image', label: 'Portrait', hint: 'Upload a photograph or paste a path. Portraits are stock placeholders until the gym supplies real ones.' },
        { kind: 'text', key: 'alt', label: 'Image description', wide: true, hint: 'Written for screen readers — describe the portrait.' },
        { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this profile on the site', hint: 'Hidden profiles never appear in the carousel.' },
        { kind: 'toggle', key: 'isPlaceholder', label: 'Placeholder', toggleLabel: 'Mark as an unverified placeholder' }
      ]}
    />
  );
}