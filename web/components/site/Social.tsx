'use client';

import { useEffect, useRef, useState } from 'react';
import type { SocialPost, Testimonial } from '@/lib/types';
import { isYouTubeUrl, youtubeEmbedSrc, youtubeThumbnails, youtubeVideoId } from '@/lib/youtube';
import SmartImage from './SmartImage';

type AnyItem = SocialPost | Testimonial;

const platformLabel = (platform: string) => (platform === 'instagram' ? 'Instagram' : 'YouTube');

/** The display title of either a social post or a testimonial slot. */
const titleOf = (item: AnyItem) => (item as SocialPost).title || (item as Testimonial).name || 'Untitled';

/**
 * Builds the embed descriptor for a testimonial slot, from its public URL.
 *
 * The URL is always *derived* — an admin-supplied `embed` URL is never used, so
 * nothing arbitrary can be pointed at the iframe. Only two shapes are turned
 * into an iframe: a YouTube video id and an Instagram post id, both taken from
 * the URL the admin pasted and re-built here.
 */
const deriveEmbed = (item: AnyItem) => {
  const platform = (item as SocialPost).platform;
  const url = (item as SocialPost).url || '';

  if (platform === 'youtube') {
    const id = youtubeVideoId(url);
    if (id) {
      return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` };
    }
  }
  if (platform === 'instagram') {
    const match = url.match(/instagram\.com\/(?:reel|p|tv|reels)\/([\w-]+)/i);
    if (match) {
      return { kind: 'instagram', src: `https://www.instagram.com/reel/${match[1]}/embed/` };
    }
  }
  if (url) return { kind: 'link', src: url };
  return null;
};

/**
 * The social channels (Instagram reels and YouTube films).
 *
 * Media source decides how a card behaves:
 *   image      — a plain image, nothing more
 *   video      — the cover, then the video itself on hover (or a tap on touch)
 *   instagram  — the reel's cover frame, linking to Instagram; when no admin
 *                cover exists, Instagram's generated reel thumbnail is rendered
 *   youtube    — a public YouTube video link, rendered through YouTube's player
 *
 * There is no click-to-enlarge, lightbox or play button on Instagram Reels.
 * A centered Instagram logo identifies the source. Only one video plays at a
 * time.
 */
export function SocialGrid({ items }: { items: SocialPost[] }) {
  if (!items.length) return null;
  return (
    <div className="channel__grid">
      {items.map(item => (
        <SocialCard key={item._id} item={item} />
      ))}
    </div>
  );
}

/** The About-page testimonial slots. */
export function TestimonialGrid({ items, handle }: { items: Testimonial[]; handle: string }) {
  const [open, setOpen] = useState<AnyItem | null>(null);

  if (!items.length) return null;

  return (
    <>
      <div className="voices__grid">
        {items.map(item => (
          <TestimonialCard key={item._id} item={item} handle={handle} onOpen={() => setOpen(item)} />
        ))}
      </div>
      <VideoModal item={open} onClose={() => setOpen(null)} />
    </>
  );
}

/* ------------------------------------------------------------- video card */

/**
 * The effective media of a card, folding the legacy fields into the canonical
 * ones so a record written by the old admin form still renders.
 */
const mediaOf = (item: SocialPost) => {
  let kind = item.mediaType || null;
  if (!kind) {
    if (item.video || item.preview) kind = 'video';
    else if (item.image || item.thumb) kind = 'image';
    else if (isYouTubeUrl(item.url)) kind = 'youtube';
    else if (item.url) kind = 'instagram';
  }

  return {
    kind,
    image: item.image || item.thumb,
    video: item.video || item.preview,
    cover: item.cover || item.thumb || item.image,
    url: item.url
  };
};

