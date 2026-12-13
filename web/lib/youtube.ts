/* --------------------------------------------------------------------------
   YouTube video links

   Accepts the public shapes a person can paste from YouTube's share button:

     https://www.youtube.com/watch?v=VIDEO_ID      (watch page, extra params ok)
     https://youtu.be/VIDEO_ID                      (short share link)
     https://www.youtube.com/embed/VIDEO_ID         (embed link)
     https://www.youtube.com/shorts/VIDEO_ID        (Shorts link)
     https://www.youtube.com/live/VIDEO_ID          (live link)
     https://www.youtube-nocookie.com/embed/VIDEO_ID

   Only a plain video id is ever extracted — what gets rendered is re-built as
   a `youtube-nocookie.com/embed/<id>` URL, so nothing arbitrary can be
   pointed at an embed. Mirrors the server-side rule.
   -------------------------------------------------------------------------- */

/** YouTube's video ids are short tokens of letters, digits, `_` and `-`. */
const VIDEO_ID = /^[\w-]{6,}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com'
]);

/** Returns the video id for a public YouTube video URL, or `null`. */
export function youtubeVideoId(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const raw = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  /* youtu.be/<id> */
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const id = parsed.pathname.replace(/^\//, '').split('/')[0];
    return VIDEO_ID.test(id) ? id : null;
  }

  if (!YOUTUBE_HOSTS.has(host)) return null;

  /* youtube.com/watch?v=<id> — `v` may sit anywhere in the query. */
  if (parsed.pathname === '/watch') {
    const id = parsed.searchParams.get('v') || '';
    return VIDEO_ID.test(id) ? id : null;
  }

  /* youtube.com/embed/<id>, /shorts/<id>, /live/<id>, /v/<id> */
  const match = parsed.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,})/);
  if (match) return match[1];

  return null;
}

/** True when the value is a public YouTube video link. */
export function isYouTubeUrl(value: string | null | undefined): boolean {
  return youtubeVideoId(value) !== null;
}

/** A `youtube-nocookie.com` embed URL for a pasted link, or `''`. */
export function youtubeEmbedSrc(url: string | null | undefined, params = 'rel=0'): string {
  const id = youtubeVideoId(url);
  if (!id) return '';
  return `https://www.youtube-nocookie.com/embed/${id}?${params}`;
}

/** A small thumbnail YouTube always generates for a video. */
export function youtubeThumbnail(url: string | null | undefined): string {
  const id = youtubeVideoId(url);
  if (!id) return '';
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/**
 * The cover sizes YouTube generates for a video, best first.
 *
 * `maxresdefault` is the sharpest, but it only exists for uploads made in HD;
 * for everything else YouTube answers with a 120×90 grey placeholder instead
 * of a 404, so callers should also check `naturalWidth` while stepping down.
 * `hqdefault` always exists.
 */
export function youtubeThumbnails(url: string | null | undefined): string[] {
  const id = youtubeVideoId(url);
  if (!id) return [];
  return [
    `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${id}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  ];
}
