'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, mediaSlots, recropMedia, uploadFramed, type MediaSlot, type UploadOptions } from '@/lib/adminApi';
import { Button, Modal, Notice } from './kit';

/* -------------------------------------------------------------------------- */
/*  The universal cropper.                                                    */
/*                                                                            */
/*  Every photograph and every clip is framed to the aspect ratio the website  */
/*  layout expects, so nothing arrives the wrong shape and breaks a slot. The  */
/*  window an administrator drags here is sent to the API and baked into the   */
/*  stored file, so the crop survives whatever the CSS does afterwards.        */
/* -------------------------------------------------------------------------- */

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CropResult {
  path: string;
  url: string;
  poster: string;
  posterUrl: string;
  width: number | null;
  height: number | null;
  shape: string;
  ratio: number;
  warning: string;
}

/** What the component needs, and what it hands back. */
export interface MediaCropperProps {
  /** The slot being framed. The registry knows its ratio. */
  purpose: string;
  /** A file chosen in the file picker, framed and uploaded. */
  file?: File | null;
  /** An existing uploaded file, re-framed without sending it again. */
  source?: string;
  /** Kind of the media, so the right preview element is used. */
  kind?: 'image' | 'video';
  label: string;
  open?: boolean;
  /**
   * True when the website — not the administrator — owns the shape. The frame's
   * ratio is then read from the slot registry and cannot be changed here: the
   * only choices left are where the window sits inside it and how far it zooms.
   */
  lockRatio?: boolean;
  onResult: (result: CropResult) => void;
  onCancel: () => void;
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/**
 * Result preview for a video crop.
 *
 * CSS `background-image` cannot render video. Instead, scale the full source
 * `<video>` and shift it inside an `overflow:hidden` container so exactly
 * `rect` fills it. The `at` position chooses the displayed frame.
 */
function VideoResultPreview({
  src,
  rect,
  ratio,
  at
}: {
  src: string;
  rect: CropRect;
  ratio: number;
  at: number;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const seek = () => {
      try {
        video.currentTime = Number.isFinite(at) && at > 0 ? at : 0;
      } catch {
        /* metadata may not be ready yet */
      }
    };

    if (video.readyState >= 1) {
      seek();
    } else {
      video.addEventListener('loadedmetadata', seek, { once: true });
      return () => video.removeEventListener('loadedmetadata', seek);
    }
  }, [at, src]);

  const safeW = rect.w > 0 ? rect.w : 1;
  const safeH = rect.h > 0 ? rect.h : 1;
  const inverseW = (1 / safeW) * 100;
  const inverseH = (1 / safeH) * 100;
  const left = -(rect.x / safeW) * 100;
  const top = -(rect.y / safeH) * 100;

  return (
    <div
      className="cropper__preview cropper__preview--video"
      style={{ aspectRatio: `${ratio}` }}
    >
      <video
        ref={videoRef}
        className="cropper__preview-video"
        src={src}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        style={{
          width: `${inverseW}%`,
          height: `${inverseH}%`,
          left: `${left}%`,
          top: `${top}%`
        }}
      />
    </div>
  );
}

/** The largest window of a ratio that fits a frame, centred. */
function centeredRect(frameRatio: number, ratio: number): CropRect {
  if (!frameRatio) return { x: 0, y: 0, w: 1, h: 1 };
  const width = Math.min(1, (ratio * 1) / frameRatio);
  const height = Math.min(1, frameRatio / ratio);
  return { x: (1 - width) / 2, y: (1 - height) / 2, w: width, h: height };
}

/** The widest window of a ratio that fits inside a frame, as a 0–1 share of its width. */
function maxWindowShare(ratio: number, frameWidth: number, frameHeight: number): number {
  if (!frameWidth || !frameHeight) return 1;
  return Math.min(1, (ratio * frameHeight) / frameWidth);
}