function reelHref(url: string) {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** Instagram's own camera logo, not the site's simplified `i-instagram`. */
function InstagramLogo() {
  return (
    <svg viewBox="0 0 24 24" className="vcard__reel-logo-icon" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="vcard-instagram-logo-gradient" x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#FDF497" />
          <stop offset="0.25" stopColor="#FD5949" />
          <stop offset="0.55" stopColor="#D6249F" />
          <stop offset="1" stopColor="#285AEB" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="url(#vcard-instagram-logo-gradient)" />
      <rect x="4.6" y="4.6" width="14.8" height="14.8" rx="4.1" fill="none" stroke="#fff" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="3.45" fill="none" stroke="#fff" strokeWidth="1.75" />
      <circle cx="17.45" cy="6.55" r="1.15" fill="#fff" />
    </svg>
  );
}

/** Instagram serves a public reel's generated JPEG cover at `/p/<id>/media`. */
function instagramReelCoverSrc(url: string): string {
  const match = (url || '').match(/instagram\.com\/(?:reel|p|tv|reels)\/([\w-]+)/i);
  if (!match?.[1]) return '';
  return `https://www.instagram.com/p/${match[1]}/media/?size=m`;
}

/**
 * The cover of an Instagram reel.
 *
 * Prefers the cover uploaded in the admin panel, then falls back to the
 * thumbnail Instagram generates for the reel. If neither loads — Instagram
 * blocks the request, or the post has been deleted — the block says so instead
 * of leaving a torn image or an unpainted hole in the grid.
 */
function InstagramCover({ src, url }: { src: string; url: string }) {
  const candidates = [src, instagramReelCoverSrc(url)].filter(Boolean) as string[];
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setIndex(0);
    setFailed(false);
  }, [src, url]);

  if (!candidates.length || failed) {
    return <span className="vcard__reel-empty">Instagram reel</span>;
  }

  return (
    <img
      src={candidates[index]}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => {
        if (index < candidates.length - 1) setIndex(index + 1);
        else setFailed(true);
      }}
    />
  );
}

/**
 * A public YouTube video.
 *
 * The card shows YouTube's own generated cover (the sharpest size that exists
 * for this upload, falling back to the always-present `hqdefault`). The video
 * itself loads only when the visitor asks for it: an embed is a player from
 * another origin, so prefetching one for every card on the page is slow and
 * plays nothing. Clicking the cover swaps in the player, started by that click
 * — which is exactly the gesture browsers require before a video may play.
 */
function YouTubeMedia({ item, url }: { item: SocialPost; url: string }) {
  const candidates = youtubeThumbnails(url);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [url]);

  if (!candidates.length) return null;

  if (playing) {
    return (
      <iframe
        className="vcard__youtube"
        src={youtubeEmbedSrc(url, 'autoplay=1&rel=0')}
        title={item.title || 'YouTube video'}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    );
  }

  return (
    <button
      className="vcard__ytcover"
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play ${item.title || 'YouTube video'}`}
    >
      <img
        src={candidates[index]}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={event => {
          /* `maxresdefault` answers with a 120×90 grey placeholder instead of
             a 404 when the upload has no HD art, so step down on its size. */
          if (event.currentTarget.naturalWidth <= 120 && index < candidates.length - 1) {
            setIndex(index + 1);
          }
        }}
        onError={() => {
          if (index < candidates.length - 1) setIndex(index + 1);
        }}
      />
      <span className="vcard__play" aria-hidden="true">
        <svg className="icon">
          <use href="#i-play" />
        </svg>
      </span>
    </button>
  );
}

/**
 * True on a fine pointer, where hover drives the card.
 *
 * The two play affordances on a video card are alternatives, not a pair: the
 * centred circle is the hover cue, and `.vcard__preview` is the labelled
 * control that touch and keyboard use. Rendering both at once is what put two
 * play buttons on a phone, so the decorative one is only mounted where hover
 * actually works.
 *
 * The media query is read in an effect, not during render, so the server markup
 * and the first client render are identical — the same convention this file
 * already uses for the hover handlers. The stylesheet keeps the pair exclusive
 * in the meantime, so no control is ever visible twice, even before the effect
 * settles.
 */
function useFinePointer(): boolean {
  const [fine, setFine] = useState(true);

  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setFine(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);

  return fine;
}

function SocialCard({ item }: { item: SocialPost }) {
  const platform = item.platform;
  const media = mediaOf(item);
  const finePointer = useFinePointer();

  /* A card is interactive only when it holds playable media. An image is not a
     control; an Instagram reel's cover links to the reel on Instagram; a
     video is. */
  const hasVideo = media.kind === 'video' && Boolean(media.video);
  /* Instagram reels are cover-only. With no admin cover, render Instagram's
     generated reel thumbnail rather than an embedded reel + player. */
  const coverOnly = media.kind === 'instagram';

  return (
    <article
      className={`vcard tone-${item.tone || 'cobalt'}`}
      data-media={media.kind || undefined}
      data-video={hasVideo ? '' : undefined}
    >
      <div className="vcard__media">
        {/* The cover is what is always shown first — for a video, an image, or
            an Instagram reel. Instagram reels are cover-only; without an admin
            cover, Instagram's generated reel thumbnail is used.
            A YouTube video renders through YouTube's own player. */}
        {media.kind === 'youtube' ? (
          <YouTubeMedia item={item} url={media.url} />
        ) : coverOnly ? (
          <a
            className="vcard__reel-link"
            href={reelHref(media.url)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${item.title || 'Instagram reel'} on Instagram`}
          >
            <InstagramCover src={media.cover} url={media.url} />
          </a>
        ) : media.cover ? (
          <SmartImage src={media.cover} alt="" width={900} height={1600} />
        ) : null}

        {hasVideo ? (
          <HoverVideo src={media.video} poster={media.cover} label={item.title} />
        ) : null}
      </div>

      {coverOnly ? null : (
        <div className="vcard__top">
          <span className="vcard__index">{item.index}</span>
          <span className="vcard__platform">
            <svg className="icon" aria-hidden="true">
              <use href={`#i-${platform}`} />
            </svg>
            {platform === 'instagram' ? 'IG' : 'YT'}
          </span>
        </div>
      )}

      {coverOnly ? (
        <span className="vcard__reel-logo" aria-hidden="true">
          <InstagramLogo />
        </span>
      ) : hasVideo && finePointer ? (
        /* Hover-only cue: on touch the labelled `.vcard__preview` button that
           `HoverVideo` renders is the single play control, so mounting this one
           too would show two. */
        <span className="vcard__play" aria-hidden="true">
          <svg className="icon">
            <use href="#i-play" />
          </svg>
        </span>
      ) : null}

      {coverOnly ? null : (
        <div className="vcard__body">
          <h4>{item.title}</h4>
          <p className="vcard__meta">
            <span>{item.caption}</span>
            {hasVideo ? (
              <>
                <i />
                <em className="vcard__preview">Hover to play</em>
              </>
            ) : (
              <>
                <i />
                <em className="vcard__source">
                  {media.kind === 'youtube' ? 'YouTube' : media.kind === 'instagram' ? 'Instagram' : 'Image'}
                </em>
              </>
            )}
          </p>
        </div>
      )}
    </article>
  );
}

