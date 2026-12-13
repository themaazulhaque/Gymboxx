# Post-Deployment SEO Plan — GYMBOXX Reloaded

This task is a technical foundation, **not a live SEO campaign**. Nothing below
has been done, and no claim of indexing, ranking, traffic or impression
improvement is made or implied: the site is not deployed, and no search-engine
account has been touched.

Sequence: verify → submit → measure → improve. Each step has an owner and an
exit condition.

---

## Phase 1 — Verify (day 0, after deploy)

Follow `DEPLOYMENT_SEO_CHECKLIST.md` in full. Exit condition: canonical, robots,
sitemap, JSON-LD and OG card all verified on the live HTTPS origin.

## Phase 2 — Discovery files and consoles (week 1)

1. **Google Search Console** — add the property (domain or URL-prefix), verify
   ownership. Requires account access; **not done here**.
2. Submit `https://<site>/sitemap.xml` in GSC → Sitemaps.
3. Use **URL Inspection → Request indexing** for `/`, `/about`, `/memberships`
   only after the sitemap is accepted.
4. **Bing Webmaster Tools** — add the site (can import from GSC), submit the same
   sitemap.
5. Confirm robots.txt is reachable **without** authentication and returns 200.

## Phase 3 — Measure (weeks 2–6)

| Metric | Where | Action |
| --- | --- | --- |
| Pages indexed | GSC → Pages | expect the three public URLs; investigate anything unexpected |
| Crawl errors / 404s | GSC → Pages | fix real broken links only |
| Queries with impressions | GSC → Performance → Queries | update `KEYWORD_RESEARCH.md` with **real** numbers and date them |
| Queries with clicks | same | compare against the mapped intents in `KEYWORD_MAPPING.md` |
| Positions per page | GSC → Performance → Pages | record, do not react to single-day noise |
| Core Web Vitals | GSC → Core Web Vitals / PageSpeed Insights | address real field data, not lab guesses |
| Rich-result status | GSC → Enhancements | confirm the gym markup is recognised |

Rules: no metric is written into the repo until it comes from a tool, and every
figure is dated. Nothing is claimed from a single day of data.

## Phase 4 — Improve (after 4–6 weeks of data)

1. Re-cut `KEYWORD_RESEARCH.md` with verified demand: keep keywords that earn
   impressions, retire those that never do, add long-tails that actually appear
   in the Queries report.
2. Titles/descriptions are the first lever: rewrite only where GSC shows low CTR
   against a real impression base.
3. Content gaps (the informational cluster in `KEYWORD_RESEARCH.md`) are a
   content project with the business owner — never auto-generated.
4. Local SEO: complete the Google Business Profile, keep NAP identical to the
   structured data, and only then consider `openingHoursSpecification`/`geo` in
   `STRUCTURED_DATA.md`.
5. If the business starts publishing approved reviews publicly, revisit
   `Review`/`AggregateRating` — only with genuine, on-page reviews.

## Phase 5 — Ongoing hygiene

- Keep `SITE_URL` and the production origin in sync with any domain change;
  canonical, robots, sitemap and JSON-LD all follow it automatically.
- Re-check `/robots.txt` and `/sitemap.xml` after any route is added: a new
  public page must be added to `app/sitemap.ts` and must never be a thin/duplicate
  variant of an existing intent.
- Preview deployments stay `noindex`; never index a preview host.
- Never add hidden text, fake reviews, doorway pages or scraped content.