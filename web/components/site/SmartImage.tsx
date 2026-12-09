'use client';

import { useEffect, useState } from 'react';

type SmartImageProps = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  className?: string;
  /** Rendered inside the fallback block so it matches the surrounding design. */
  tone?: 'light' | 'dark';
};

/**
 * An image that degrades gracefully.
 *
 * If the file is missing or fails to decode, the broken-image glyph is
 * replaced by a labelled placeholder block — the section keeps its shape and
 * the page never shows a torn image icon.
 */
export default function SmartImage({
  src,
  alt,
  width,
  height,
  loading = 'lazy',
  decoding = 'async',
  className,
  tone = 'light'
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  // A new src deserves a fresh attempt.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src) {
    return <Fallback alt={alt} tone={tone} />;
  }

  if (failed) {
    return <Fallback alt={alt} tone={tone} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- the design system relies on plain <img> for object-fit and parallax transforms
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

function Fallback({ alt, tone }: { alt: string; tone: 'light' | 'dark' }) {
  return (
    <span
      className={`media-fallback${tone === 'dark' ? ' media-fallback--dark' : ''}`}
      role="img"
      aria-label={alt ? `${alt} — image unavailable` : 'Image unavailable'}
    >
      <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
        <path d="M4 5h16v14H4zM4 15l4-4 3 3 3-4 6 6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
      <span className="media-fallback__label">Image unavailable</span>
    </span>
  );
}
