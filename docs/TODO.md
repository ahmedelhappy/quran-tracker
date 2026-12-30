# To-do

The owner's running list after the audit fixes (docs/AUDIT_2026-10.md). Tick items
off and add new ones here; the full reasoning is in each phase's row of
docs/IMPROVEMENT_PLAN.md.

_Last updated: 2026-12-30_

## 1. Merge
- [ ] Review and merge the UI/UX overhaul, `ui/ux-overhaul` → `main` ("Create a merge commit").
      It was cut from `ui/declutter-review`, so it already holds that pull request: close that
      one instead of merging both. Pushing to `main` deploys.
- [ ] Then review and merge the refactor, `refactor/code-quality` → `main` ("Create a merge
      commit"). It is built on the UI/UX overhaul, so merge that one first.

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
- [ ] Streak badges: they are worked out from the streak of today, so a 30-day badge is gone
      the day the streak breaks. Keeping it needs a longest-streak field on the server
- [ ] "Try the demo account" on the login page signs in to the shared demo account (with M-07
      above): keep the button, or take it out together with the account
- [ ] Remove the unused `PUT /api/progress/memorized` after one release
- [ ] Protect `main` on GitHub (require a pull request and green checks): today a direct push
      deploys
- [ ] Turn on Dependabot security updates on GitHub (off today): a package with a known hole then
      gets a pull request with the fix
- [ ] Where a Juz begins: the app counts 20 pages to a Juz, so its menu opens Juz 7 on page 122
      and Juz 11 on page 202, while their first verses are on the last lines of the pages before
      (121 and 201). Keep the printed convention, or open the page the first verse is on
- [ ] The week view names a whole page on a day when only the rest of it is due

## 5. Next code work
- [ ] Memoised page card in the Library (faster page turns and verse selection)
- [ ] Move the rate limiters to Mongo or Redis before running a second server instance
- [ ] Types, a folder at a time: JSDoc read by TypeScript first, starting with `utils/` and
      `services/` on both sides, where the rules are

## Planned features
- [ ] **Bookmark from the page ribbon** — design agreed 2026-11-07, branch `feat/ribbon-bookmarks`;
      full design and decisions in [features/ribbon-bookmarks.md](features/ribbon-bookmarks.md).
      The reader around it has changed since: the page's own line is
      `reader/PageHead.jsx` and `PageFoot.jsx`, the list is `reader/panel/Bookmarks.jsx` (in the
      side panel, and in the "Go to" sheet on phones), and removing already has Undo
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
- [ ] Feature ideas from the review (§4): "continue where I left off" on the Dashboard,
      PWA install, a daily reminder, Easy/OK/Hard on review cards, a weekly summary

## Done
- [x] Code quality (`refactor/code-quality`, 2026-12-30): the reader's 3,400-line component and
      the 1,300-line progress controller taken apart, layers and sizes held by the lint on both
      sides, 22 bugs fixed on the way. It closes the remaining Library extractions
- [x] UI/UX overhaul (`ui/ux-overhaul`, 2026-12-29): every screen measured, redone and measured
      again, phone first; findings, fixes and results in
      [UI_UX_AUDIT_2026-12.md](UI_UX_AUDIT_2026-12.md). It closes the layout proposals of
      [UI_UX_REVIEW.md](UI_UX_REVIEW.md), the phone view, colour contrast (M-11) and the split of
      Settings.jsx
- [x] UI design review + declutter into hints, CI actions on Node 24 (`ui/declutter-review`, 2026-11-29)
- [x] Audit fixes Phases 1–12, logged in docs/IMPROVEMENT_PLAN.md (2026-11-05), merged as pull
      request #1 (2026-11-24)