export default function MediaCropper({
  purpose,
  file,
  source,
  kind = 'image',
  label,
  open = true,
  lockRatio = false,
  onResult,
  onCancel
}: MediaCropperProps) {
  const [slots, setSlots] = useState<MediaSlot[]>([]);
  const [ratio, setRatio] = useState<number | null>(null);
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const [rect, setRect] = useState<CropRect>({ x: 0, y: 0, w: 1, h: 1 });
  const [posterAt, setPosterAt] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loadingMedia, setLoadingMedia] = useState(true);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragRef = useRef<{ mode: 'move'; startX: number; startY: number; origin: CropRect } | null>(null);

  /* ---------------------------------------------------------- the registry */
  useEffect(() => {
    let alive = true;
    mediaSlots()
      .then(list => {
        if (!alive) return;
        setSlots(list);
        const slot = list.find(entry => entry.id === purpose) || list[0];
        setRatio(slot?.ratio ?? null);
      })
      .catch(() => {
        if (alive) setProblem('The layout slots could not be loaded. Choose a shape below and continue.');
      });
    return () => {
      alive = false;
    };
  }, [purpose]);

  /* The medium itself, as a blob the browser can load into the stage. */
  useEffect(() => {
    let url = '';
    let alive = true;

    const prepare = async () => {
      setLoadingMedia(true);
      setProblem('');
      try {
        if (file) {
          url = URL.createObjectURL(file);
        } else if (source) {
          const response = await fetch(source);
          if (!response.ok) throw new Error('the file could not be read');
          const blob = await response.blob();
          url = URL.createObjectURL(blob);
        }
      } catch (err) {
        if (alive) setProblem(err instanceof Error ? err.message : 'The file could not be read.');
      } finally {
        if (alive) {
          setPreviewUrl(url);
          setLoadingMedia(false);
        } else if (url) {
          URL.revokeObjectURL(url);
        }
      }
    };

    prepare();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, source]);

  /* Once the medium is measured, the frame ratio picks the default window. */
  const onMeasure = useCallback(
    (width: number, height: number) => {
      if (!width || !height) return;
      setFrame({ width, height });
      const frameRatio = width / height;
      setRect(centeredRect(frameRatio, ratio ?? frameRatio));
    },
    [ratio]
  );

  /* The slot's ratio can arrive after the file has already been measured —
     both requests start together, and the registry is the slower one. If the
     window was sized before the ratio was known, it is full-frame and does not
     match the slot, so the crop would silently ignore the shape. Re-centre
     only when the current window no longer fits the ratio, so dragging and
     zooming (which preserve it) are never undone. */
  useEffect(() => {
    if (!frame || !ratio) return;
    setRect(current => {
      const currentRatio = (current.w * frame.width) / (current.h * frame.height);
      if (Math.abs(currentRatio - ratio) < 0.005) return current;
      return centeredRect(frame.width / frame.height, ratio);
    });
  }, [frame, ratio]);

  /* ------------------------------------------------------------- dragging */
  const startDrag = (mode: 'move') => (event: React.PointerEvent) => {
    event.preventDefault();
    /* The drag state is recorded first, so a pointer capture that the browser
       refuses — a synthetic event, or a pointer that ended mid-gesture — can
       never leave the window stuck. The window listeners do the real work. */
    dragRef.current = { mode, startX: event.clientX, startY: event.clientY, origin: rect };
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      /* Capture is a nicety; the window listeners already carry the gesture. */
    }
  };

  /* The window may only move inside the frame, and only ever keeps the slot's
     ratio — it is never squashed or stretched. */
  useEffect(() => {
    if (!frame || !ratio) return;

    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const stage = stageRef.current;
      if (!stage) return;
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
  }, [frame, ratio]);

  /* ---------------------------------------------------------- the pickers */
  const choices = useMemo(() => {
    if (!slots.length) return [];
    const seen = new Map<number, number>();
    for (const slot of slots) seen.set(slot.ratio, Math.round(slot.ratio * 1000));
    const ordered = [...seen.entries()]
      .map(([value, key]) => ({ value, key }))
      .sort((a, b) => b.value - a.value);
    return ordered;
  }, [slots]);

  const slotLabel = (id: string) => slots.find(slot => slot.id === id)?.label ?? 'Media';

  /** Human label for a ratio: 16:9, 1:1, 1.6. */
  const ratioLabel = (value: number) => {
    const pairs: [number, number][] = [
      [16, 9],
      [9, 16],
      [4, 3],
      [3, 4],
      [3, 2],
      [2, 3],
      [5, 4],
      [4, 5],
      [1, 1],
      [3, 1],
      [21, 9]
    ];
    for (const [w, h] of pairs) if (Math.abs(value - w / h) < 0.004) return `${w}:${h}`;
    return value.toFixed(2);
  };

  const changeRatio = (value: number) => {
    setRatio(value);
    if (frame) {
      const frameRatio = frame.width / frame.height;
      setRect(centeredRect(frameRatio, value));
    }
  };

  /**
   * Sets the window to `share` (0–1) of the largest window this frame can hold
   * at the chosen ratio, keeping its centre where it is. This is the geometry
   * behind both the zoom slider and the wheel — the crop sent to the server and
   * the result preview always read the same `rect`, so they cannot disagree.
   */
  const resizeWindow = useCallback(
    (share: number) => {
      if (!frame || !ratio) return;
      const maxShare = maxWindowShare(ratio, frame.width, frame.height);
      const width = Math.max(0.05, clamp(share, 0.05, 1) * maxShare);
      const height = (width * frame.width) / (ratio * frame.height);
      setRect(current => {
        const cx = current.x + current.w / 2;
        const cy = current.y + current.h / 2;
        return {
          x: clamp(cx - width / 2, 0, 1 - width),
          y: clamp(cy - height / 2, 0, 1 - height),
          w: width,
          h: height
        };
      });
    },
    [frame, ratio]
  );

  /** Puts the window back to the largest centred crop for the slot. */
  const resetWindow = useCallback(() => {
    if (!frame) return;
    setRect(centeredRect(frame.width / frame.height, ratio ?? frame.width / frame.height));
  }, [frame, ratio]);

  /* The window's size as a share of the largest one this frame can hold:
     1 is fully zoomed out, small values are tight crops. */
  const zoomShare =
    frame && ratio && rect.w > 0
      ? clamp(rect.w / Math.max(0.0001, maxWindowShare(ratio, frame.width, frame.height)), 0.05, 1)
      : 1;

  /* Wheel-to-zoom. A native listener is used so `preventDefault` is honoured:
     a React `onWheel` is passive at the root and would scroll the modal behind
     the stage while the window grew. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !frame || !ratio) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const share = rect.w / Math.max(0.0001, maxWindowShare(ratio, frame.width, frame.height));
      /* Wheel up moves closer in: zoom is the mirror of the window share. */
      resizeWindow(share + (event.deltaY < 0 ? -0.08 : 0.08));
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [frame, ratio, rect.w, resizeWindow]);

  /* ------------------------------------------------------------- applying */
  const apply = async () => {
    setBusy(true);
    setPercent(null);
    setProblem('');
    try {
      const options: UploadOptions = {
        purpose,
        crop: rect,
        ratio: ratio ?? undefined,
        /* A cover frame is part of the video output. Default to the first
           frame instead of leaving `Cover image` empty until an administrator
           happens to touch the `Cover frame` slider. */
        posterAt: posterAt ?? 0
      };
      const result = file
        ? await uploadFramed(file, options, progress => setPercent(progress.percent))
        : source
          ? await recropMedia(source, options)
          : null;
      if (!result) throw new Error('Nothing to crop');
      onResult({
        path: result.path,
        url: result.url,
        poster: result.poster || '',
        posterUrl: result.posterUrl || '',
        width: result.width,
        height: result.height,
        shape: result.shape,
        ratio: result.ratio,
        warning: result.warning || ''
      });
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : 'The file could not be framed.');
    } finally {
      setBusy(false);
    }
  };

  /* --------------------------------------------------------------- render */
  const showVideo = kind === 'video' || /\.(mp4|mov|m4v|webm)$/i.test(source || '') || /^video\//.test(file?.type || '');

  return (
    <Modal title={`Frame the ${slotLabel(purpose)}`} onClose={onCancel} open={open} wide>
      <div className="cropper">
        <p className="cropper__lede">
          {label}: drag the window to the part that should be kept.
          {lockRatio
            ? ' The frame is fixed by the layout — position and zoom are yours, the shape is not.'
            : ' The shape is locked to the layout slot, so the photograph or clip cannot arrive the wrong way round.'}
        </p>

        {problem ? <Notice kind="error">{problem}</Notice> : null}

        <div className="cropper__stage-wrap">
          <div
            className="cropper__stage"
            ref={stageRef}
            style={
              ratio
                ? ({
                    /* The box must keep the file's own ratio, or `object-fit`
                       letterboxes the image and the percentage window stops
                       lining up with what is on screen. Capping the width by
                       the height limit keeps the ratio true at any size. */
                    '--frame-ratio': `${frame ? frame.width / frame.height : ratio}`,
                    aspectRatio: `${frame ? frame.width / frame.height : ratio}`
                  } as React.CSSProperties)
                : undefined
            }
            data-loading={loadingMedia ? 'true' : 'false'}
          >
            {loadingMedia ? <span className="cropper__loading">Loading…</span> : null}

            {/* Nothing is rendered until the blob exists — an empty `src`
                makes the browser re-request the whole page. */}
            {previewUrl && showVideo ? (
              <video
                ref={videoRef}
                className="cropper__media"
                src={previewUrl}
                muted
                playsInline
                preload="metadata"
                onLoadedMetadata={event => {
                  const element = event.currentTarget;
                  onMeasure(element.videoWidth, element.videoHeight);
                  setDuration(Number.isFinite(element.duration) ? element.duration : null);
                }}
              />
            ) : null}

            {previewUrl && !showVideo ? (
              <img
                className="cropper__media"
                src={previewUrl}
                alt=""
                draggable={false}
                onLoad={event => onMeasure(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
                onError={() => {
                  /* Chrome and Firefox cannot decode HEIC/HEIF stills, so an
                     iPhone photo would otherwise leave an empty stage and a
                     disabled button with no explanation. The server accepts
                     and stores the file, but the crop cannot be drawn here. */
                  const looksHeic = /heic|heif/i.test(`${file?.name || ''} ${file?.type || ''}`);
                  setProblem(
                    looksHeic
                      ? 'This browser cannot preview HEIC/HEIF photos. Convert it to JPG or PNG (or open the panel in Safari), then frame it.'
                      : 'That image could not be decoded in this browser. Try a JPG, PNG or WebP file.'
                  );
                }}
              />
            ) : null}

            {frame && ratio ? (
              <div
                className="cropper__window"
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.w * 100}%`,
                  height: `${rect.h * 100}%`,
                  aspectRatio: `${ratio}`
                }}
              >
                <span
                  className="cropper__mask"
                  onPointerDown={startDrag('move')}
                  role="presentation"
                />
                {/* Resize is a control in the panel rather than a handle on the window's
                  corner: a small target at the edge of a clipped box is easy to
                  miss, and it is the part of the cropper people most need to
                  find. Dragging still moves the window; this sets its size. */}
              </div>
            ) : null}
          </div>

          {frame ? (
            <p className="cropper__meta">
              {frame.width} × {frame.height}
              {ratio ? ` · framed at ${ratioLabel(ratio)}` : ''}
              {rect ? ` · ${Math.round(rect.w * rect.h * 100)}% of the frame kept` : ''}
              {lockRatio ? ' · frame fixed' : ''}
            </p>
          ) : null}
        </div>

        {/* What the crop will actually produce, so the choice is visible rather
            than something to picture from a moving rectangle. */}
        {previewUrl && frame && ratio ? (
          <div className="cropper__preview-wrap">
            {showVideo ? (
              <VideoResultPreview
                src={previewUrl}
                rect={rect}
                ratio={ratio}
                at={posterAt ?? 0}
              />
            ) : (
              <div
                className="cropper__preview"
                style={{
                  aspectRatio: `${ratio}`,
                  backgroundImage: `url(${previewUrl})`,
                  backgroundSize: `${(1 / rect.w) * 100}% ${(1 / rect.h) * 100}%`,
                  /* The offset as a fraction of the *hidden* part of the image.
                     When a side is already fully kept there is nothing hidden, so
                     the term is zero — dividing by it would produce NaN and throw
                     the whole declaration away. */
                  backgroundPosition: `${(rect.w >= 1 ? 0 : (rect.x / (1 - rect.w)) * 100).toFixed(2)}% ${(
                    rect.h >= 1 ? 0 : (rect.y / (1 - rect.h)) * 100
                  ).toFixed(2)}%`
                }}
              />
            )}
            <p className="cropper__meta">
              Result: {Math.round(rect.w * frame.width)} × {Math.round(rect.h * frame.height)} ·{' '}
              {ratioLabel(ratio)}
            </p>
          </div>
        ) : null}

        <div className="cropper__controls">
          {lockRatio ? (
            /* The shape is the website's, not the administrator's. The frame it
               belongs to is stated rather than offered, so there is nothing to
               change by accident. */
            <p className="cropper__control cropper__control--fixed">
              <span>Frame</span>
              <em>
                {slotLabel(purpose)} · {ratio ? ratioLabel(ratio) : 'loading…'} · fixed by the layout
              </em>
            </p>
          ) : (
            <label className="cropper__control">
              <span>Slot shape</span>
              <select
                className="input-a input-a--select"
                value={ratio ?? ''}
                onChange={event => changeRatio(Number(event.target.value))}
                disabled={!choices.length}
              >
                {choices.map(choice => (
                  <option key={choice.key} value={choice.value}>
                    {ratioLabel(choice.value)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {frame && ratio ? (
            <div className="cropper__control">
              <span>Zoom</span>
              <div className="cropper__zoom">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => resizeWindow(zoomShare + 0.1)}
                  disabled={zoomShare >= 0.999}
                >
                  −
                </button>
                <input
                  className="input-a"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Zoom"
                  value={Math.round((1 - zoomShare) * 100)}
                  /* The slider reads as zoom: right means closer in, which is a
                     smaller window. `zoomShare` is the share of the largest
                     window, so the two are mirror images of each other. */
                  onChange={event => resizeWindow(1 - Number(event.target.value) / 100)}
                />
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => resizeWindow(zoomShare - 0.1)}
                  disabled={zoomShare <= 0.101}
                >
                  +
                </button>
                <button type="button" className="cropper__reset" onClick={resetWindow}>
                  Reset
                </button>
              </div>
              <em>
                {Math.round(rect.w * frame.width)} × {Math.round(rect.h * frame.height)} px
              </em>
            </div>
          ) : null}

          {showVideo ? (
            <label className="cropper__control">
              <span>Cover frame</span>
              <input
                className="input-a"
                type="range"
                min={0}
                max={Math.max(1, duration ?? 1)}
                step={0.1}
                value={posterAt ?? 0}
                onChange={event => {
                  const at = Number(event.target.value);
                  setPosterAt(at);
                  const video = videoRef.current;
                  if (video && Number.isFinite(at)) video.currentTime = at;
                }}
              />
              <em>{posterAt === null ? 'first frame' : `${posterAt.toFixed(1)}s`}</em>
            </label>
          ) : null}
        </div>

        <div className="cropper__actions">
          <Button onClick={apply} disabled={busy || !frame} loading={busy}>
            {busy
              ? percent !== null && percent < 100
                ? `Uploading ${percent}%`
                : 'Framing…'
              : 'Frame and use'}
          </Button>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        </div>

        {busy && percent !== null ? (
          <div
            className="cropper__progress"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${percent}%` }} />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}