function TestimonialCard({ item, handle, onOpen }: { item: Testimonial; handle: string; onOpen: () => void }) {
  /* What this card can actually do decides what it is allowed to promise.
     A card with an uploaded clip previews on hover; a card that only links to
     Instagram says so instead of advertising a hover that would do nothing. */
  const hasPreview = Boolean(item.preview);
  const linksOut = Boolean(item.url);
  const hint = hasPreview
    ? 'Hover to preview'
    : linksOut
      ? /* Instagram's embed is a player, not a link out: opening the card
           starts it. The card says what it will do. */
        'Tap to watch'
      : '';

  return (
    <article className={`tcard tone-${item.tone || 'cobalt'}`} data-preview={item.preview ? '' : undefined}>
      <div className="tcard__media">
        <SmartImage src={item.thumb} alt={item.alt} width={900} height={1600} />
        {item.preview ? <InlinePreview src={item.preview} poster={item.thumb} label={item.name} /> : null}
        <span className="tcard__badge">
          <svg className="icon" aria-hidden="true">
            <use href="#i-instagram" />
          </svg>
          Instagram / testimonial
        </span>
        {hint ? <span className="tcard__hint tcard__hint--hover">{hint}</span> : null}
        {hasPreview ? <span className="tcard__hint tcard__hint--tap">Tap to preview</span> : null}
      </div>
      <div className="tcard__body">
        <div className="tcard__meta">
          <span>{item.caption}</span>
          <span className="dot" aria-hidden="true" />
          <span>{handle}</span>
        </div>
        <h3>{item.name}</h3>
        {item.url ? (
          <a className="tcard__link" href={item.url} target="_blank" rel="noopener">
            View on Instagram
            <svg className="icon" aria-hidden="true">
              <use href="#i-arrow" />
            </svg>
          </a>
        ) : null}
      </div>
      {item.url || item.preview ? (
        <button className="tcard__hit" type="button" onClick={onOpen} aria-label={`Open ${item.name}`}>
          <span className="sr-only">Open {item.name}</span>
        </button>
      ) : null}
    </article>
  );
}

/* --------------------------------------------------------- hover playback */

/* Only one video plays at a time, across every card on the page. */
const activeVideo = { current: null as HTMLVideoElement | null };

