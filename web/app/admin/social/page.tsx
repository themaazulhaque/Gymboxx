'use client';

import { useState } from 'react';
import CollectionManager, { type FieldDef } from '@/components/admin/CollectionManager';
import { Badge, Notice, Thumb } from '@/components/admin/kit';
import { isYouTubeUrl } from '@/lib/youtube';

const TABS = [
  { id: 'social', label: 'Social posts' },
  { id: 'testimonials', label: 'Member testimonial slots' }
] as const;

type TabId = (typeof TABS)[number]['id'];

const TONES = [
  { value: 'cobalt', label: 'Cobalt' },
  { value: 'ink', label: 'Ink' },
  { value: 'lime', label: 'Lime' },
  { value: 'chrome', label: 'Chrome' }
];

const socialFields: FieldDef[] = [
  { kind: 'select', key: 'platform', label: 'Platform', options: [
    { value: 'instagram', label: 'Instagram' },
    { value: 'youtube', label: 'YouTube' }
  ], hint: 'Which channel the card belongs to, and the shape of the card.' },
  { kind: 'text', key: 'index', label: 'Index label', placeholder: '01', hint: 'Shown on the card, e.g. 01.' },
  { kind: 'text', key: 'title', label: 'Title' },
  { kind: 'text', key: 'caption', label: 'Caption' },
  {
    kind: 'mediaSource',
    key: 'media',
    label: 'Media',
    wide: true,
    source: 'mediaType',
    image: 'image',
    video: 'video',
    cover: 'cover',
    url: 'url'
  },
  { kind: 'select', key: 'tone', label: 'Card tone', options: TONES },
  { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this post on the site' }
];

const testimonialFields: FieldDef[] = [
  { kind: 'text', key: 'index', label: 'Index label', placeholder: '01' },
  { kind: 'text', key: 'name', label: 'Name', hint: 'Leave the placeholder wording until the member has given permission.' },
  { kind: 'text', key: 'caption', label: 'Caption' },
  { kind: 'media', key: 'thumb', label: 'Thumbnail', wide: true },
  { kind: 'text', key: 'alt', label: 'Image description', wide: true },
  { kind: 'media', key: 'preview', label: 'Preview clip', wide: true },
  { kind: 'text', key: 'url', label: 'Real link', wide: true, hint: 'The permissioned Instagram Reel. Empty links never render a broken button.' },
  { kind: 'select', key: 'tone', label: 'Card tone', options: TONES },
  { kind: 'toggle', key: 'published', label: 'Published', toggleLabel: 'Show this slot on the About page' }
];

export default function AdminSocialPage() {
  const [tab, setTab] = useState<TabId>('social');

  return (
    <div className="stack">
      <header className="page-head">
        <p className="page-head__eyebrow">Social</p>
        <h1 className="page-head__title">Reels, films and member slots</h1>
        <p className="page-head__lede">
          Thumbnails always come first. A post only offers a preview once a real link exists, and no
          link is ever invented — an empty link renders a plain, honest placeholder.
        </p>
      </header>

      <div className="tabs-a" role="tablist" aria-label="Social collections">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            className={`tabs-a__btn${tab === item.id ? ' is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'social' ? (
        <div role="tabpanel" id="panel-social" aria-labelledby="tab-social">
          <CollectionManager
            eyebrow="Social posts"
            title="Reels and films"
            lede="Four slots ship on the homepage. Fill the real link and thumbnail when the gym provides them — until then the cards stay visibly unfinished."
            collection="social"
            itemName={item => String(item.title || item.index || 'post')}
            emptyBody="The social section shows “No posts yet” until one is published."
            columns={[
              {
                key: 'media',
                label: 'Media',
                width: '96px',
                render: item => {
                  const isVideo = Boolean(item.video || item.preview);
                  const poster = String(item.cover || item.thumb || item.image || '');
                  const isEmbed = !isVideo && !poster && Boolean(item.url);
                  return (
                    <Thumb
                      src={isVideo || isEmbed ? poster : poster}
                      alt={String(item.caption || item.title || '')}
                    />
                  );
                }
              },
              {
                key: 'mediaType',
                label: 'Source',
                width: '110px',
                render: item => {
                  const url = String(item.url || '');
                  const kind = item.mediaType
                    || (item.video || item.preview
                      ? 'video'
                      : (item.image || item.thumb)
                        ? 'image'
                        : isYouTubeUrl(url)
                          ? 'youtube'
                          : item.url
                            ? 'instagram'
                            : null);
                  if (!kind) return <span className="cell-note">Legacy</span>;
                  const tones = { image: 'ok', video: 'info', instagram: 'warn', youtube: 'bad' } as const;
                  const labels = { image: 'Image', video: 'Video', instagram: 'Instagram', youtube: 'YouTube' } as const;
                  return <Badge tone={tones[kind as keyof typeof tones]}>{labels[kind as keyof typeof labels]}</Badge>;
                }
              },
              {
                key: 'platform',
                label: 'Platform',
                render: item => (
                  <Badge tone={item.platform === 'instagram' ? 'info' : 'bad'}>
                    {item.platform === 'instagram' ? 'Instagram' : 'YouTube'}
                  </Badge>
                )
              },
              {
                key: 'title',
                label: 'Post',
                render: item => (
                  <span className="cell-stack">
                    <strong>{String(item.title || '—')}</strong>
                    <span className="cell-note">{String(item.caption || '')}</span>
                  </span>
                )
              },
              {
                key: 'url',
                label: 'Link',
                render: item =>
                  item.url ? (
                    <a className="cell-link" href={String(item.url)} target="_blank" rel="noopener">
                      Open
                    </a>
                  ) : (
                    <span className="cell-note">Not set</span>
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
            fields={socialFields}
          />
        </div>
      ) : (
        <div role="tabpanel" id="panel-testimonials" aria-labelledby="tab-testimonials">
          <CollectionManager
            eyebrow="Testimonials"
            title="Member testimonial slots"
            lede="The three vertical slots on the About page. Nothing is published here without a real reel and written permission from the member."
            collection="testimonials"
            itemName={item => String(item.name || item.index || 'slot')}
            emptyBody="The About page shows an empty state until a slot is published."
            columns={[
              {
                key: 'thumb',
                label: 'Thumb',
                width: '84px',
                render: item => <Thumb src={String(item.thumb || '')} alt={String(item.alt || '')} />
              },
              {
                key: 'name',
                label: 'Slot',
                render: item => (
                  <span className="cell-stack">
                    <strong>{String(item.name || '—')}</strong>
                    <span className="cell-note">{String(item.caption || '')}</span>
                  </span>
                )
              },
              {
                key: 'url',
                label: 'Link',
                render: item =>
                  item.url ? (
                    <a className="cell-link" href={String(item.url)} target="_blank" rel="noopener">
                      Open
                    </a>
                  ) : (
                    <span className="cell-note">Not set</span>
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
            fields={testimonialFields}
          />
        </div>
      )}

      <Notice kind="info">
        Four ways to fill a card. Upload an image (JPG, PNG, WebP, AVIF, GIF, or an iPhone
        HEIC/HEIF photo, which is converted to JPEG automatically); upload a video (MP4, MOV, M4V or
        WebM — iPhone MOV is transcoded to browser-compatible MP4 and needs a cover image); paste
        a public Instagram Reel link; cover optional — without an uploaded cover, Instagram's generated reel
        cover is used when available. An Instagram reel renders cover-only + Instagram logo; clicking opens the reel on Instagram; or paste
        a public YouTube video link — it renders on the YouTube side, no file upload. Nothing
        else from Instagram (play, likes, comments, embed) renders. Files are stored by the API and served from
        <code>/uploads</code>. Stills up to 8 MB, video up to 100 MB.
      </Notice>
    </div>
  );
}