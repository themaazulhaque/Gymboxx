/* ==========================================================================
   SVG sprite — the icon set used across the site.

   Rendered once in the layout so every `<use href="#i-…">` reference resolves.
   ========================================================================== */

export default function Sprite() {
  return (
    <svg className="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <symbol id="i-arrow" viewBox="0 0 24 24">
        <path d="M7 17 17 7M9 7h8v8" />
      </symbol>
      <symbol id="i-arrow-left" viewBox="0 0 24 24">
        <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
      </symbol>
      <symbol id="i-arrow-right" viewBox="0 0 24 24">
        <path d="M5 12h14m0 0-6-6m6 6-6 6" />
      </symbol>
      <symbol id="i-arrow-down" viewBox="0 0 24 24">
        <path d="M12 4v16m0 0-6-6m6 6 6-6" />
      </symbol>
      <symbol id="i-arrow-up" viewBox="0 0 24 24">
        <path d="M12 20V4m0 0-6 6m6-6 6 6" />
      </symbol>
      <symbol id="i-pause" viewBox="0 0 24 24">
        <path d="M9 6v12M15 6v12" />
      </symbol>
      <symbol id="i-play" viewBox="0 0 24 24">
        <path d="m9 6 9 6-9 6V6Z" />
      </symbol>
      <symbol id="i-plus" viewBox="0 0 24 24">
        <path d="M12 5v14M5 12h14" />
      </symbol>
      <symbol id="i-close" viewBox="0 0 24 24">
        <path d="m6 6 12 12M18 6 6 18" />
      </symbol>
      <symbol id="i-expand" viewBox="0 0 24 24">
        <path d="M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4" />
      </symbol>
      <symbol id="i-pin" viewBox="0 0 24 24">
        <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" />
        <circle cx="12" cy="10" r="2.4" />
      </symbol>
      <symbol id="i-star" viewBox="0 0 24 24">
        <path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9 2.9-6Z" />
      </symbol>
      <symbol id="i-instagram" viewBox="0 0 24 24">
        <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle className="fill" cx="17.2" cy="6.9" r="1.1" />
      </symbol>
      <symbol id="i-youtube" viewBox="0 0 24 24">
        <rect x="2.4" y="5.6" width="19.2" height="12.8" rx="4" />
        <path className="fill" d="m10.4 9.4 5.2 2.6-5.2 2.6V9.4Z" />
      </symbol>
      <symbol id="i-asterisk" viewBox="0 0 24 24">
        <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" />
      </symbol>
    </svg>
  );
}
