'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import type { GalleryItem } from '@/lib/types';
import SmartImage from './SmartImage';

/** The shape a frame is shown at, when nothing better is known.
 *  The order matches the website's fixed mosaic sequence: landscape, portrait,
 *  cinema, band. */
const FALLBACK_RATIOS = [3 / 2, 2 / 3, 16 / 10, 3 / 1];

/** Every frame carries the shape the API resolved for it. */
const ratioOf = (item: GalleryItem, index: number) =>
  item.ratio && Number.isFinite(item.ratio) && item.ratio > 0
    ? item.ratio
    : FALLBACK_RATIOS[index % FALLBACK_RATIOS.length];

/**
 * The room mosaic.
 *
 * The gallery is a masonry: frames keep the shape the website assigned them,
 * flow down their columns, and leave nothing but the narrow gutter between
 * them. Because every frame is displayed at the exact ratio it was cropped to,
 * the composition the administrator framed is the composition the visitor sees —
 * nothing is cropped a second time by the layout.
 *
 * The lime statement tile is additional to the frames, never a replacement for
 * one: it flows in the masonry like any other block and every gallery item in
 * the database still gets its own tile on the page.
 */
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

  if (!items.length) return null;

  const frameCount = String(items.length).padStart(2, '0');
  const featureNumber =
    tileNumber || `${String(Math.min(items.length, 5)).padStart(2, '0')} / ${frameCount}`;

  return (
    <>
      <div className="gallery__grid">
        {items.map((item, index) => {
          const number = String(index + 1).padStart(2, '0');
          const ratio = ratioOf(item, index);

          /* The statement tile sits after every fourth frame, so the rhythm is
             steady however many frames there are. */
          const tile =
            (index + 1) % 4 === 0 ? (
              <div className="gallery-tile" key={`tile-${item._id}`} data-reveal>
                <span className="gallery-tile__num">{featureNumber}</span>
                <p>
                  {tileLines[0]}
                  <br />
                  <em>{tileLines[1]}</em>
                </p>
                <span className="gallery-tile__foot">{tileFoot}</span>
              </div>
            ) : null;

          return (
            <Fragment key={item._id}>
              {tile}
              <button
                className="gallery-item"
                type="button"
                onClick={() => setOpenIndex(index)}
                aria-label={`Open gallery frame ${number}: ${item.caption || item.alt}`}
                style={{ aspectRatio: String(ratio) }}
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