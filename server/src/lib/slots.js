/* --------------------------------------------------------------------------
   LAYOUT SLOTS — the one registry of aspect ratios the website actually uses.

   The public CSS gives every media slot its own aspect ratio (the hero film is
   16:9, an Instagram card is 9:16, a gallery frame is 3:2, and so on). When a
   photograph or a clip is uploaded for a slot it is cropped to that ratio on
   the server, so the layout can never be broken by a file that happens to be
   the wrong shape — a lone horizontal video cannot appear where a vertical
   card was designed, and a portrait cannot squash a landscape frame.

   The client never hardcodes these numbers: it fetches them from
   `GET /api/admin/media/slots`, so this file stays the single source of truth.
   -------------------------------------------------------------------------- */

/**
 * Every slot an administrator can upload into.
 *
 * `ratio` is width / height. `kind` says what may be uploaded — the hero
 * accepts video, an Instagram card accepts either.
 */
export const MEDIA_SLOTS = [
  { id: 'hero', label: 'Hero film', ratio: 16 / 9, kind: 'both', note: 'The full-bleed film behind the headline.' },
  { id: 'intro', label: 'Premise still', ratio: 4 / 5, kind: 'image', note: 'The tall still beside the premise copy.' },
  { id: 'training', label: 'Training still', ratio: 4 / 5, kind: 'image', note: 'The plate beside the training list.' },
  { id: 'equipment', label: 'Equipment plate', ratio: 3 / 4, kind: 'image', note: 'One of the seven equipment frames.' },
  { id: 'trainer', label: 'Trainer portrait', ratio: 3 / 4, kind: 'image', note: 'The portrait plate in the trainer carousel.' },
  { id: 'gallery', label: 'Gallery frame', ratio: 3 / 2, kind: 'image', note: 'A frame in the room mosaic.' },
  { id: 'gallery-tall', label: 'Gallery tall frame', ratio: 2 / 3, kind: 'image', note: 'The upright frame the mosaic staggers between the wide ones.' },
  { id: 'gallery-cinema', label: 'Gallery wide frame', ratio: 16 / 10, kind: 'image', note: 'The wider frame beside a tall one in the mosaic.' },
  { id: 'gallery-wide', label: 'Gallery strip', ratio: 3 / 1, kind: 'image', note: 'The full-width strip at the end of the mosaic.' },
  { id: 'instagram', label: 'Instagram reel card', ratio: 9 / 16, kind: 'both', note: 'The vertical reel card.' },
  { id: 'youtube', label: 'YouTube film card', ratio: 16 / 9, kind: 'both', note: 'The wide film card.' },
  { id: 'review-photo', label: 'Review photo', ratio: 1, kind: 'image', note: 'The round photo beside a member review.' },
  { id: 'about-hero', label: 'About hero', ratio: 3 / 2, kind: 'image', note: 'The full-bleed image at the top of About.' },
  { id: 'about-story', label: 'About story', ratio: 4 / 5, kind: 'image', note: 'The still beside the story copy.' },
  { id: 'founder', label: 'Founder portrait', ratio: 3 / 4, kind: 'image', note: 'The founder portrait.' },
  { id: 'achievement', label: 'Achievement card', ratio: 4 / 3, kind: 'image', note: 'The photograph on an About-page achievement card.' },
  { id: 'avatar', label: 'Avatar', ratio: 1, kind: 'image', note: 'A square avatar or logo.' }
];

export const DEFAULT_SLOT = 'gallery';

/* ---------------------------------------------------------------------------
   THE ROOM MOSAIC — one fixed, repeating sequence.

   The website owns the aspect-ratio system. An administrator never picks a
   shape or a mosaic position: they position and zoom the photograph inside the
   frame the layout has already decided on.

   The sequence repeats in a fixed rhythm of four — a landscape frame, a tall
   portrait, a cinema frame and a full-width band — which is what the editorial
   mosaic is built from. The next upload takes the next position in that
   sequence, so the rhythm is deliberate and no administrator can break it.

   At a column width of w the four heights are 2/3·w, 3/2·w, 10/16·w and 1/3·w,
   which sum to 2.5·w per cycle — a pattern that divides cleanly across the
   masonry's columns and leaves no awkward blank space.
   -------------------------------------------------------------------------- */

export const GALLERY_SEQUENCE = ['gallery', 'gallery-tall', 'gallery-cinema', 'gallery-wide'];

/** The slot a frame at this index of the sequence occupies. */
export function slotForIndex(index) {
  const safe = Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;
  return GALLERY_SEQUENCE[safe % GALLERY_SEQUENCE.length];
}

/** The slot the next uploaded frame should take, given how many exist. */
export function nextGallerySlot(count) {
  return slotForIndex(Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0);
}

/**
 * The shape a frame is displayed at.
 *
 *   stored ratio      what the file actually is, recorded when it was framed
 *   stored slot       a frame filed before ratios were recorded
 *   sequence slot     the shape its position in the mosaic always has
 *
 * A frame with nothing recorded falls back to the sequence, which is the same
 * shape the layout would have given it anyway — so a legacy gallery renders
 * without being re-cropped or stretched.
 */
export function galleryRatioOf(item, index) {
  const stored = item?.ratio;
  if (Number.isFinite(stored) && stored > 0) return stored;
  if (item?.slot && MEDIA_SLOTS.some(entry => entry.id === item.slot)) {
    return MEDIA_SLOTS.find(entry => entry.id === item.slot).ratio;
  }
  return slotById(slotForIndex(index)).ratio;
}

