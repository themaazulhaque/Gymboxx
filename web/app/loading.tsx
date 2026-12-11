/* Instant loading state for the public routes. Every public page is
   force-dynamic, so the first paint can wait on the API — this keeps the
   visitor on the designed surface instead of a blank screen. */
export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '60vh',
        display: 'grid',
        placeItems: 'center',
        alignContent: 'center',
        gap: '14px',
        padding: '96px 20px',
        fontFamily: 'var(--mono)',
        fontSize: '11px',
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        color: 'var(--muted-dark)'
      }}
    >
      <span
        aria-hidden="true"
        style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--lime)' }}
      />
      Loading the site…
    </div>
  );
}
