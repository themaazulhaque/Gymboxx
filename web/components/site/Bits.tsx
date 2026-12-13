import type { ReactNode } from 'react';

/** The repeated section header used across the site. */
export function SectionHead({
  label,
  note,
  labelId
}: {
  label: string;
  note: string;
  labelId?: string;
}) {
  return (
    <div className="sec-head">
      <p className="label" id={labelId}>
        <span className="dot" />
        {label}
      </p>
      <p className="sec-head__note">{note}</p>
    </div>
  );
}

/**
 * A two or three line heading where one line is set in the serif italic.
 * `italicLine` is the zero-based index of that line.
 *
 * `as` picks the heading level. Styling is class-driven (`.h2`, `.h2--xl`), so
 * the level is free to change without altering the page's appearance — used
 * where a page needs its single H1.
 */
export function SplitHeading({
  lines,
  italicLine = 0,
  className = 'h2',
  id,
  reveal = true,
  as: Heading = 'h2'
}: {
  lines: string[];
  italicLine?: number;
  className?: string;
  id?: string;
  reveal?: boolean;
  as?: 'h1' | 'h2' | 'h3';
}) {
  return (
    <Heading className={className} id={id} {...(reveal ? { 'data-reveal': '' } : {})}>
      {lines.map((line, index) => (
        <span key={`${line}-${index}`}>
          {index === italicLine ? <em>{line}</em> : line}
          {index < lines.length - 1 ? <br /> : null}
        </span>
      ))}
    </Heading>
  );
}

/** A labelled media frame with the numbered tag used through the site. */
export function MediaFigure({
  children,
  number,
  label,
  className = 'intro__media',
  delay,
  badge
}: {
  children: ReactNode;
  number: string;
  label: string;
  className?: string;
  delay?: number;
  badge?: string;
}) {
  return (
    <figure className={className} data-reveal {...(delay ? { style: { '--d': delay } as React.CSSProperties } : {})}>
      <div className="media" data-parallax>
        {children}
      </div>
      <span className="media-tag">
        <span>{number}</span>
        {label}
      </span>
      {badge ? <span className="training__badge">{badge}</span> : null}
    </figure>
  );
}