/** The slot with this id, or a sensible fallback when the id is unknown. */
export function slotById(id) {
  return MEDIA_SLOTS.find(slot => slot.id === id) || MEDIA_SLOTS.find(slot => slot.id === DEFAULT_SLOT);
}

/** Every ratio the cropper offers, widest first, with the slot's own first. */
export function ratioChoices(slotId) {
  const slot = slotById(slotId);
  const seen = new Map();
  for (const entry of [...MEDIA_SLOTS]) {
    const key = entry.ratio.toFixed(4);
    if (!seen.has(key)) seen.set(key, { ratio: entry.ratio, label: ratioLabel(entry.ratio) });
  }
  /* Unknown but useful shapes an administrator may still want. */
  seen.set('1.3333', { ratio: 4 / 3, label: ratioLabel(4 / 3) });
  const ordered = [...seen.values()].sort((a, b) => b.ratio - a.ratio);
  /* The slot's own ratio is the default in the picker. */
  return [
    { ...seen.get(slot.ratio.toFixed(4)), active: true },
    ...ordered.filter(choice => Math.abs(choice.ratio - slot.ratio) > 1e-6)
  ];
}

/** A human label for a ratio: 16:9, 1:1, 1.6. */
export function ratioLabel(ratio) {
  /* Integer-ish pairs first — they read better than decimals. */
  const pairs = [
    [16, 9], [9, 16], [4, 3], [3, 4], [3, 2], [2, 3], [5, 4], [4, 5], [1, 1], [3, 1], [21, 9]
  ];
  for (const [w, h] of pairs) {
    if (Math.abs(ratio - w / h) < 0.002) return `${w}:${h}`;
  }
  return ratio.toFixed(2);
}

/**
 * A crop rectangle, normalised to the frame, each axis 0–1.
 * `{ x: 0.1, y: 0, w: 0.8, h: 0.5 }` is a window 80% wide and half as tall as
 * the frame, sitting on the left.
 *
 * `frame` is the size of the media as it is displayed; it is what lets the
 * function honour a requested ratio when no window was drawn. Every value in
 * the result is inside the frame, so no consumer has to clamp again.
 *
 * The window is repaired in *pixel* space and converted back at the end. A
 * window 0.5 of the width by 0.5 of the height of a 2:1 frame is much wider
 * than it is tall, so comparing the two fractions directly would silently
 * squash every crop on anything but a square. Working in pixels keeps the
 * requested ratio true whatever shape the file arrived in.
 */
export function normalizeCrop(input, ratio, frame) {
  const number = value => (Number.isFinite(value) ? value : 0);

  /* Work in the frame's own pixels so a ratio means what it says. */
  const fw = frame?.width > 0 ? frame.width : 1;
  const fh = frame?.height > 0 ? frame.height : 1;

  let x = clamp(number(input?.x), 0, 1) * fw;
  let y = clamp(number(input?.y), 0, 1) * fh;
  let w = clamp(number(input?.w), 0, 1) * fw;
  let h = clamp(number(input?.h), 0, 1) * fh;

  /* Without a window, or with one that covers everything, centre the slot's
     ratio inside the frame. */
  if (w <= 0 || h <= 0 || (w >= fw && h >= fh)) {
    return centerCrop(fw, fh, ratio);
  }

  /* A window may never reach outside the frame. */
  if (x + w > fw) x = Math.max(0, fw - w);
  if (y + h > fh) y = Math.max(0, fh - h);

  /* Hold the requested ratio by shrinking the window along the axis that is
     too long, keeping the centre where the administrator put it. The window
     is never grown, so a small crop stays small. */
  if (ratio > 0) {
    let nw = w;
    let nh = h;
    if (w / h > ratio) nw = h * ratio; /* too wide */
    else nh = w / ratio; /* too tall */

    /* Shrinking to the ratio may have exceeded the frame on the other axis. */
    if (nw > fw) {
      nw = fw;
      nh = fw / ratio;
    }
    if (nh > fh) {
      nh = fh;
      nw = fh * ratio;
    }

    const cx = x + w / 2;
    const cy = y + h / 2;
    x = clamp(cx - nw / 2, 0, fw - nw);
    y = clamp(cy - nh / 2, 0, fh - nh);
    w = nw;
    h = nh;
  }

  return { x: x / fw, y: y / fh, w: w / fw, h: h / fh };
}

/** The largest window of `ratio` that fits a frame of these pixel dimensions. */
export function centerCrop(frameWidth, frameHeight, ratio) {
  if (!frameWidth || !frameHeight || !ratio) return { x: 0, y: 0, w: 1, h: 1 };
  const width = Math.min(1, (ratio * frameHeight) / frameWidth);
  const height = Math.min(1, frameWidth / ratio / frameHeight);
  return {
    x: clamp((1 - width) / 2, 0, 1),
    y: clamp((1 - height) / 2, 0, 1),
    w: width,
    h: height
  };
}

/** Pixel geometry of a normalised crop inside a frame. */
export function cropPixels(crop, frameWidth, frameHeight) {
  return {
    left: Math.round(crop.x * frameWidth),
    top: Math.round(crop.y * frameHeight),
    width: Math.max(1, Math.round(crop.w * frameWidth)),
    height: Math.max(1, Math.round(crop.h * frameHeight))
  };
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));