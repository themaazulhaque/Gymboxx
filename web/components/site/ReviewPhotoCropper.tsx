'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/* -------------------------------------------------------------------------- */
/*  Review photo cropper — circular, public-facing                            */
/*                                                                            */
/*  The avatar on a review is a circle, so the frame here is a circle too.     */
/*  The visitor drags the photograph to choose the part that is kept and      */
/*  sizes it with one slider; the square crop is baked server-side, and the   */
/*  circle is applied by the layout exactly as it will be on the site.        */
/* -------------------------------------------------------------------------- */

export interface ReviewCropResult {
  path: string;
  name: string;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** The largest square that fits the frame, centred, as 0–1 shares. */
function centeredSquare(aspect: number): Rect {
  const w = Math.min(1, 1 / aspect);
  return { x: (1 - w) / 2, y: (1 - w * aspect) / 2, w, h: w * aspect };
}

/** The widest square share this frame can hold — the slider's 100%. */
const maxSquareShare = (aspect: number) => Math.min(1, 1 / aspect);

export default function ReviewPhotoCropper({
  file,
  onResult,
  onCancel
}: {
  file: File;
  onResult: (result: ReviewCropResult) => void;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState('');
  const [aspect, setAspect] = useState(1);
  const [dims, setDims] = useState<{ width: number; height: number } | null>(null);
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 1, h: 1 });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origin: Rect } | null>(null);

  /* On a phone the form is long; bring the framing controls into view the
     moment a file is chosen instead of leaving the visitor to hunt for them. */
  useEffect(() => {
    rootRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  /* The chosen file, as a blob the stage can show. */
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const onImageLoad = useCallback((image: HTMLImageElement) => {
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) return;
    setDims({ width, height });
    const next = width / height;
    setAspect(next);
    setRect(centeredSquare(next));
  }, []);

  /* --------------------------------------------------------------- dragging */
  const onPointerDown = (event: React.PointerEvent) => {
    event.preventDefault();
    dragRef.current = { startX: event.clientX, startY: event.clientY, origin: rect };
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      /* Capture is a nicety; the window listeners carry the gesture. */
    }
  };

  useEffect(() => {
    if (!dims) return;

    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;
      const box = stage.getBoundingClientRect();
      const dx = (event.clientX - drag.startX) / box.width;
      const dy = (event.clientY - drag.startY) / box.height;
      setRect({
        ...drag.origin,
        x: clamp(drag.origin.x + dx, 0, 1 - drag.origin.w),
        y: clamp(drag.origin.y + dy, 0, 1 - drag.origin.h)
      });
    };

    const onUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dims]);

  /* ------------------------------------------------------------ the slider */
  const sizePercent = Math.round((rect.w / maxSquareShare(aspect)) * 100);

  const resize = (value: number) => {
    if (!dims) return;
    const share = maxSquareShare(aspect);
    const width = Math.max(0.05, (value / 100) * share);
    const height = width * aspect;
    const centerX = rect.x + rect.w / 2;
    const centerY = rect.y + rect.h / 2;
    setRect({
      x: clamp(centerX - width / 2, 0, 1 - width),
      y: clamp(centerY - height / 2, 0, 1 - height),
      w: width,
      h: height
    });
  };

  /* ------------------------------------------------------------- uploading */
  const apply = async () => {
    setBusy(true);
    setProblem('');
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('purpose', 'review-photo');
      body.append('ratio', '1');
      body.append('crop', JSON.stringify({ x: rect.x, y: rect.y, w: rect.w, h: rect.h }));

      const response = await fetch('/api/public/upload', { method: 'POST', body });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'The photo could not be uploaded.');
      onResult({ path: data.path, name: data.name || 'review-photo' });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The photo could not be uploaded.');
    } finally {
      setBusy(false);
    }
  };

  /* --------------------------------------------------------------- render */
  return (
    <div className="rcrop" ref={rootRef}>
      <p className="rcrop__lede">
        Drag the photo to choose the part that is kept. The circle is exactly how your photo will
        appear on the review.
      </p>

      {problem ? (
        <p className="rcrop__problem" role="alert">
          {problem}
        </p>
      ) : null}

      <div className="rcrop__stage-wrap">
        <div
          className="rcrop__stage"
          ref={stageRef}
          style={{ aspectRatio: `${aspect}`, ['--rcrop-aspect' as string]: aspect } as React.CSSProperties}
          data-loading={dims ? 'false' : 'true'}
        >
          {!dims ? <span className="rcrop__loading">Loading…</span> : null}
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not a remote asset
            <img
              className="rcrop__media"
              src={url}
              alt=""
              draggable={false}
              onLoad={event => onImageLoad(event.currentTarget)}
              onError={() => setProblem('That file could not be read. Choose another image.')}
            />
          ) : null}

          {dims ? (
            <div
              className="rcrop__window"
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.w * 100}%`,
                height: `${rect.h * 100}%`
              }}
              onPointerDown={onPointerDown}
            >
              <span className="rcrop__cross" aria-hidden="true" />
            </div>
          ) : null}
        </div>

        {dims ? (
          <p className="rcrop__meta">
            {dims.width} × {dims.height} · circle crop, {Math.round(rect.w * dims.width)} px
          </p>
        ) : null}
      </div>

      <div className="rcrop__bottom">
        {url && dims ? (
          <div className="rcrop__preview-wrap">
            <span
              className="rcrop__preview"
              style={{
                backgroundImage: `url(${url})`,
                backgroundSize: `${(1 / rect.w) * 100}% ${(1 / rect.h) * 100}%`,
                backgroundPosition: `${(rect.w >= 1 ? 0 : (rect.x / (1 - rect.w)) * 100).toFixed(2)}% ${(
                  rect.h >= 1 ? 0 : (rect.y / (1 - rect.h)) * 100
                ).toFixed(2)}%`
              }}
              aria-hidden="true"
            />
            <span className="rcrop__preview-label">On the review</span>
          </div>
        ) : null}

        <label className="rcrop__zoom">
          <span>Size</span>
          <input
            type="range"
            min={30}
            max={100}
            step={1}
            value={sizePercent}
            onChange={event => resize(Number(event.target.value))}
            disabled={!dims || busy}
          />
        </label>
      </div>

      <div className="rcrop__actions">
        <button className="btn btn--lime" type="button" onClick={apply} disabled={busy || !dims}>
          <span>{busy ? 'Uploading…' : 'Use this photo'}</span>
        </button>
        <button className="btn btn--ghost" type="button" onClick={onCancel} disabled={busy}>
          <span>Cancel</span>
        </button>
      </div>
    </div>
  );
}
