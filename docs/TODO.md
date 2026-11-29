# To-do

The owner's running list after the audit fixes (docs/AUDIT_2026-10.md). Tick items
off and add new ones here; the full reasoning is in each phase's row of
docs/IMPROVEMENT_PLAN.md.

_Last updated: 2026-11-29_

## 1. Merge
- [ ] Review the Phase 7–12 commits on `audit-fixes` (Phases 1–6 are already on `main`)
- [ ] Open one pull request `audit-fixes` → `main`; on a conflict over
      `docs/PROJECT_FACTS.md`, keep `main`'s deletion
- [ ] Watch CI: it is the first WebKit e2e run since Phase 9

## 2. Before deploying
- [ ] Back up the Atlas database
- [ ] Check production for duplicate drawings before the `one_drawing_per_page` index builds:
      `db.annotations.aggregate([{$match:{kind:'drawing'}},{$group:{_id:{u:'$userId',p:'$pageNumber'},n:{$sum:1}}},{$match:{n:{$gt:1}}}])`
- [ ] `cd server && node scripts/cleanupOrphans.js --uri "<atlas-uri>"`, read the counts, then again with `--apply`
- [ ] `node scripts/cleanupInvalidPages.js --uri "<atlas-uri>"`, read the counts, then again with `--apply`
- [ ] Deploy the server first, then the client

## 3. Settings to confirm
- [ ] Render: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (https client origin), `GROQ_API_KEY`
- [ ] Render: check that `TRUST_PROXY` makes `req.ip` the real client address
- [ ] Vercel: `VITE_API_URL` is set (the build fails without it)
- [ ] Vercel: `VITE_SITE_URL` only if the site gets its own domain
- [ ] CSP in `client/vercel.json`: confirm the API host, add a report-to endpoint, watch, then enforce

## 4. Decisions only the owner can make
- [ ] Groq Zero Data Retention (recommended: turn it on)
- [ ] Contact address instead of the personal Gmail in Footer.jsx and About.jsx (L-16)
- [ ] Age policy (recommended: 18+; Groq's terms require it)
- [ ] Fill the legal placeholders in `docs/legal/` (operator, governing law, regions, retention)
- [ ] Publish the privacy policy and terms; add footer links
- [ ] Email provider for password reset (recommended: Resend or Postmark)
- [ ] Licensing review (H-04): repository visibility, fonts, permission emails, LICENSE
- [ ] Demo account policy (M-07)
- [ ] Sentry DSN, wired into `client/src/utils/reportError.js`
- [ ] Render cold starts (recommended: a paid instance or a keep-warm ping)
- [ ] Colour contrast (M-11): measured replacements for the five failing colours are in
      [UI_UX_REVIEW.md §2.3](UI_UX_REVIEW.md); one "yes" and they become CSS tokens
- [ ] Remove the unused `PUT /api/progress/memorized` after one release

## 5. Next code work
- [ ] Memoised page card in the Library (faster page turns and verse selection)
- [ ] Remaining Library extractions: useRecitation, useAnnotateMode, LibrarySidebar
- [ ] Split Settings.jsx into sections
- [ ] Move the rate limiters to Mongo or Redis before running a second server instance

## Planned features
- [ ] **Bookmark from the page ribbon** — design agreed 2026-11-07, branch `feat/ribbon-bookmarks`;
      full design and decisions in [features/ribbon-bookmarks.md](features/ribbon-bookmarks.md)
  - Outline ribbon on every page header, filled when the page holds a bookmark
  - A tap always opens a small, icon-led menu (bottom sheet on phones): this page's
    bookmarks (click the name to rename, bin removes with Undo), the other bookmarks to
    move here (top one first), a field to add a new one (name optional); tooltips, not text
  - Sidebar list as on `main`: click a bookmark to go to its page; a pencil renames it
  - Later, maybe: a quicker way to move the main bookmark (one tap / a second button)
  - Reorder the bookmarks list by dragging a grip, kept inside the list (tooltip on hover; Alt+↑/↓)
  - Server: a saved order for bookmarks (an `order` field and a reorder endpoint)
  - Toasts in the top bar, never over the page

## Future
- [ ] Rework the UI/UX as a whole: less text on screen, calmer layouts — review done
      ([UI_UX_REVIEW.md](UI_UX_REVIEW.md), mockups in
      [features/ui-review-mockups.html](features/ui-review-mockups.html)); the explanations
      already moved into hints (`ui/declutter-review`). Layout proposals, in order:
  - [ ] Phone reader: the mushaf first, a compact page bar, tools in a bottom sheet, a slim
        docked player that never covers the page (mockup B)
  - [ ] Dashboard: one summary strip instead of the greeting card + three stat cards; check
        buttons on review cards and one "Mark all reviewed"; timer and to-do under the plan
        (mockup A)
  - [ ] Settings: rename the second "Display name" to "Public name"; merge Theme + Help into
        Preferences; segmented controls on one row each (mockup C)
  - [ ] Progress: one edit button (drop "Edit in Settings"); a 12-week heatmap; no "0%" on
        empty juz tiles; the chart only after two days of data
  - [ ] Landing: say "Arabic & English / light & dark" once; two hero buttons; reword the
        "spaced repetition algorithms… 92%" claim; fix or remove the dead Privacy/Terms links
  - [ ] Phone chrome: a backdrop behind the menu drawer; the chat bubble out of the reader and
        clear of content; safe-area insets for the bubble and the audio dock
  - [ ] Type scale and sentence-case labels instead of wide-tracked UPPERCASE (§2.1)
- [ ] Design and test the phone view and its UX properly (barely tried so far) — findings in
      [UI_UX_REVIEW.md §5](UI_UX_REVIEW.md)
- [ ] Feature ideas from the review (§4): "continue where I left off" on the Dashboard,
      PWA install, a daily reminder, Easy/OK/Hard on review cards, a weekly summary

## Done
- [x] UI design review + declutter into hints, CI actions on Node 24 (`ui/declutter-review`, 2026-11-29)
- [x] Audit fixes Phases 1–12, logged in docs/IMPROVEMENT_PLAN.md (2026-11-05)