/**
 * Whether the visitor has asked for sound, shared by every video card on the
 * page. It starts muted because browsers refuse to autoplay a video with audio
 * unless the visitor has interacted with the page — so a hover-triggered play
 * can only ever start silent. Once the visitor turns the sound on, the choice
 * sticks, including when a card replays after they scroll away and back.
 */
const soundPreference = { enabled: false };
const soundListeners = new Set<(enabled: boolean) => void>();

function setSoundPreference(enabled: boolean) {
  soundPreference.enabled = enabled;
  soundListeners.forEach(listener => listener(enabled));
}

function pauseActiveVideo() {
  if (!activeVideo.current) return;
  const video = activeVideo.current;
  activeVideo.current = null;
  video.pause();
  try {
    video.currentTime = 0;
  } catch {
    /* not loaded yet */
  }
  /* Both card families carry the marker that switches the cover for the video. */
  video.closest('[data-video], [data-preview]')?.classList.remove('is-previewing');
}

/**
 * A video that plays on hover and resets when the pointer leaves.
 *
 * On a touch device there is no hover, so tapping the card toggles playback and
 * the control stays operable from the keyboard too. Nothing autoplays on load,
 * and a video that cannot play in this browser says so rather than showing a
 * frozen frame with a play button on it.
 *
 * Sound: the card starts muted (browser autoplay policy) and carries its own
 * sound toggle. Flicking it on is a user gesture, so the browser allows audio
 * from that point on — including when the card replays.
 */
function HoverVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  /* Keep this card in step with the page-wide choice. */
  useEffect(() => {
    const onSoundChange = (enabled: boolean) => {
      setSoundOn(enabled);
      const video = videoRef.current;
      if (video) video.muted = !enabled;
    };
    soundListeners.add(onSoundChange);
    return () => {
      soundListeners.delete(onSoundChange);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const card = video?.closest('[data-video]') as HTMLElement | null;
    if (!video || !card) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');

    let pinned = false;

    const setPlayingState = (state: boolean) => {
      card.classList.toggle('is-previewing', state);
      setPlaying(state);
    };

    const play = () => {
      if (failed) return;
      /* One at a time: starting this one stops whichever was playing. */
      pauseActiveVideo();
      activeVideo.current = video;

      /* Apply the current sound choice. A hover-triggered play with the sound
         on may still be refused by the browser; if so the video keeps playing
         silently rather than failing. */
      video.muted = !soundPreference.enabled;
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => {
          video.muted = true;
          setSoundPreference(false);
        });
      }
      setPlayingState(true);
    };

    const stop = () => {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        /* not loaded yet */
      }
      setPlayingState(false);
      if (activeVideo.current === video) activeVideo.current = null;
    };

    const onPointerEnter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && !pinned) play();
    };
    const onPointerLeave = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && !pinned) stop();
    };

    const onClick = (event: MouseEvent) => {
      /* The sound button has its own handler — a click that started there must
         not also toggle playback. */
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('.vcard__sound')) return;

      /* Touch and keyboard have no hover, so a tap toggles. A tap is a user
         gesture, so unmuted playback is allowed here. */
      event.preventDefault();
      if (video.paused) {
        pinned = true;
        play();
      } else {
        pinned = false;
        stop();
      }
    };

    /* The sound toggle sits inside the card, so it listens on the button
       itself rather than on the card. */
    const onSoundClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const nowMuted = !video.muted;
      video.muted = nowMuted;
      setSoundPreference(!nowMuted);
      /* Turning the sound on should also start the video if it was paused. */
      if (!nowMuted && video.paused && !failed) {
        pinned = true;
        play();
      }
    };

    const soundButton = card.querySelector<HTMLButtonElement>('.vcard__sound');
    soundButton?.addEventListener('click', onSoundClick);

    const onError = () => {
      setFailed(true);
      stop();
    };

    video.addEventListener('error', onError);

    if (finePointer.matches) {
      card.addEventListener('pointerenter', onPointerEnter);
      card.addEventListener('pointerleave', onPointerLeave);
    }
    /* Touch and keyboard both go through a tap. */
    card.addEventListener('click', onClick);

    const onVisibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onMotionChange = () => {
      if (reduceMotion.matches) stop();
    };
    reduceMotion.addEventListener?.('change', onMotionChange);

    return () => {
      video.removeEventListener('error', onError);
      card.removeEventListener('pointerenter', onPointerEnter);
      card.removeEventListener('pointerleave', onPointerLeave);
      card.removeEventListener('click', onClick);
      card
        .querySelector<HTMLButtonElement>('.vcard__sound')
        ?.removeEventListener('click', onSoundClick);
      document.removeEventListener('visibilitychange', onVisibility);
      reduceMotion.removeEventListener?.('change', onMotionChange);
      if (activeVideo.current === video) activeVideo.current = null;
    };
  }, [failed]);

  return (
    <>
      <video
        className="vcard__video"
        ref={videoRef}
        data-preview-video
        /* Driven by state so React never re-asserts a stale mute value on the
           element after the visitor has changed it. */
        muted={!soundOn}
        loop
        playsInline
        preload="none"
        poster={poster}
        aria-hidden="true"
      >
        <source src={src} type={videoTypeFor(src)} />
      </video>

      {/* A file no browser here can play is reported, not hidden behind a
          play button that does nothing. */}
      {failed ? (
        <p className="vcard__unplayable">
          This video cannot be played in this browser. Use the cover image, or replace it with an MP4.
        </p>
      ) : null}

      <button
        className="preview-btn vcard__preview"
        type="button"
        aria-pressed={playing}
        aria-label={`${playing ? 'Pause' : 'Play'} ${label}`}
      >
        <svg className="icon icon--play" aria-hidden="true">
          <use href="#i-play" />
        </svg>
        <svg className="icon icon--pause" aria-hidden="true">
          <use href="#i-pause" />
        </svg>
      </button>

      {/* Sound. Videos start muted because browsers refuse to autoplay audio,
          so this is how a visitor turns the sound on. */}
      <button
        className={`vcard__sound${soundOn ? ' is-on' : ''}`}
        type="button"
        aria-pressed={soundOn}
        aria-label={`${soundOn ? 'Mute' : 'Unmute'} ${label}`}
      >
        <svg className="icon icon--muted" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
          <path d="m16 9 5 6m0-6-5 6" />
        </svg>
        <svg className="icon icon--sound" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
        </svg>
      </button>
    </>
  );
}

