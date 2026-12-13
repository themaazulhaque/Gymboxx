# Keyword → Page Mapping — GYMBOXX Reloaded

Mapping date: 2026-12-13 · Based on `KEYWORD_RESEARCH.md` and the audited route
list. One primary search intent per page; no two pages target the same intent.

| Page (canonical) | Primary intent | Primary keyword | Secondary keywords | Title in use |
| --- | --- | --- | --- | --- |
| `/` | Local / commercial | gym in Okhla | gym in New Delhi, fitness centre in Okhla, personal training, strength training, GYMBOXX Reloaded | GYMBOXX Reloaded — Premium Gym in Okhla |
| `/about` | Informational / brand | GYMBOXX Reloaded gym | gym Okhla, New Delhi gym, training philosophy | About the Gym — Okhla, New Delhi — GYMBOXX Reloaded |
| `/memberships` | Commercial | gym membership plans | gym membership fees, join a gym, membership Okhla | Membership Plans — Gym in Okhla, New Delhi — GYMBOXX Reloaded |

## Not mapped (deliberately)

| Route | Reason |
| --- | --- |
| `/offline` | PWA fallback, `noindex` |
| `/admin/*` | private, `noindex` |
| `/api/*`, `/socket.io/*` | not pages |
| Anchor sections (`/#gallery`, `/#trainers`, …) | same document as `/`; targeting them separately would duplicate the home page |
| Informational keyword cluster | no page exists yet; a content project, not a technical-SEO target |

## Anti-cannibalization rules

1. "gym in Okhla" belongs to `/` only. `/about` and `/memberships` use locality
   words as secondary support, never as their own primary target.
2. "membership" belongs to `/memberships`. The home page mentions memberships
   through its own section copy and links to `/memberships` with that anchor
   text, which is the correct internal-link signal.
3. No new URL has been created for SEO. Existing routes and links are untouched.

## Internal linking (existing structure, verified)

- Header/footer navigate to `/`, `/about`, `/memberships` and in-page anchors.
- Home links to `/memberships` from the membership and join sections.
- `/about` links back to `/` and `/memberships`.
- Every public link is relative (`/about`, `/memberships`) — no hardcoded host,
  so preview and production deployments link identically.