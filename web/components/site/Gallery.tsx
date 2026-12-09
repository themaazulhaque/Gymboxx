'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import type { GalleryItem } from '@/lib/types';
import SmartImage from './SmartImage';

/** The layout slots the original CSS grid expects. */
const SLOTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;

export default function Gallery({
  items,
  tileNumber,
  tileLines,
  tileFoot
}: {
  items: GalleryItem[];
  tileNumber: string;
  tileLines: string[];
  tileFoot: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const captionRef = useRef<HTMLParagraphElement | null>(null);
  const titleRef = useRef<HTMLParagraphElement | null>(null);

  const active = openIndex === null ? null : items[openIndex];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (active && !dialog.open) {
      dialog.showModal();
    } else if (!active && dialog.open) {
      dialog.close();
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    if (captionRef.current) captionRef.current.textContent = active.caption;
    if (titleRef.current) titleRef.current.textContent = active.caption.split('—')[0]?.trim() || 'Film still';
  }, [active]);

  if (!items.length) {
    return (
      <div className="empty-state">
        <span className="empty-state__title">No gallery frames yet</span>
        <p className="empty-state__body">
          Frames are added in the admin panel. Each one needs its own photograph — no image is reused
          across the site.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="gallery__grid">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const slot = isLast ? 'strip' : SLOTS[index % SLOTS.length];
          const number = String(index + 1).padStart(2, '0');

          /* The statement tile sits between the third and the fourth frame.
             It is additional to the frame, never a replacement for it — every
             gallery item in the database gets its own tile on the grid. */
          const tile =
            index === 3 ? (
              <div className="gallery-tile" key={`tile-${item._id}`} data-reveal>
                <span className="gallery-tile__num">{tileNumber}</span>
                <p>
                  {tileLines[0]}
                  <br />
                  <em>{tileLines[1]}</em>
                </p>
                <span className="gallery-tile__foot">{tileFoot}</span>
              </div>
            ) : null;

          if (slot === 'strip') {
            return (
              <Fragment key={item._id}>
                {tile}
                <button
                  className="gallery-strip"
                  type="button"
                  onClick={() => setOpenIndex(index)}
                  aria-label={`Open gallery frame ${number}: ${item.caption || item.alt}`}
                >
                  <span className="media" data-parallax>
                    <SmartImage src={item.image} alt={item.alt} width={1400} height={933} />
                  </span>
                  <span className="gallery-strip__label">
                    <span>{number}</span>
                    {item.caption?.split('—')[1]?.trim() || 'Frame'}
                  </span>
                </button>
              </Fragment>
            );
          }

          return (
            <Fragment key={item._id}>
              {tile}
              <button
                className={`gallery-item gallery-item--${slot}`}
                type="button"
                onClick={() => setOpenIndex(index)}
                aria-label={`Open gallery frame ${number}: ${item.caption || item.alt}`}
              >
                <span className="media" data-parallax>
                  <SmartImage src={item.image} alt={item.alt} width={1400} height={933} />
                </span>
                <span className="gallery-item__meta">
                  <span>{number}</span>
                  <span>{item.caption?.split('—')[1]?.trim() || 'Frame'}</span>
                </span>
                <span className="gallery-item__open" aria-hidden="true">
                  <svg className="icon">
                    <use href="#i-expand" />
                  </svg>
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>

      <dialog
        className="modal"
        ref={dialogRef}
        aria-labelledby="gallery-modal-title"
        onClose={() => setOpenIndex(null)}
        onClick={event => {
          if (event.target === dialogRef.current) {
            dialogRef.current?.close();
            setOpenIndex(null);
          }
        }}
      >
        <div className="modal__bar">
          <p className="modal__label" id="gallery-modal-title" ref={titleRef}>
            Film still
          </p>
          <button
            className="modal__close"
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              setOpenIndex(null);
            }}
            aria-label="Close image"
          >
            <svg className="icon" aria-hidden="true">
              <use href="#i-close" />
            </svg>
          </button>
        </div>
        <div className="modal__media">
          {active ? <SmartImage src={active.image} alt={active.alt} loading="eager" /> : null}
        </div>
        <p className="modal__caption" ref={captionRef} />
      </dialog>
    </>
  );
}