/** A best-effort `type` for a video source, from its extension. */
function videoTypeFor(src: string) {
  if (/\.webm$/i.test(src)) return 'video/webm';
  if (/\.(mov|m4v)$/i.test(src)) return 'video/mp4';
  return 'video/mp4';
}

/* ------------------------------------------------------- testimonial preview */

function InlinePreview({ src, poster, label }: { src: string; poster: string; label: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const [playing, setPlaying] = useState(false);
  /* A preview is silent by default: browsers refuse to autoplay audio without a
     user gesture, and a hover is not one. The choice follows the page-wide
     preference, so turning the sound on anywhere applies to every card. */
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const onSoundChange = (enabled: boolean) => {
      setSoundOn(enabled);
      const video = videoRef.current;
      if (video) video.muted = !enabled;
    };
    soundListeners.add(onSoundChange);
    return () => {
      soundListeners.delete(onSoundChange);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const toggle = toggleRef.current;
    const card = video?.closest('[data-preview]') as HTMLElement | null;
    if (!card || !video || !toggle) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');
    let pinned = false;

    const setState = (state: boolean) => {
      card.classList.toggle('is-previewing', state);
      toggle.setAttribute('aria-pressed', String(state));
      toggle.setAttribute(
        'aria-label',
        state ? `Pause the preview for ${label}` : `Play the preview for ${label}`
      );
      setPlaying(state);
    };

    const play = () => {
      /* One at a time across the whole page, exactly as the social cards do:
         starting this preview stops whatever was already playing. */
      pauseActiveVideo();
      activeVideo.current = video;
      video.muted = !soundPreference.enabled;
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => {
          /* The browser refused sound on this gesture; fall back to silent
             rather than leaving the card claiming to play. */
          video.muted = true;
          setSoundPreference(false);
          setState(false);
        });
      }
      setState(true);
    };

    const stop = () => {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        /* not loaded yet */
      }
      setState(false);
      if (activeVideo.current === video) activeVideo.current = null;
    };

    const onSoundClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const nowMuted = !video.muted;
      video.muted = nowMuted;
      setSoundPreference(!nowMuted);
      if (!nowMuted && video.paused) {
        pinned = true;
        play();
      }
    };

    const soundButton = card.querySelector<HTMLButtonElement>('.vcard__sound');
    soundButton?.addEventListener('click', onSoundClick);

    toggle.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (video.paused) {
        pinned = true;
        play();
      } else {
        pinned = false;
        stop();
      }
    });

    if (finePointer.matches) {
      card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && !pinned) play();
      });
      card.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse' && !pinned) stop();
      });
    }

    const onMotionChange = () => {
      if (reduceMotion.matches) stop();
    };
    reduceMotion.addEventListener?.('change', onMotionChange);

    const onVisibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      reduceMotion.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibility);
      card
        .querySelector<HTMLButtonElement>('.vcard__sound')
        ?.removeEventListener('click', onSoundClick);
      /* A card that scrolls out of view, or unmounts, must not keep playing. */
      if (activeVideo.current === video) {
        activeVideo.current = null;
        video.pause();
      }
    };
  }, [label]);

  return (
    <>
      <video
        className="vcard__video"
        ref={videoRef}
        data-preview-video
        muted={!soundOn}
        loop
        playsInline
        preload="none"
        poster={poster}
        aria-hidden="true"
      >
        <source src={src} type="video/mp4" />
      </video>
      <button
        className="preview-btn vcard__preview"
        type="button"
        ref={toggleRef}
        data-preview-toggle
        aria-pressed={playing}
        aria-label={`Play the preview for ${label}`}
      >
        <svg className="icon icon--play" aria-hidden="true">
          <use href="#i-play" />
        </svg>
        <svg className="icon icon--pause" aria-hidden="true">
          <use href="#i-pause" />
        </svg>
      </button>

      {/* Sound. A preview starts muted because browsers refuse to autoplay
          audio, so this is how a visitor asks for it. */}
      <button
        className={`vcard__sound${soundOn ? ' is-on' : ''}`}
        type="button"
        aria-pressed={soundOn}
        aria-label={`${soundOn ? 'Mute' : 'Unmute'} ${label}`}
      >
        <svg className="icon icon--muted" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
          <path d="m16 9 5 6m0-6-5 6" />
        </svg>
        <svg className="icon icon--sound" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
        </svg>
      </button>
    </>
  );
}

/* ------------------------------------------------------------- video modal */

function VideoModal({ item, onClose }: { item: AnyItem | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    else if (!item && dialog.open) dialog.close();
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const platform = (item as SocialPost).platform || 'instagram';
    const embed = deriveEmbed(item);
    const body = bodyRef.current;
    const label = labelRef.current;
    if (!body) return;

    if (label) label.textContent = `${platformLabel(platform)} / ${(item as SocialPost).index || ''}`;

    if (embed?.kind === 'youtube') {
      body.innerHTML = `<iframe src="${escapeHtml(embed.src)}" title="${escapeHtml(titleOf(item))}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>`;
    } else if (embed?.kind === 'instagram') {
      body.innerHTML = `<div class="ig-embed"><iframe src="${escapeHtml(embed.src)}" title="${escapeHtml(titleOf(item))}" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    } else if (embed?.kind === 'link') {
      body.innerHTML = `<div class="video-fallback"><p>This video lives on ${platformLabel(platform)}.</p><p><a href="${escapeHtml(embed.src)}" target="_blank" rel="noopener">Open ${escapeHtml(titleOf(item))} ↗</a></p></div>`;
    } else {
      body.innerHTML = '';
    }
  }, [item]);

  return (
    <dialog
      className="modal modal--video"
      ref={dialogRef}
      aria-labelledby="video-modal-title"
      onClose={onClose}
      onClick={event => {
        if (event.target === dialogRef.current) {
          dialogRef.current?.close();
          onClose();
        }
      }}
    >
      <div className="modal__bar">
        <p className="modal__label" id="video-modal-title" ref={labelRef}>
          Video
        </p>
        <button
          className="modal__close"
          type="button"
          onClick={() => {
            dialogRef.current?.close();
            onClose();
          }}
          aria-label="Close video"
        >
          <svg className="icon" aria-hidden="true">
            <use href="#i-close" />
          </svg>
        </button>
      </div>
      <div className="modal__video" ref={bodyRef} />
    </dialog>
  );
}

/* Entity references are assembled from char codes so the mapping stays
   explicit in the source and never gets mangled by an editor. */
const AMP = String.fromCharCode(38) + 'amp;';
const LT = String.fromCharCode(38) + 'lt;';
const GT = String.fromCharCode(38) + 'gt;';

const HTML_ESCAPES: Record<string, string> = {
  '&': AMP,
  '<': LT,
  '>': GT,
  '"': String.fromCharCode(38) + '#34;',
  "'": String.fromCharCode(38) + '#39;'
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
