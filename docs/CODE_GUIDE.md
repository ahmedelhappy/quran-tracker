# Code Guide — A Plain-Language Walkthrough

**Who this is for:** you, the developer — originally written for the graduation defense
(now passed ✅), this guide's job today is different: it's your **study companion for
learning full-stack development through this codebase**, and later, interview prep. It
assumes JavaScript basics and explains *how the whole thing fits together* and *why* it
was built this way.

Start with [§0 — How to study this codebase](#0-how-to-study-this-codebase-a-5-day-path)
if you're here to learn.

This is a study guide, not marketing. Where something is an approximation or a known
trade-off, it says so honestly — those are exactly the places interviewers (and
professors) probe.

Paths are written relative to this file (it lives in `docs/`), so the links are
clickable. Frontend code is under [`../client/src/`](../client/src/), backend under
[`../server/`](../server/).

For the formal requirement-to-code mapping (FR/NFR table), see
[FEATURES.md](FEATURES.md). This guide is the *narrative* companion to that table.

---

## Table of contents

0. [How to study this codebase (a 5-day path)](#0-how-to-study-this-codebase-a-5-day-path)
1. [The big picture: how the pieces talk](#1-the-big-picture-how-the-pieces-talk)
2. [The data models](#2-the-data-models)
3. [Authentication, end to end](#3-authentication-end-to-end)
4. [The core: how the daily plan is built](#4-the-core-how-the-daily-plan-is-built)
5. [Frontend structure](#5-frontend-structure)
6. [The Library reader](#6-the-library-reader)
7. [Onboarding & in-app guidance](#7-onboarding--in-app-guidance)
8. [The Progress and Settings pages](#8-the-progress-and-settings-pages)
9. [External integrations: Quran content & the AI assistant](#9-external-integrations)
10. [Likely professor questions & answers](#10-likely-professor-questions--answers)
11. [Glossary](#11-glossary)

---

## 0. How to study this codebase (a 5-day path)

You know ~70% of React frontend and have backend clues; the goal is a working high-level
mental model of a real MERN app in under a week, as the launchpad for a full-stack learning
track. This codebase is a genuinely good syllabus: it has auth, a non-trivial scheduling
algorithm, indexes, tests, i18n/RTL, and external API integration — all small enough to
actually read.

**Method (matters more than the schedule):**
- **Predict, then verify.** Before opening a file, write one sentence guessing what it does
  and how. Being wrong is the useful part.
- **Read tests as documentation.** `server/tests/*.test.js` shows exactly how every endpoint
  is *supposed* to behave — often clearer than the controller itself. Run `npm test` early.
  The client has its own: Vitest + React Testing Library next to the code
  (`client/src/**/*.test.js(x)`, `npm test` in `client/`) and Playwright flows that drive
  the production build against the real API on an in-memory database (`client/e2e/`,
  `npm run test:e2e`). CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs all
  of them, plus lint and a build, on every push and pull request to `main`.
- **Replay history.** `git log --oneline` is the project's story. Pick a feature commit and
  read its diff — you'll see how a feature actually lands across files.
- **AI as explainer, not writer.** During the study week, ask AI to explain code you've
  already tried to read — don't let it write anything. The point is building your model.
- Keep a `questions.md` scratch file; most questions answer themselves by day 3 — the rest
  are gold.

**Day 1 — Run it, then trace ONE request end-to-end.** Start both apps (`server`: `npm run
dev`, `client`: `npm run dev`). Then trace *login* through every layer, in this order:
[Login.jsx](../client/src/pages/Login.jsx) → [useSession.js](../client/src/hooks/auth/useSession.js)
→ [api.js](../client/src/services/api.js) (interceptor) → [authRoutes.js](../server/routes/authRoutes.js)
→ [authController.js](../server/controllers/authController.js) → [User.js](../server/models/User.js)
(hash hook) → back. Watch the request in DevTools' Network tab. If you can narrate this
round-trip cold, you understand "full stack" as an architecture.

**Day 2 — Backend day.** Read the six data models (§2), then [middleware/auth.js](../server/middleware/auth.js),
then follow `GET /api/progress/today` down through the layers with §4 of this guide open
beside it: [progressController.js](../server/controllers/progressController.js) (one line),
[services/today.js](../server/services/today.js) (gathers and labels) and
[services/dayPlan.js](../server/services/dayPlan.js) (the rules). `planToday` in the last one
is the most valuable read in the repo.
Then read `server/tests/progress.test.js` and run the suite. Finish by breaking something on
purpose (rename a field, watch which test fails) — nothing teaches structure faster.

**Day 3 — React day.** [main.jsx](../client/src/main.jsx) → [App.jsx](../client/src/App.jsx)
(providers + routes) → the four contexts (§5) → one simple page ([Progress.jsx](../client/src/pages/Progress.jsx))
→ then [Dashboard.jsx](../client/src/pages/Dashboard.jsx) with its hooks in
[hooks/dashboard/](../client/src/hooks/dashboard/) (the canonical fetch→state→render page,
§5). Exercise: find one real usage each of `useState`, `useEffect`, `useMemo`, `useCallback`,
`useRef` in the codebase and explain to yourself why *that* hook and not another.

**Day 4 — The reader + the presentation layer.** [Library.jsx](../client/src/pages/Library.jsx)
is only the layout. Start from [useReader.js](../client/src/hooks/reader/useReader.js), which
puts the reader's hooks together, and follow the ones that interest you; then
[services/mushaf/](../client/src/services/mushaf/) and
[components/mushaf/](../client/src/components/mushaf/) for the printed page (§6). It was one
file of 5,000 lines until December 2026: the IMPROVEMENT_PLAN progress log says how it came
apart, and `git log --oneline -- client/src/pages/Library.jsx` shows it. Then skim
[i18n.js](../client/src/i18n.js) + a locale file, and the Tailwind setup in
[index.css](../client/src/index.css).

**Day 5 — Prove it.** Build one tiny feature end-to-end *yourself* (AI allowed only for
explanations): e.g. bookmark colors, or a `GET /api/progress/reviewed-this-week` endpoint +
a small stat card. Touch model → route → controller → test → api.js → component. Write at
least one backend test for it. If this takes you a full day, that's normal and it's the
single highest-value day of the five.

After that, continue improving the app via [IMPROVEMENT_PLAN.md](IMPROVEMENT_PLAN.md) — each
stage you review and accept is itself a lesson.

---

## 1. The big picture: how the pieces talk

The app is **two independent Node programs** in one repository:

- **`client/`** — a React 19 single-page app, built/served by Vite, styled with Tailwind.
  It runs in the user's browser.
- **`server/`** — an Express 5 REST API backed by MongoDB (via the Mongoose library).
  It runs on a server.

They never share memory or code. They talk **only** over HTTP, exchanging JSON. That
separation is the single most important architectural fact to be able to state.

```
   BROWSER (the user's machine)                      SERVER (Node process)
 ┌───────────────────────────────┐                ┌──────────────────────────────┐
 │  React app (client/)          │                │  Express API (server/)       │
 │                               │   HTTP + JSON  │                              │
 │  Pages (Dashboard, Progress…) │  ───────────▶  │  Routes  →  Controllers      │
 │      │                        │   GET/POST/…   │     │            │           │
 │      ▼                        │                │     ▼            ▼           │
 │  services/api.js (axios)      │  ◀───────────  │  middleware     Services     │
 │  attaches "Bearer <token>"    │   JSON reply   │  (auth, etc.)      │ Mongoose│
 └───────────────────────────────┘                └────────────────────┼─────────┘
                                                                        ▼
                                                              ┌──────────────────┐
                                                              │  MongoDB Atlas   │
                                                              │  (cloud database)│
                                                              │  users,          │
                                                              │  userprogresses, │
                                                              │  bookmarks,      │
                                                              │  annotations,    │
                                                              │  todos,          │
                                                              │  quranmetadatas  │
                                                              └──────────────────┘
```

**Where each piece lives:**

| Concern | File | What it does |
|---|---|---|
| Server bootstrap | [../server/server.js](../server/server.js) | Refuses to start without `MONGODB_URI` and `JWT_SECRET`, connects to MongoDB, then listens on `PORT` (default 5000). On SIGTERM/SIGINT [utils/shutdown.js](../server/utils/shutdown.js) stops taking connections, lets in-flight requests finish and closes Mongo (Render sends SIGTERM on every deploy). |
| Express app config | [../server/app.js](../server/app.js) | Wires up middleware (an error-code guard, request logging, CORS, JSON parsing, `helmet`, `compression`, trust proxy, a general `/api` rate limiter) and mounts the seven route groups. Kept separate from `server.js` so tests can import the app without opening a real DB connection or a network port. |
| Route groups | [../server/routes/](../server/routes/) | `/api/auth`, `/api/progress`, `/api/bookmarks`, `/api/annotations`, `/api/todos`, `/api/leaderboard`, `/api/chat`. |
| Endpoints | [../server/controllers/](../server/controllers/) | Thin: each reads the request, calls a service and answers. `handle()` ([../server/middleware/handle.js](../server/middleware/handle.js)) wraps them all, so none has a `try/catch` of its own. |
| Rules | [../server/services/](../server/services/) | The actual work: the day's plan, completions, streaks, onboarding, annotations, the leaderboard. |
| Small tools | [../server/utils/](../server/utils/) | Dates, settings, page numbers, segments: mostly plain functions with no database in them. |
| Data shapes | [../server/models/](../server/models/) | Mongoose schemas: `User`, `UserProgress`, `Bookmark`, `Annotation`, `Todo`, `QuranMetadata`. |
| Errors | [../server/middleware/errorCode.js](../server/middleware/errorCode.js), [../server/utils/errorResponse.js](../server/utils/errorResponse.js) | Every error reply carries a stable `code` (`INVALID_REQUEST`, `RATE_LIMITED`, `CONFIRM_REMOVAL`, …) that the client turns into a sentence ([apiError.js](../client/src/utils/apiError.js)). `logError` keeps refused values out of the host's logs. |
| Frontend HTTP layer | [../client/src/services/api.js](../client/src/services/api.js) | One axios instance that every page calls through (20 s timeout for reads, 60 s for writes). |

**The request lifecycle**, in one sentence: a React page calls a function in `api.js` →
axios sends an HTTP request with the user's token attached → Express matches it to a
route → middleware checks the token → a controller calls a service, which runs the logic
and queries MongoDB through Mongoose → the controller sends JSON back → the page updates
its state and re-renders.

**When something is wrong** a service throws an `HttpError`
([../server/utils/httpError.js](../server/utils/httpError.js): `badRequest`, `notFound`,
`conflict`) with a message and a `code`, from however deep it is, and `handle()` turns it into
the reply. Anything else that is thrown is a bug: it is logged and answered as a 500.

In [app.js](../server/app.js) the route groups are mounted like this:

```js
app.use('/api/auth', require('./routes/authRoutes'));               // register, login, profile, password reset
app.use('/api/progress', require('./routes/progressRoutes'));       // the memorization plan
app.use('/api/bookmarks', require('./routes/bookmarkRoutes'));      // saved page bookmarks
app.use('/api/annotations', require('./routes/annotationRoutes'));  // highlights, notes, hard flags, ink
app.use('/api/todos', require('./routes/todoRoutes'));              // the reader's to-do list
app.use('/api/leaderboard', require('./routes/leaderboardRoutes')); // opt-in leaderboard
app.use('/api/chat', require('./routes/chatRoutes'));               // the AI assistant
```

Anything else under the app answers a JSON 404 with `code: 'NOT_FOUND'`.

There's also a `GET /health` endpoint returning `{ status: 'ok' }` without touching the
database — that's not for users, it's for Render's health check (`healthCheckPath` in
[render.yaml](../render.yaml)) and an uptime monitor to ping.

---

## 2. The data models

All six models live in [../server/models/](../server/models/). A Mongoose *schema*
describes the shape of a document; a *model* is the thing you query. MongoDB stores
documents (JSON-like records) in *collections* (like tables, but schema-flexible).

### User — [../server/models/User.js](../server/models/User.js)

One document per registered person. The fields worth knowing:

| Field | Meaning |
|---|---|
| `name`, `email`, `password` | Credentials. `email` is `unique` + lowercased; `password` has `select: false` so it's **never returned by a query unless explicitly asked for** (more on that in §3). |
| `dailyNewPages` | The user's goal: how many new pages to memorize per day. Range **0.5–10**, default 1. The 0.5 case (half a page every active day) is handled specially — see §4. |
| `currentStreak` | Consecutive active days. |
| `lastActiveDate` | The last day the user did something. This single field is what the streak math compares against. |
| `onboardingComplete` | Has the user finished the initial "what do you already know" setup? Controls redirects on the frontend. |
| `planStartDate` | The day the user's *plan* began (set at onboarding). Crucial: it's the cutoff that separates "pages I already knew" from "pages I memorized through the app." |
| `reviewIntensity` | `'light' | 'standard' | 'strong'` — how aggressively to schedule reviews. |
| `offDays` | An array of weekday numbers (0 = Sunday … 6 = Saturday) the user takes off. |
| `pauseNewMemorization` | Pause new pages but keep reviewing. |
| `recentReviewCount`, `cycleReviewCount` | Optional manual overrides for the two review buckets. `null` means "use the automatic formula." |
| `cycleReviewStartPage` | Optional: where in the mushaf the cycle review should start from. |
| `language` | `'en'` or `'ar'`. |
| `pausedFromOnboarding` | Set when a user finished onboarding already knowing pages but chose to pause new memorization first — drives the "first cycle complete" celebration. |
| `prevStreak`, `prevActiveDate` | A snapshot of the streak state taken at the day's *first* streak-affecting action. Exists so that undoing the day's only completion can honestly restore the streak — the old `lastActiveDate` isn't reconstructible once overwritten. |
| `memorizationDirection`, `newMemorizationStartPage` | Where new memorization starts: from Al-Fatiha, from An-Nas backwards, or a chosen page. |
| `displayName`, `leaderboardOptIn` | The public name and the opt-in for the leaderboard (off by default; the real name is never shown there). |
| `passwordChangedAt` | Stamped on every password change or reset; any token issued before it is refused (§3). |
| `passwordResetTokenHash`, `passwordResetExpires` | The sha256 of the one live reset link and its 30-minute expiry. Both `select: false`. |

`timestamps: true` auto-adds `createdAt` / `updatedAt`.

**Two methods matter for auth:**
- A `pre('save')` hook hashes the password with **bcryptjs** before every save (only when
  the password actually changed).
- `matchPassword(entered)` compares a plaintext attempt against the stored hash.

### UserProgress — [../server/models/UserProgress.js](../server/models/UserProgress.js)

This is the heart of the data design: **one document per (user, page) pair.** With 604
pages in the Quran, a user who has memorized 200 pages has 200 of these documents.

| Field | Meaning |
|---|---|
| `userId` | Reference to the owning `User`. |
| `pageNumber` | 1–604. |
| `status` | `'not_started'` or `'memorized'`. In practice a document only gets created once a page becomes memorized. |
| `memorizedDate` | When the page was first memorized. |
| `lastReviewedDate` | When it was last revised. **This field drives review scheduling** — the oldest one is the most "due." |
| `reviewCount` | How many times it has been reviewed. |
| `segments` | For a page memorized only in part: the verse ranges that are (a half-page plan, a Surah or Hizb that ends mid-page). Empty means the whole page. |
| `undoNew`, `undoReview` | What a completion changed, so "undo" (today only) can put it back exactly. |

Four indexes make the common queries fast:
- `{ userId, pageNumber }` is **unique** — the database itself guarantees you can't have
  two records for the same page for the same user.
- `{ userId, status }` — for "give me all this user's memorized pages."
- `{ userId, lastReviewedDate }` — for "sort this user's pages by how stale their review is."
- `{ memorizedDate }` — for queries across users by when a page was memorized.

**Why one doc per page instead of one array on the User?** Covered in §7, but the short
version: per-page history (dates, counts) is exactly what spaced repetition needs, and
indexed per-page queries scale better than rewriting one giant array on every action.

### QuranMetadata — [../server/models/QuranMetadata.js](../server/models/QuranMetadata.js)

A static lookup table: 604 documents, one per page, describing **what is on that page** —
its `juzNumber` and `hizbNumber`, the ordered `surahs` on it (`{ number, name, nameArabic }`;
a page can span more than one surah), its exact verse span (`firstVerseKey`, `lastVerseKey`,
`verseKeys`) and `rubBoundaries`. This never changes per user; it's reference data.

It's seeded once with [../server/seed/quranData.js](../server/seed/quranData.js)
(`node seed/quranData.js --uri <mongodb-uri>` — the target is never read from `.env`), from
the committed [seed/data/quranStructure.json](../server/seed/data/quranStructure.json).
Controllers join against it to *label* pages and to compile Surah/Hizb units into verse
ranges — it holds no Quran text. The Arabic text and audio the reader shows come from
external APIs (§6, §9); the one piece of Quran text the repo does commit is the verse-search
index (`client/public/data/search-index.json`, see "Verse search" below).

### Bookmark — [../server/models/Bookmark.js](../server/models/Bookmark.js)

One document per saved bookmark — `{ userId, pageNumber, label? }`, capped at 100 per user.
A page can hold **several** bookmarks as long as their names differ; only one *unnamed*
bookmark per page is allowed (a partial unique index), and non-empty labels are checked
unique per user case-insensitively (a Mongo *collation* query — worth reading in
[bookmarkController.js](../server/controllers/bookmarkController.js) as a small, complete
example of model + controller + routes + tests done end-to-end).

### Annotation and Todo — [../server/models/Annotation.js](../server/models/Annotation.js), [../server/models/Todo.js](../server/models/Todo.js)

`Annotation` holds the reader's marks, anchored to a **verse** (`verseKey`, plus word
positions for a highlight on part of it) so they survive any change to how a page is laid
out: highlights, notes and hard flags (a note or flag with no `verseKey` is about the whole
page), free-floating text notes placed on the page (`kind: 'text'`, by position), and one
free-ink drawing per page (the `one_drawing_per_page` partial unique index). `Todo` is the to-do list beside the timer.
Deleting an account deletes these too — a test walks every model that references `User`
and fails if one is left out.

### How they relate

```
User (1) ───────< UserProgress (many)        QuranMetadata (reference, not user-specific)
  _id            userId → User._id              pageNumber ◀── joined by page number
   │             pageNumber ───────────────────────────────┘
   ├────────< Bookmark, Annotation, Todo (many; each carries userId)
```

A user owns many progress records; each progress record points back to its user and is
*labeled* by joining its `pageNumber` to a `QuranMetadata` row.

---

## 3. Authentication, end to end

Goal: only logged-in users can touch their data, and we never store or transmit a
password in readable form.

### Step 1 — Register issues a token
[../server/controllers/authController.js](../server/controllers/authController.js) → `register`:
1. Validate the input (a linear-time email check, the password policy in
   [utils/passwordPolicy.js](../server/utils/passwordPolicy.js)) and reject an email that
   already exists — that reply does say the address is taken; sign-up cannot avoid it.
2. `User.create({ name, email, password })`. The model's `pre('save')` hook hashes the
   password here automatically.
3. `issueToken(user._id)` ([utils/credentials.js](../server/utils/credentials.js)) signs a
   **JWT** (JSON Web Token) containing the user id and `iatMs` (its issue time to the
   millisecond), using `process.env.JWT_SECRET`, valid for 30 days.
4. Return the token + safe user fields (never the password).

### Step 2 — Login verifies and re-issues
`login` in the same file:
1. `User.findOne({ email }).select('+password')` — the `+password` explicitly overrides
   the schema's `select: false` so we can read the hash *just here*.
2. `user.matchPassword(password)` runs `bcrypt.compare`, which re-hashes the attempt with
   the stored salt and checks for a match. We never decrypt anything — bcrypt is a one-way
   hash.
3. On success, sign and return a fresh JWT. Wrong email and wrong password get the same
   "Invalid email or password" reply. (Registration still reveals whether an address is
   taken, so this is about not handing out a cheaper oracle, not a guarantee.) Five
   failures for one email within 15 minutes lock it for a minute, and each further failure
   doubles the lock, up to an hour; every email is counted, registered or not, so the lock
   reveals nothing ([utils/loginThrottle.js](../server/utils/loginThrottle.js)), on top of the per-IP
   limiters in [middleware/rateLimiters.js](../server/middleware/rateLimiters.js) — both
   kept in process memory.

### Step 3 — The browser stores and attaches the token
On the client, signing in ([hooks/auth/useSession.js](../client/src/hooks/auth/useSession.js))
hands the token to [../client/src/services/api.js](../client/src/services/api.js), which saves
it to `localStorage` under the key `'token'` (so a reload keeps you signed in) and keeps this
tab's own copy in memory, `sessionToken`, which a request interceptor attaches to **every** outgoing request
as `Authorization: Bearer <token>`. Reading it from memory rather than from `localStorage`
on each request is deliberate: a sign-in in *another* tab rewrites `localStorage`, and this
tab's saves must not silently start going to that other account (M-08) — the tab adopts the
new token only when its own session is re-checked.

There's also a *response* interceptor: if a call **that carried a token** comes back
`401 Unauthorized`, it wipes the token and bounces the user to `/login?returnTo=…`, so an
expired session self-heals and lands the reader back where they were. A 401 on a request
with **no** token is left alone — that is a visitor on a public page (the Library), and
throwing them off a page they are allowed to read would be a bug, not a self-heal.

### Step 4 — The server verifies it on protected routes
[../server/middleware/auth.js](../server/middleware/auth.js) exports `protect`:
1. Read the `Authorization` header, confirm it starts with `Bearer`, split out the token.
2. `jwt.verify(token, JWT_SECRET)` — this both checks the signature (proves we issued it)
   and that it hasn't expired. If either fails it throws, and we return `401`.
3. `User.findById(decoded.id)` and attach the result to `req.user`, so every downstream
   controller knows who's calling. A token issued before the user's `passwordChangedAt`
   is refused with `SESSION_EXPIRED`: changing or resetting a password signs out every
   other session (the change itself returns a fresh token for this one).

How routes opt in: in [../server/routes/progressRoutes.js](../server/routes/progressRoutes.js)
the line `router.use(protect)` applies the guard to *all* progress routes. In
[../server/routes/authRoutes.js](../server/routes/authRoutes.js) it's applied per-route, so
`register` and `login` stay public while `/me`, `/profile`, etc. are protected.

### Password reset — built, and off until an email provider exists
`POST /api/auth/forgot-password` gives the same reply for every well-formed address and
emails a link carrying a random token in its `#token=` fragment (only the token's sha256 is
stored, for 30 minutes); `POST /api/auth/reset-password` checks the new password, consumes
the token in one conditional update and stamps `passwordChangedAt`. The link's origin is
`CLIENT_URL`, never the request's Host header. It is on only when `PASSWORD_RESET_ENABLED=true`,
`EMAIL_TRANSPORT` delivers mail ([utils/mailer.js](../server/utils/mailer.js) — `none` and
a development-only `console` exist today) and `CLIENT_URL` is usable; otherwise both answer
404 `RESET_DISABLED` and `GET /api/auth/config` tells the login page not to offer it.

### Password storage in one breath
Passwords are hashed with **bcryptjs** at salt strength 10 (`bcrypt.genSalt(10)`), stored
only as the hash, marked `select: false` so they never come back in normal queries, and
compared with `bcrypt.compare`. We could not reveal a user's password even if asked — we
don't have it.

---

## 4. The core: how the daily plan is built

This is the most important part to understand and the one most worth defending. The dashboard
asks `GET /api/progress/today` every time it loads: "what should I do today?" Three layers
answer it:

- [progressController.js](../server/controllers/progressController.js) `getTodayTasks`: one line.
- [services/today.js](../server/services/today.js) `getToday`: loads the rows, asks for the plan,
  and puts the pages' names on it.
- [services/dayPlan.js](../server/services/dayPlan.js) `planToday(user, rows, now)`: **decides**.
  It is pure: rows go in, a plan comes out, nothing is read or written. That is why it can be
  tested without a database and shared by three features (see the end of this section).

The answer has two parts: **new pages to memorize** and **review pages (Muraja'ah)**.

### The science it implements (be ready to explain WHY)

- **Ebbinghaus's forgetting curve (1885):** memory of newly learned material decays
  roughly exponentially over time *unless* it's reinforced. The freshest material is the
  most fragile.
- **Spaced repetition (Pimsleur 1967, Leitner 1972):** if you review material at the right
  moments — frequently at first, then at growing intervals — each review "resets" the
  forgetting curve and flattens it, so retention lasts longer with less total effort.

This app turns that theory into two review "buckets":

1. **Recent review** — the pages memorized most recently through the plan. These are the
   most fragile (steepest part of the forgetting curve), so they're reviewed *often*.
2. **Cycle review** — everything older, revisited on a rotation. The whole memorized set
   gets cycled through over a window of days. Within the cycle, pages are taken
   **oldest-reviewed-first**, i.e. whichever page is closest to being forgotten is offered
   first. That's the practical proxy for "review it right before you'd lose it."

The honest caveat (state it before a professor does): this is an *approximation* of true
per-item spaced repetition (like SM-2/Anki, where each item carries its own growing
interval). Here intervals are governed by set-wide rotation speed and a recent-window
heuristic rather than a per-page schedule. It's faithful to the *principle* and is a
deliberate, defensible simplification — a per-page interval algorithm is the natural next
step.

### Walking through the plan

**Date handling first (it underpins everything).** One small file,
[utils/dates.js](../server/utils/dates.js), names a day by its `YYYY-MM-DD` string in **UTC**:
```js
const dayOf = (date) => new Date(date).toISOString().split('T')[0];
```
All "is this today?" comparisons compare these strings, and "now" always comes from
[utils/clock.js](../server/utils/clock.js), which lets a test move it. Using UTC consistently
avoids timezone bugs where "today" shifts depending on the server's locale (see §10).

**A) Off days.** If today's weekday is in the user's `offDays` (and they didn't explicitly
override with `?ignoreOffDay=true`), `getToday` returns empty task lists with
`isOffDay: true`. Reading the plan writes nothing: the streak on a rest day is kept alive by
the dashboard's separate `POST /api/progress/checkin` (see G).

**B) Load the raw material.** `rowsForPlan`
([services/progressRows.js](../server/services/progressRows.js)) reads all of the user's
memorized pages, sorted by `lastReviewedDate` ascending, then `pageNumber`. That sort is the
engine of "oldest-reviewed-first": the pages left longest are already at the front.

**C) How many *new* pages today?** `newPageTarget(user, date, isHafiz)` figures out the quota.
The clever bit is fractional goals. For 1.5 pages a day it takes what *should* have been
assigned by the end of today, minus what should have been by the end of yesterday:
```js
const day = (startOfDay(date) - startOfDay(planStart(user))) / MS_PER_DAY;
return Math.max(0, Math.ceil(goal * (day + 1)) - Math.ceil(goal * day));
```
so the days hold 2, 1, 2, 1 … It counts calendar days, not times 24 hours. It used to count
hours, and a day's number changed at the hour the plan had been started.

A plan of 0.5/day is the exception: it gets **one task every active day, and that task is
half a page** of verses, so two days complete one page. New pages are chosen in the user's
direction (from Al-Fatiha, from An-Nas, or from a chosen start page), skipping what is already
memorized: that walk is
[services/memorizationOrder.js](../server/services/memorizationOrder.js). New pages are skipped
entirely for a `pauseNewMemorization` user or a **Hafiz** (all 604 pages fully memorized,
nothing new left, review only).

When no new page is due (in practice, while new memorization is paused), it surfaces a
**continuation page** — the most recently memorized page — so the user keeps consolidating
instead of seeing an empty column.

**D) How many *reviews* today?** `cycleReviewTarget(user, pagesWithProgress, isHafiz)`
sets the cycle size (a partly memorized page counts as one reviewable page):
- 0 if nothing is memorized.
- For a full Hafiz (604): a fixed daily load (`standard` = 60 pages/day; `strong` finishes
  the whole Quran in 7 days, ≈87/day).
- Otherwise the memorized set is divided across a *cycle length* in days — `light` = 14,
  `standard` = 10, `strong` = 7 — capped at 40/day:
  ```js
  return Math.min(Math.ceil(pagesWithProgress / CYCLE_DAYS[user.reviewIntensity]), MAX_CYCLE_REVIEWS);
  ```
  So at `standard`, the whole memorized portion is reviewed about every 10 days. A manual
  `cycleReviewCount` on the user overrides the formula.

**E) Splitting recent vs. cycle so no page appears twice.** The **recent** pool is the
**N newest** pages memorized on or after `planStartDate` (not today's) — which is why
onboarding pages, dated "yesterday" before the plan started, are excluded. N is
`recentReviewCount` or the formula `max(3, min(ceil(dailyNewPages*3), 6))`; taking the N
newest rather than a fixed window of days means raising the setting really surfaces more
pages. The **cycle** bucket explicitly excludes the recent pool so a page is never shown in
both sections at once.

- *Recent review pages*: the recent pool's pages not yet reviewed today.
- *Cycle review pages*: everything else memorized (minus today's new pages), already sorted
  oldest-reviewed-first, sliced to the remaining daily target. The next few beyond the
  target become `extraReviewPages` for the dashboard's "Want more?" section.

**F) Labeling.** `pageCards` ([services/pageInfo.js](../server/services/pageInfo.js)) looks all
the chosen pages up in `QuranMetadata` at once, not one query per page, and answers two
functions that build a page's card: its surahs, juz and first and last verse.

**G) Stats, and the check-in.** It returns totals, percentage, completion flags and an
estimated finish date — and writes nothing. After showing the plan, the dashboard sends
`POST /api/progress/checkin`: if today is a rest day, or the day is already complete (or had
nothing due), and the streak is still alive, it moves `lastActiveDate` to today even though
the user marked nothing — so a rest day or a finished day keeps the streak honest. It uses
the same `planToday`/`dayCompletion` as the dashboard, so the two can't disagree.

### Completing a task and the streak rule

`POST /api/progress/complete` ends in
[services/completions.js](../server/services/completions.js) when a user ticks a page:
- **`completeNew`** saves the page as `memorized` with `memorizedDate = now` and adds one to
  `reviewCount`. The "Already know it" button dates it yesterday instead, so the page doesn't
  eat today's new quota and the next one takes its place.
- **`completeReview`** sets `lastReviewedDate = now` and adds one to `reviewCount`.

Both keep what they replace on the row (`undoNew`, `undoReview`), so an undo puts back what was
there instead of guessing.

Then the **streak update** ([services/streaks.js](../server/services/streaks.js)), which is the part
to memorize:
```
no lastActiveDate yet      → streak = 1   (first ever activity)
lastActiveDate is today    → unchanged    (already counted today)
isStreakContinued(...)     → streak + 1   (consecutive day, or only off-days in the gap)
otherwise                  → streak = 1   (a real day was missed → reset)
```
`isStreakContinued` ([utils/streak.js](../server/utils/streak.js)) is what makes rest days not
break the chain: if the gap since
`lastActiveDate` is more than one day, it checks every in-between day and only breaks the
streak if one of those days was **not** an off day.

The day's plan itself — targets, new items, both review buckets, the continuation page —
is computed by that one pure function, `planToday`. The dashboard, the streak check-in and
`buildProgressSummary` (the AI assistant's view of the same day, §9) all call it, so the
assistant can never name a different page than the dashboard shows. That is the general
lesson: when two features must agree, give them one function, not two copies of the rules.

---

## 5. Frontend structure

### The folders are layers

Each folder of [`client/src/`](../client/src/) may use the ones above it in this list, and none
below. The lint checks it ([eslint.config.js](../client/eslint.config.js)), so a file can
always be read without knowing what uses it.

| Folder | What is in it | Knows nothing of |
|---|---|---|
| `data/` | tables: surahs, juz, reciters, the reader's tools | everything else |
| `utils/` | plain functions, most of them with a test beside them | the app's API, React |
| `services/` | what talks to something outside React: the API, storage, audio, the DOM's gestures | React |
| `hooks/` | state and effects; one folder for each big page (`hooks/reader/`, `hooks/dashboard/`) | what is drawn |
| `components/` | what is drawn; `components/ui/` are the shared parts, the other folders one feature each | the pages |
| `context/` | the providers around the whole app | the pages |
| `pages/` | one file a route: it puts hooks and components together | |

Three habits make the files short, and you will meet them everywhere:

- **Rules are plain functions.** Which verse comes next, what a label says, whether two pages
  overlap: a function in `utils/` that takes values and answers a value. It can be read and
  tested by itself, and a component that uses it has nothing left but the drawing.
- **One way to do a common thing.** `useLoad` to read something when a screen opens, `listen`
  to add listeners and take them off again, `usePressOutside` and `useEscape` to put a menu
  away, `useFormError` to say what is wrong with a form, `useStateFor` for state that belongs to
  the page on screen and starts over with it. Look here before writing another.
- **Big machines live outside React.** The timer, the zoom, the ink, the recitation's player and
  the to-do list are classes in `services/`; a hook subscribes to what it shows
  (`useSyncExternalStore`). See "The shared timer" below for why.

### Routing — [../client/src/App.jsx](../client/src/App.jsx)

`App` nests the global providers and the router:

```
<ThemeProvider>          // dark/light/system theme
  <AuthProvider>         // who is logged in
    <ToastProvider>      // notifications, shown at the top in a status/alert region
      <TimerProvider>    // the one session timer shared by every page
        <Router> … <AccountScope> … <Routes> … </Router>
```

`AccountScope` remounts everything under it when the signed-in account changes, so no
state from one account (a draft, a chat history) can show up under another. Every page is
loaded lazily (`React.lazy`), the whole tree sits under a root `ErrorBoundary`, and the
chat assistant has a boundary of its own.

Routes fall into three kinds:
- **Public** (`/`, `/login`, `/register`, `/forgot-password`) — wrapped in `PublicRoute`, which
  *redirects logged-in users away* to the dashboard (or to `returnTo`, if they were sent to
  sign in from somewhere).
- **Public, but not wrapped** (`/library`, `/about`, `/reset-password`) — the mushaf reads
  without an account, and a reset link works whoever is signed in. The Library
  itself decides what to show: everything that saves to an account is hidden AND never
  requested while signed out, and one sign-in nudge stands in its place (§6).
- **Protected** (`/dashboard`, `/onboarding`, `/settings`, `/progress`, `/leaderboard`) —
  wrapped in [`ProtectedRoute`](../client/src/components/routing/ProtectedRoute.jsx), which shows a
  spinner while auth is being checked and redirects to `/login` if there's no user.

Its `hasPlan` enforces the onboarding flow: `<ProtectedRoute hasPlan>` around the dashboard
sends users to `/onboarding` if `onboardingComplete` is false, and `hasPlan={false}` around the
onboarding sends already-set-up users to `/dashboard`. A `useEffect` also sets `document.dir`
to `rtl` when the language is Arabic, which is what makes the whole UI mirror for Arabic.

[`NewPage`](../client/src/components/NewPage.jsx), rendered once inside the router, does what
a browser does on a real page load and a single-page app has to do for itself: a new
**path** starts at the top, focus goes to the new page's heading (the link that was pressed
is gone, and a screen reader would otherwise be left at the top of the document without a
word), and Back returns to where the page was left, once it is long enough again. It
deliberately watches `pathname` and not the query string — the Library turns pages by
changing `?page=`, and jumping to the top on every turn would fight the reader. How a page
was being looked at (a list unfolded, a tab) survives Back too, through
[`useKeptState`](../client/src/hooks/useKeptState.js): `useState` kept per history entry.

### Auth state — [../client/src/hooks/auth/useSession.js](../client/src/hooks/auth/useSession.js)

A React Context is the app-wide store for "the current user"
([AuthContext.jsx](../client/src/context/AuthContext.jsx) only hands it out). It exposes `user`,
`loading`, `sessionError`, and the actions `login`, `register`, `logout`, `updateUser`,
`refreshUser`. When the app opens and there is a token in `localStorage`, `useSession` calls
`GET /api/auth/me` to load the user (so a refresh keeps you logged in). Only a 401 ends the
session; no network, or a server that is down, says nothing about the token, so it is kept and
`sessionError` says why the account could not be loaded. Any component calls `useAuth()` to
read or change this.

The hook itself lives in [hooks/useAuth.js](../client/src/hooks/useAuth.js), together with
the context object, and not in `AuthContext.jsx` — the same split applies to `useTheme`
([hooks/useTheme.js](../client/src/hooks/useTheme.js)) and `useToast`
([hooks/useToast.js](../client/src/hooks/useToast.js)). The reason is **React Fast Refresh**:
Vite can only hot-swap a file in place (keeping state) if it exports nothing but components.
A provider file that also exports a hook is reloaded from scratch on every edit — and lint
(`react-refresh/only-export-components`) flags it. So: import providers from `context/`,
hooks from `hooks/`.

One trap worth knowing when writing effects: react-i18next hands out a **new** `t` *and* a new
`i18n` wrapper whenever the language changes. Listing either as a dependency means "re-run on
every language switch" — right for a memo that formats labels (Progress's chart), wrong for an
effect that fetches data (Dashboard's plan). An effect that only needs a translated string
when something fails can read it from the app's instance (`import appI18n from '../i18n'`).

### One page in detail — [../client/src/pages/Dashboard.jsx](../client/src/pages/Dashboard.jsx)

This is the canonical "fetch then render" pattern. The page itself is a layout of
seventy lines; its two hooks do the work:

1. **Fetch on mount** ([useTodayPlan.js](../client/src/hooks/dashboard/useTodayPlan.js)). Two
   requests go out in parallel:
   ```js
   const [tasks, juz] = await Promise.all([readTasks(ignoreOffDay), progressAPI.getJuzProgress()]);
   ```
   `Promise.all` means both load together rather than one-after-the-other (faster, relevant
   to the < 3s performance requirement). `status` is `'loading'`, `'ready'` or how it failed. While
   it loads the page shows skeletons in the shape of what is coming; on failure an error with
   Retry stands in place of the tasks. After a successful load it sends the streak check-in
   (`POST /api/progress/checkin`, §4).

2. **Render from state** ([components/dashboard/](../client/src/components/dashboard/)). The plan
   comes first: a card with "3 of 21 done" and a bar, then the new pages and the reviews, one
   [`TaskRow`](../client/src/components/dashboard/TaskRow.jsx) each. What is not today's
   work sits beside it (under it on a phone): progress, the session timer and the to-do,
   the last two folding cards that open the way they were left on this device.

3. **Acting on a task without loading again**
   ([useTaskMarking.js](../client/src/hooks/dashboard/useTaskMarking.js)). When the user presses
   the round check of a row, the request goes out and the page writes in its own small ledger
   ([taskLedger.js](../client/src/utils/taskLedger.js)) what is on its way and what is done;
   the rows are drawn from the plan **and** the ledger, so nothing has to be fetched again.
   Pressing the check again undoes it (`/uncomplete`). A row that is on its way is disabled, so
   a double tap can't send it twice. "Mark all" sends the reviews four at a time and answers
   with one toast, whose Undo takes all of them back.

Every page follows this rhythm: call a function from
[../client/src/services/api.js](../client/src/services/api.js), store the JSON in state,
render from state, and mutate through small POST/PUT calls.

**Two things on it worth knowing:**

- **One Juz, not a blended percentage.** The progress card shows the pages memorized out of
  604 and the Juz nearest to being finished ("Juz 6 is 93% done"). That says what to work on
  next, which "21% of the Quran" does not.
- **Two short groups of reviews.** "Recently memorized" and "From your earlier pages" are the
  server's recent and cycle buckets (§4) under a small heading each, instead of a "Recent"
  badge on every row. Past the first few the list folds behind "Show all 19 pages".

**The dashboard also drives the first-run tour** — covered in
[§7](#7-onboarding--in-app-guidance) rather than here, since the same pattern (driver.js +
a localStorage flag) is shared with the Library page.

---

## 6. The Library reader

There is exactly **one reading mode** — an earlier version had a separate "memorize mode"
toggled by `?mode=memorize`, but the self-test and method checklist it gated are useful on
every visit, not just a dedicated session, so they were merged into the normal reader. An old
bookmarked `?mode=memorize` link still works: nothing in the code reads that param anymore.

### How it is put together

[Library.jsx](../client/src/pages/Library.jsx) is the layout, a hundred lines of it.
[useReader.js](../client/src/hooks/reader/useReader.js) is the table of contents: it calls the
reader's hooks one after another and hands each the ones it needs, for example

```js
const marking = useMarkMemorized({ currentPage, onSaved: memorized.refresh });
```

What it returns goes into a context, and every part of the reader takes what it needs from
there (`useReaderContext()`), so nothing is passed down through components that don't use it.

| Folder | What is in it |
|---|---|
| [hooks/reader/](../client/src/hooks/reader/) | the state, one hook a concern: pages and turning, what is picked, marks, drawing, recitation, tafsir, search, self-test, notes |
| [components/mushaf/](../client/src/components/mushaf/) | the printed page: lines, words, the marks in its margin, ink |
| [components/reader/](../client/src/components/reader/) | everything around it: `bar/`, `panel/`, `actions/`, `recitation/` |
| [services/mushaf/](../client/src/services/mushaf/), [recitation/](../client/src/services/recitation/), [zoom/](../client/src/services/zoom/) | the machinery with no React in it |

**Finding something.** "What happens when I tap a word?" →
[usePicking.js](../client/src/hooks/reader/usePicking.js). "Who saves the ink?" →
[inkBook.js](../client/src/services/inkBook.js). "Which keys does it have?" →
[useReaderKeys.js](../client/src/hooks/reader/useReaderKeys.js). Every file starts by saying what
it is for.

### How the exact mushaf rendering works

The real 604-page mushaf can't be reproduced by flowing text — line breaks are baked into
the print. [services/mushaf/](../client/src/services/mushaf/) does it the way quran.com
does: **one tiny font per page** ("QCF" glyph fonts, self-hosted under
`client/public/fonts/qcf/`, loaded on demand via the FontFace API) plus word data from the
quran.com API saying which glyph sits on which of the page's **15 lines**.
[MushafPage.jsx](../client/src/components/mushaf/MushafPage.jsx) renders those 15 lines as a fixed
CSS grid (`repeat(15, minmax(0,1fr))`) inside a fixed-size frame that is uniformly scaled to
its column — so a line can never overflow at any screen size. Every word is a `<span>` keyed
by `verseKey` (`"surah:ayah"`) + word `position`, which is the stable anchor that selection,
audio, self-test, and (future) annotations all share.

**Screen readers.** The glyph fonts draw the page correctly, but the characters underneath are
private-use codepoints — to a screen reader they mean nothing. So `MushafPage` marks every
glyph `aria-hidden`, makes the *first word of each verse* a focusable button labelled
"Surah Al-Baqarah, ayah 5" (Enter/Space selects the verse, like a click), and renders the
page's verses as real Arabic text in a visually clipped `.mushaf-sr-text` block. That block
is absolutely positioned, so it never takes one of the 15 grid rows. One stop per verse, not
per word, is the right grain: the verse is what the reader selects, plays and memorizes.

**Turning ahead of the reader.** A page's font goes through three steps: fetch the bytes,
*decode* them into a `FontFace` (`decodePageFont`), and *register* it with `document.fonts`
(`registerPageFont`). Registering makes the browser re-check every text style on screen —
doing it for all the neighbours at once pushed /library's blocking time 230 → 510ms — and
the *first layout* with a new face is dear too (188ms for one page at 4x CPU, against 35ms
for a page seen before). So [pagePrefetch.js](../client/src/services/mushaf/pagePrefetch.js) keeps
the pages two turns either way (a turn is a page, or a spread) *decoded* and their data
shaped, and *primes* only the next turn forward (then back): `primePageFont` registers its
face and lays its lines out once, off-screen, three lines per idle callback, so no step is a
long task. It is one persistent queue, re-ranked on every turn (nearest turn first, forward
before back), that keeps what's done and skips what's now far away. It starts in idle time as soon
as the visible page has painted, holds while a page is still loading or the scrubber is
being dragged, yields to the audio warm-up while reciting, and drops to one turn (2g) or
none (Save-Data) on a poor connection. On arrival
[usePageContent.js](../client/src/hooks/reader/usePageContent.js) asks `takeReadyPages`, a
synchronous check, and when everything is in memory the page is drawn in the same render
that turned to it, registering the decoded face right there (that frame has to lay out the
new page anyway). Only a page that isn't ready goes through the async load, and its dim is
delayed 150ms so a quick one never flashes. Both caches are bounded: 40 shaped pages, 16
decoded and 12 registered faces, the farthest from the reader evicted first.

### The layout: the page, and one bar

The page is what the reader came for, so it gets the window and everything else waits:

- **One bar at the bottom** ([components/reader/bar/](../client/src/components/reader/bar/):
  `WideBar` on a computer, `CompactBar` on a phone), and only one set of controls in it at a
  time: what can be done with a selected verse
  ([actions/](../client/src/components/reader/actions/)), the drawing tools
  ([DrawTools.jsx](../client/src/components/reader/DrawTools.jsx)), the self-test's or
  the mark-verses hint, or else the recitation.
- **From `lg` up** (`isWide`), a side panel stands beside the page (`S` hides it): the way
  around and the bookmarks, test yourself and the memorization steps, the timer and the
  to-do, notes and highlights. The tafsir docks on the other side.
- **Below that** the same parts come up as sheets: the bar's page button opens "Go to", its
  last button "Tools". A line under the page's frame carries what belongs to that page
  ([PageFoot.jsx](../client/src/components/reader/PageFoot.jsx)): memorized, the
  page number, hard.

The panel and the sheets show the same components
([panel/](../client/src/components/reader/panel/)), and both take what they need from the
reader's context, which is why the two can't drift apart.

### The self-test (active recall)

A three-way segmented control ("Test yourself", in the panel or the Tools sheet) sets the style:
`'off' | 'hide' | 'cover'`. `'hide'` blurs everything and reveals a verse only when tapped;
`'cover'` keeps the text visible but blurs a small window under the pointer, so you can drill
a page without ever fully hiding it. The state is
[useSelfTest.js](../client/src/hooks/reader/useSelfTest.js).

Concealment is **not** a yes or no per word. It is one number per visible page: `marks[page]`
is the index (top line to bottom, right to left within a line) of the last word uncovered, and
a word shows if its index is not past it. Tapping a verse (`revealVerse`) moves the mark to the
verse's last word; tapping it again hides it (`hideVerse`): the mark goes back to just before it,
which hides everything after it too. Dragging (`revealThrough`) moves it to the furthest word
touched, so letting go never hides what was just shown. "Show all" and "Hide all" move every
visible page's mark to its end, or back to none. One number instead of a set of words is what
makes all of these one line each. Concealed words are **blurred, not
hidden** — the line shape stays visible as a positional memory cue, which is closer to how a
real Hifz self-test works (you recognize *where* a word sits on the page) than blanking the
page entirely. This is **active recall** — research shows testing yourself on material
(forcing retrieval) cements memory far better than passively re-reading it, which is the
cognitive-science complement to the spaced-repetition scheduling in §4.

### The method checklist

Folded by default, this is a list of the same 7 memorization steps used in
`HowToMemorizeModal` (§7), reused here as `t('howTo.steps', { returnObjects: true })` so the
two surfaces never drift out of sync. The ticks
([useMethodTicks.js](../client/src/hooks/reader/useMethodTicks.js)) are **ephemeral, not
persisted**: there's no server field for "did the user follow step 3." They exist purely to give
the user something to tick off page by page, not as data the app tracks or scores. A "full
guide" link reopens `HowToMemorizeModal` for the complete text.

### Marking a page memorized

The **only** memorized indicator is the button under each page (`data-tour="lib-mark"`),
which says its state in words: "Mark memorized", "Memorized", or "60% memorized" — there's
no separate badge or banner elsewhere on the page. On a partly memorized page it completes
the page; it used to count that press as taking the page out, and the progress was lost.
[useMemorizedPages.js](../client/src/hooks/reader/useMemorizedPages.js) shows the change at once,
then calls `progressAPI.markComplete` (adding) or
`progressAPI.changeMemorized({ remove: [page] })` (removing just that page,
`PATCH /api/progress/memorized`; it used to send the whole local set as a replace, which
deleted any page this tab didn't know about), and takes it back on failure. Both answer with a
toast, and taking a page out has Undo in it. The buttons stay disabled until the reader's
progress has loaded. In two-page view each half of the spread has its own, so either page
can be marked independently.

### Two-page view and navigation

(Focus mode is gone — removed on purpose; the panel has its own show/hide button and the
`S` key.) **View** (`single`/`double`, persisted to `localStorage['mushafView']`) switches to a
two-page spread on wide screens, snapping to an odd anchor page so the spread always pairs
correctly. Every page-change path funnels through one function, `goToPage`
([useReaderPages.js](../client/src/hooks/reader/useReaderPages.js)), which clamps to `1..604` and
re-snaps for two-page view, so all of the following stay consistent with each other by
construction: the prev/next pager buttons, the page-number
input, `ArrowLeft`/`ArrowRight`/`PageDown`/`PageUp` keys (RTL book: left = forward), the
floating edge-arrows (`mushaf-edge-zone--next`/`--prev`), touch swipe
(`onTouchStart`/`onTouchEnd`), jump-to-Juz/Surah, bookmarks, and the page scrubber below.

The **page scrubber** ([PageScrubber.jsx](../client/src/components/reader/panel/PageScrubber.jsx)) is a
`<input type="range">` under the page number (in the panel, or in "Go to") for jumping around
without typing. The
mushaf is a right-to-left book regardless of UI language, so the track always reads page 1 at
the right end and 604 at the left; rather than fight the browser's own RTL mirroring of a
range input's native sides, the component pins `dir="ltr"` on the input and inverts the
*value* mapping instead (`page = 605 - sliderValue`), so the visual orientation is identical
in both UI languages. A small tick marks every fifth Juz. Dragging only updates a local
preview and a floating bubble (page number + Juz, Arabic-Indic digits in AR) — the mushaf
itself doesn't navigate, and so doesn't reload, until release (`onPointerUp`/
`onPointerCancel`), at which point `goToPage` is called once, which already handles the
two-page snap.

### Zoom

By default the page **fits the window** (a settled decision). Zoom is the opt-in
escape from that: Ctrl+wheel or a trackpad pinch *with the pointer over the page*,
or the magnifier in the bottom bar (on a phone, "Page zoom" in Tools). The same gesture
anywhere else is left to the browser, and Ctrl +/−/0 are never touched.

The interesting part is **how** it scales. The page's size comes from a CSS cap
(`--mushaf-fit-w` in [index.css](../client/src/index.css)); zoom multiplies that
cap through a `--mushaf-zoom` variable instead of wrapping the page in
`transform: scale()`. So the page is really laid out larger, and every
pointer-driven feature — word taps, ink, drag-select, edge turns — keeps
hit-testing real geometry with no coordinate maths. A zoomed page sits in a scroll
box (`.mushaf-scroller`) as tall as the fitted card.

[services/zoom/pageZoom.js](../client/src/services/zoom/pageZoom.js) is worth reading for two
techniques:
- **State outside React.** A pinch fires dozens of wheel events a second; storing
  the level in the reader's state would re-render both pages per event. `PageZoom` is a plain
  class: it writes the CSS variable straight onto the DOM, and only the zoom control
  subscribes to its level (`useSyncExternalStore`).
- **Anchoring.** "Zoom to the cursor" remembers the point under the pointer as a
  *fraction of the page canvas* (the one box that scales exactly), then scrolls so
  that fraction lands back under the pointer, the way a map zooms. The sums are plain functions
  with tests ([utils/pageAnchor.js](../client/src/utils/pageAnchor.js)), and each gesture is a
  file ([wheelZoom.js](../client/src/services/zoom/wheelZoom.js),
  [spacePan.js](../client/src/services/zoom/spacePan.js)).

### Reading without an account

`/library` is public. The reader, the page turns, the recitation, the tafsir, the
self-test, verse selection, drag-select ranges, repeat and zoom are all client-side or
public-API features, so they work for anyone. Everything else — the memorized tick, the
page's hard flag, the pencil and the annotations eye, mark-verses, bookmarks, the
annotation navigator, the hard list — is hidden behind `signedIn`, replaced by a single
"Log in to track your progress" card.

Hiding the controls is only half of it: the hooks that load the account's data
(`useMemorizedPages`, `useAnnotations`, `useBookmarkList`) ask for nothing without an
account, and the annotate shortcuts refuse too. The reason is the 401 interceptor in §3 —
before it was made careful, a single protected request from a logged-out reader would have
cleared the token and redirected them to the login page. When a page goes public, auditing
what it *requests* matters as much as what it *shows*.

### Bookmarks

Account-saved, several per user (and per page, as long as their names differ), backed by
the `Bookmark` model (§2) via [bookmarksAPI](../client/src/services/api.js). All of it lives
in [hooks/bookmarks/](../client/src/hooks/bookmarks/): the list and its load
([useBookmarkList.js](../client/src/hooks/bookmarks/useBookmarkList.js): a reply that isn't a
list counts as a failed load, with Retry; an entry that can't be drawn is left out and
reported), and what can be done to one
([useBookmarks.js](../client/src/hooks/bookmarks/useBookmarks.js)): add with an optional label,
rename inline, move to the page being read (with a confirm, or a replace when an unnamed
bookmark lands on another), remove (with a confirm), each shown at once, taken back on failure,
with Undo in the toast. The list ([Bookmarks.jsx](../client/src/components/reader/panel/Bookmarks.jsx))
shows only names and pages until "Edit" is pressed.

### Tafsir panel

[components/tafsir/TafsirPanel.jsx](../client/src/components/tafsir/TafsirPanel.jsx) is the
commentary beside the page (a bottom sheet on phones, an overlay on tablets, a resizable column
from `lg`). It is mounted only while open, inside its own error boundary, and
[Commentary.jsx](../client/src/components/tafsir/Commentary.jsx) in it does the fetching and its
loading, error and Retry, so a bad payload crashes only the panel, and the boundary's Retry
remounts it, which reads the commentary again. Which verse it is on is
[useTafsirPanel.js](../client/src/hooks/reader/useTafsirPanel.js): the picked one, or the last one it
showed, so letting go of the verse doesn't stop the reading. It keeps the edition and the width
too ([tafsirWidth.js](../client/src/utils/tafsirWidth.js)).

### Keeping the reader fast

All of the reader's state is in one hook, so a change of it draws the whole reader, and it
matters what changes it. Pointer moves and scrolls must not: the hover tint lives in
`MushafPage` and only changes state when the verse under the pointer does; a range drag sets
the band only when one of its ends moves; a tafsir resize re-renders only the panel; the draw
menu listens to scrolls only while it's open; and the toast context's value never changes.
Measured on the built app at 4× CPU throttling, a 60-move range drag went from 63 renders of
the reader to 11, a tafsir resize from 67 to 5.

---

## 7. Onboarding & in-app guidance

New users don't read documentation — they need *contextual* nudges at the moment a feature
becomes relevant. This app layers three guidance mechanisms on top of the existing pages
rather than a separate "tutorial mode": guided **tours** (driver.js), an instructional
**modal** (the 7-step method), and lightweight **tooltips/hints**. Only the tours start by
themselves, once each; the rest waits to be asked for.

### The tours — driver.js

[driver.js](https://driverjs.com) is a small library that draws a dimmed overlay with a
cut-out "spotlight" around one DOM element at a time, plus a popover with title/body text
and Next/Back/Close buttons — i.e. it does the overlay math, scroll-into-view, Esc-to-close,
and click-outside-to-skip for you, so the app only supplies *which elements* and *what text*.

The setup both tours share is in [startTour.js](../client/src/services/tour/startTour.js):
the overlay's colour per theme, keeping the target in the middle of the window, the names a
screen reader needs ([tourAria.js](../client/src/services/tour/tourAria.js)), and focus on Next
so Enter walks on. The two files beside it only hold the steps, four short ones each:

- [dashboardTour.js](../client/src/services/tour/dashboardTour.js) — `startDashboardTour({ t, onDone })`:
  today's new pages, the reviews, the streak, and where the plan is changed.
- [libraryTour.js](../client/src/services/tour/libraryTour.js) — `startLibraryTour({ t, compact, onDone })`:
  finding a page, what a verse can do, marking the page, and the recitation bar (or, on a
  phone, `compact`, the Tools button).

Each step names its target with a stable `data-tour="…"` attribute, e.g.
`[data-tour="new-mem"]` in [TodayTasks.jsx](../client/src/components/dashboard/TodayTasks.jsx). A step whose
target isn't there or isn't *laid out* (`el.getClientRects().length > 0`) is left out before
the tour starts, so it never spotlights an empty space: a Hafiz has no new pages, a phone
has no side panel. The `.qt-tour` rules in [index.css](../client/src/index.css) dress the
popover like the app and mirror it under `dir="rtl"`.

### The gating: each tour fires once, ever

Every tour is gated by its own `localStorage` flag, checked before launching and set in the
`onDone` callback:

| Flag | Set when | Triggers |
|---|---|---|
| `seenDashboardTour` | the dashboard tour is finished or closed | the first dashboard visit, or `?tour=1` (Settings → Preferences) |
| `seenLibraryTour` | the reader's tour is finished or closed | the first visit to `/library`, or `?tour=1` |
| `seenVerseTapCue` | the "tap a verse" line above the page has gone | until a verse has been tapped once |

When a tour starts and ends is one hook for both pages
([useGuidedTour.js](../client/src/hooks/useGuidedTour.js)). It waits 350 ms after the page has
loaded, so it doesn't fight the skeletons, and ends the tour when the page is left.

### `HowToMemorizeModal` — the 7-step method

[HowToMemorizeModal.jsx](../client/src/components/HowToMemorizeModal.jsx) teaches a
recommended 7-step method for memorizing one page (the steps come from `t('howTo.steps')`, so
they stay bilingual). It never opens by itself: "Full guide" in the reader's memorization
steps (§6), the button in Settings → Preferences and "How to memorize" above the dashboard's
plan all open this one component, so the method text is written once.

### Tooltip & InfoHint — the lightweight layer

Two small always-available components round out the guidance, used throughout (not gated by
localStorage — they're on-demand, not one-time):
- [Tooltip.jsx](../client/src/components/Tooltip.jsx) — names an icon-only button on hover
  and on keyboard focus. The button carries the same words as its `aria-label`, so the bubble
  itself is hidden from screen readers. It waits 400 ms, stays while the pointer is on it,
  and Escape puts it away (WCAG 1.4.13).
- [InfoHint.jsx](../client/src/components/InfoHint.jsx) — a small "ⓘ" that reveals a
  short explanation of a domain term (e.g. what "Juz" or "streak" means) inline, for users
  who don't recognize the vocabulary yet.

---

## 8. The Progress and Settings pages

### Progress: one map, three views

[Progress.jsx](../client/src/pages/Progress.jsx) loads the data and lays out four cards from
[components/progress/](../client/src/components/progress/): `Summary`, `ProgressMap`,
`Activity` and `Badges`. The map shows what is memorized by **Juz**, **surah** or **page**
(a `Segmented` control), always in the same three looks: memorized, partly, not yet. The view
is kept in the history entry (`useKeptState`), so Back from a page opened out of the map
returns to the same place in it.

Shares are counted in **verses**, not in pages touched: a surah's first and last pages
usually hold a neighbour's verses too, and "every page touched" called a surah finished when
only its neighbour's half of the page was memorized.

### New pages, day by day

[Activity.jsx](../client/src/components/progress/Activity.jsx) turns the `memorizedByDate`
map (returned by `GET /api/progress/all`, §4) into a calendar of week columns
([Calendar.jsx](../client/src/components/progress/Calendar.jsx)), or, on
request, into a line of the running total (recharts, fetched only then). The date maths is in
[utils/activity.js](../client/src/utils/activity.js), all in UTC, so the squares' day keys
line up exactly with the server's `YYYY-MM-DD` strings from §4. A phone shows 17 weeks and a
computer 34, with arrows to go back. The squares are one image with a sentence for a name;
the day under the pointer (or the finger) is written out below it.

### The "Edit" button

"Edit" on the map opens the editor of the memorized pages over it
([EditProgressModal.jsx](../client/src/components/settings/EditProgressModal.jsx)), the same one
that Settings opens.

That editor and Onboarding's "what have you memorized?" step are the same component,
[MemorizedUnitPicker.jsx](../client/src/components/picker/MemorizedUnitPicker.jsx): five tabs (Juz,
Hizb, ¼ Hizb, Surah, page Range) over one selection held as **verse ranges**, because a
Surah or Hizb boundary falls mid-page and rounding to pages spilled a selection into its
neighbour. The editor variant adds what only editing needs — units a change would remove in
red, each unit's percentage, a confirm before deleting a range row, Undo — and saves only
the **difference** from what it loaded (`PATCH /api/progress/memorized` for whole pages,
`PUT /api/progress/units` for the mid-page remainders), so a page marked elsewhere since the
editor opened is never deleted. Onboarding sends everything in one all-or-nothing
`POST /api/progress/onboarding` (whole pages, verse ranges and the plan); if the server
cannot undo a half-applied request it answers `ONBOARDING_PARTIAL`, and a deleted account
gets 401.

### Settings: three tabs, one Save

[Settings.jsx](../client/src/pages/Settings.jsx) is the frame: three tabs (Plan, Profile,
Preferences), kept in the address (`?tab=`), and the progress the plan needs. Each tab is a
file in [components/settings/](../client/src/components/settings/).

The plan's controls live in [components/plan/](../client/src/components/plan/) because
Onboarding asks the same questions with the same parts: `PagesPerDay`, `PracticeDays`,
`StartFrom`, `ReviewPace`. [usePlanForm.js](../client/src/hooks/usePlanForm.js) holds them all in
one `plan` object read off the account
([utils/planFields.js](../client/src/utils/planFields.js) says which field of the account is
which) and compares it with the saved one. While they differ,
[SaveBar](../client/src/components/settings/SaveBar.jsx) shows "You have unsaved changes"
with Discard and Save: one save for the page instead of a button per card.

`ReviewPace` offers `light` / `standard` / `strong` (the three `reviewIntensity` presets
the server's `cycleReviewTarget` understands, §4, shown as Relaxed, Balanced and Serious) plus a
**fixed number** of pages a day. Each says how many pages it means for this account
(`paceLoad` in [planOptions.js](../client/src/utils/planOptions.js)), so the choice is made on a
number and not on an adjective. A preset is sent as `reviewIntensity` with `cycleReviewCount: null`, so the server's formula takes
over again; a fixed number is sent as `cycleReviewCount`.

### More options

Three settings that most users never need are folded under "More options": **Review only**
(pauses new pages; a switch, so it applies at once and is not part of the Save bar), how many
of the **newest pages** come back every day (`recentReviewCount`), and where the **review
cycle starts** (`cycleReviewStartPage`). While new pages are paused the folded row says
"Review only": that one changes the whole plan, so it may not be out of sight.

---

## 9. External integrations

### Quran content — [services/mushaf/](../client/src/services/mushaf/), [services/recitation/](../client/src/services/recitation/), [services/tafsir.js](../client/src/services/tafsir.js)

The app serves **no recitation audio and no page text of its own**: those come from public
sources, all called from the browser. Two derived files are committed: the page structure
the server seeds from, and the verse-search index (`client/public/data/search-index.json`,
every verse's words — so the repo *does* hold Quran text; its licence is part of the
audit's H-04 review). The QCF page fonts, self-hosted under `client/public/fonts/qcf/`, are glyph shapes, not text.

- **Page text/layout** comes from the **quran.com API v4** via
  [services/mushaf/verses.js](../client/src/services/mushaf/verses.js) (per-word glyph codes + line
  numbers: the exact-mushaf pipeline described in §6, satisfying the tashkeel requirement NFR-07).
- **Audio**: [services/recitation/files.js](../client/src/services/recitation/files.js) builds the
  address of a verse's file on the `cdn.islamic.network` audio CDN, or on everyayah.com for
  reciters that CDN doesn't carry. 34 reciters are listed in
  [data/reciters.js](../client/src/data/reciters.js); the comments list the editions and folders
  rejected after checking: mislabelled or wrong-qari files, wrong content types, missing or empty
  folders, low bitrates (a real, verified detail worth mentioning, since it shows the integrations
  were actually tested). Some of that CDN's files cannot be served at all, so most CDN reciters
  also name an everyayah folder as a fallback (two have none), used only after the primary has
  spent its retries on the verse being played
  ([versePlayer.js](../client/src/services/recitation/versePlayer.js)). It was chosen by comparing
  bytes, not names: the audio frames are identical to the primary's, so the fallback is
  provably the same recording. `VersePlayer` keeps the next verse ready in a second `<audio>`
  element, which is what makes one verse follow another without a gap.
- **Tafsir (commentary)**: nine editions in
  [data/tafsirEditions.js](../client/src/data/tafsirEditions.js) (one of them i'rab, grammar,
  rather than commentary). Some come per-page from alquran.cloud, others per-ayah from the
  spa5k tafsir files on jsDelivr or from hefzmoyaser.net (with the jsDelivr copy as its
  fallback). A classical tafsir often comments on a whole passage at once; the panel says
  which verses a block covers (`findTafsirRun`).

Two engineering details to point out:
- **In-memory caching.** The pages of the mushaf and the commentaries are remembered in
  size-capped LRU caches ([lruCache.js](../client/src/utils/lruCache.js)),
  so revisiting a page is instant and doesn't re-hit the network, directly supporting the
  < 3s performance target, without growing for ever. Every outside request is bounded by
  [fetchWithTimeout.js](../client/src/utils/fetchWithTimeout.js) (`NetworkError`,
  `RequestTimeoutError`), and a failure goes through `reportLoadFailure` to an error with
  Retry.
- **Corrections are data, not code.** Where the API's line numbers differ from the printed page,
  the verses concerned are a short, individually checked list (`LINE_CORRECTIONS` in
  [verses.js](../client/src/services/mushaf/verses.js)), never a rule that might be wrong
  somewhere else.

### The AI assistant — [../server/controllers/chatController.js](../server/controllers/chatController.js)

A chatbot that answers questions about the app, the user's own plan, and Hifz/Islamic
topics, powered by **Groq** (model `openai/gpt-oss-120b` by default, or the `GROQ_MODEL`
environment variable — Groq retires models, and the one this first used now answers 404).
What makes it more than a generic chatbot:

- **It knows the app.** [../server/chat/appGuide.md](../server/chat/appGuide.md) is a short
  guide to every page, the daily plan and the reader, with step-by-step answers. It is read
  once at boot and sent as part of the system prompt
  ([../server/chat/prompt.js](../server/chat/prompt.js)), which also says where each kind of
  answer must come from and to decline anything unrelated. Keep it current when a feature
  changes — the assistant knows only what the guide says.
- **It links into the app.** The model may mention the app's own paths
  (`/library?page=291`); the widget turns them into react-router links, but only after
  [chatLinks.js](../client/src/utils/chatLinks.js) checks them against a whitelist of pages
  and parameters — model output is never trusted to produce a link on its own.

- **It knows the user's real progress.** Before calling the model
  ([../server/chat/model.js](../server/chat/model.js)), `sendMessage` calls
  `buildProgressSummary(req.user)`
  ([services/progressStats.js](../server/services/progressStats.js)) and injects a
  system message containing the user's streak, pages memorized, pages left, and today's
  exact tasks (a half page with its verse range, the review pages) — instructing the model
  to answer from *that* data and never invent numbers. So "what should I memorize today?"
  gets the same answer the dashboard gives.
- **It fails safe.** If the progress lookup throws, it's caught and the model is told the
  user's data is unavailable right now and must not be guessed — a data hiccup never breaks
  the conversation, and never produces an invented streak.
- **It sees no identity.** The summary holds no name, email or date; a test checks the
  whole outgoing call.
- **It's guarded.** Input validation requires a 1–10 message array, each message a non-empty
  string ≤ 2000 chars. [../server/middleware/chatRateLimit.js](../server/middleware/chatRateLimit.js)
  caps each user at **20 requests / 5 minutes** (a burst limit), and
  [../server/utils/chatBudget.js](../server/utils/chatBudget.js) at **50 messages a UTC day**
  (`CHAT_DAILY_LIMIT`, counted in memory). A reply is capped at 2,048 tokens
  (`CHAT_MAX_TOKENS`) and 20 s (`CHAT_TIMEOUT_MS`, a 504 after that), so nobody can run up
  the external API's cost. The limiters are mounted *after* `protect` so they key on the
  authenticated user id.

---

## 10. Likely professor questions & answers

**Q: Why MongoDB (a document database) instead of a SQL database?**
The data is naturally document-shaped and the access patterns are user-scoped. The dominant
operation is "load everything for *this* user" (their progress, their settings), which maps
cleanly to documents and indexed per-user queries. The schema also evolved a lot during
development (off-days, pause modes, review overrides were all added later) — MongoDB's
flexible schema made that iteration cheap. We don't lean on multi-table joins or
transactions that would favor SQL. Mongoose still gives us schema validation, types, and
indexes on top.

**Q: How does the review scheduling actually work?**
Two buckets. *Recent review* = the N newest pages memorized since the plan started (N is
`recentReviewCount`, or `max(3, min(ceil(dailyNewPages×3), 6))`), reviewed frequently
because they're freshest and most fragile. *Cycle review* = everything else,
rotated through over a window (≈10 days at `standard` intensity), taken
**oldest-reviewed-first** so the page nearest to being forgotten comes up first. The daily
counts come from `cycleReviewTarget`; the selection and de-duplication happen in `planToday`.
(File: [services/dayPlan.js](../server/services/dayPlan.js).)

**Q: How does that map to the Ebbinghaus forgetting curve?**
Ebbinghaus showed memory decays fastest right after learning, then more slowly. So the
schedule front-loads effort onto the freshest pages (the recent bucket, reviewed often) and
spaces out the older, more-stable pages (the cycle bucket). "Oldest-reviewed-first" is the
practical stand-in for "review each item just before it would be forgotten," which is the
point at which a review most strengthens long-term retention. Spaced repetition (Pimsleur,
Leitner) is the formalization of repeating at growing intervals; our cycle length is that
interval, made longer for `light` and shorter for `strong`.

**Q: Isn't this "real" spaced repetition like Anki/SM-2?**
Be honest: not exactly. SM-2 keeps a per-item interval that grows with each successful
recall. Here the intervals are governed by a set-wide rotation speed plus a recent-window
heuristic, not a per-page schedule. It's faithful to the *principle* and is a reasonable,
defensible approximation; we already store `reviewCount` and `lastReviewedDate` per page,
which is exactly the data a true per-page interval algorithm would need as a next step.

**Q: How are passwords stored?**
Hashed with **bcryptjs** at salt strength 10, via a `pre('save')` hook on the User model.
We store only the hash, never the plaintext; the field is `select: false` so it's excluded
from queries by default; login verifies with `bcrypt.compare`. bcrypt is one-way and salted,
so identical passwords produce different hashes and the originals can't be recovered.

**Q: How is session security handled?**
JWTs. On login/register the server signs a token (carrying the user id and its issue time
to the millisecond, `iatMs`) with a server secret, valid 30 days. The browser stores it and
the axios interceptor attaches it as a `Bearer` token on every request. The `protect`
middleware verifies the signature and expiry on protected routes, and refuses a token issued
before the user's last password change or reset. It's hardened with `helmet` (security
headers), a CORS allow-list, a general per-IP limit on the whole API, stricter limits on
sign-in, registration and password reset, a per-account sign-in backoff, and limits on the
chat.

**Q: How are timezones handled?**
Every date comparison is reduced to a `YYYY-MM-DD` string in **UTC** (`dayOf` in
[utils/dates.js](../server/utils/dates.js) calls `toISOString`). "Today," "memorized today,"
"reviewed today," and streak gaps are all compared as UTC date strings. This keeps behavior consistent regardless of where the server
or user is, and avoids the classic bug where "today" flips at the wrong local midnight. The
honest trade-off: a user far from UTC sees the day roll over at UTC midnight rather than
their own — acceptable for this app, and fixable later by storing a per-user timezone.

**Q: Why one `UserProgress` document per page instead of an array of pages on the User?**
Because the scheduling needs *per-page* history — `memorizedDate`, `lastReviewedDate`,
`reviewCount` — and needs to sort/filter by those. Per-page documents let MongoDB index and
sort them (e.g. by `lastReviewedDate`) efficiently, and marking one page updates one small
document. An array on the User would mean rewriting a 600-element array on every single tap
and would make "sort pages by staleness" awkward. The unique `{userId, pageNumber}` index
also lets the database guarantee no duplicates.

**Q: How would you scale it?**
Several honest levers: (1) the per-user queries are already indexed, which is the main thing
that matters as users grow; (2) the API is stateless (JWT, no server session), so it scales
horizontally behind a load balancer; (3) `QuranMetadata` is tiny and static, so it could be
cached in memory or even shipped as a constant; (4) the heavy Quran text/audio is served by
external CDNs, not us, and is cached client-side; (5) the frontend is already split by
route, with recharts and the search index loaded on demand. The next steps would be
pagination/projection on the few list endpoints, moving the in-memory rate-limit and chat
counters to a shared store before running a second instance, and an always-on server
instead of the free tier that sleeps.

**Q: How do rest days and the streak interact?**
`offDays` are weekdays the user excused. On those days `getToday` returns no tasks and
writes nothing; the dashboard's `POST /api/progress/checkin` moves `lastActiveDate` to today
so the chain survives. The streak only resets when a *real*
(non-off) day passes with no activity — `isStreakContinued` checks each in-between day for
exactly that.

**Q: What happens when someone finishes the whole Quran (Hafiz)?**
`planToday` sees that all 604 pages are fully memorized (`isHafiz`; a partly memorized page
doesn't count), stops assigning new pages, and switches the review target to a Hafiz-specific
schedule (e.g. `standard` reviews 60 pages/day; `strong`
covers all 604 in a week). The dashboard shows a congratulations banner instead of a "new
memorization" column.

**Q: How does the onboarding tour work, and why driver.js instead of building it yourself?**
[driver.js](https://driverjs.com) draws the dimmed-overlay-with-a-spotlight effect and
handles scroll-into-view, Esc-to-close, and step navigation — all fiddly DOM/positioning
work that would be its own small project to get right. The app only supplies *which*
elements to highlight (via stable `data-tour="…"` attributes) and the title/body text per
step (see [dashboardTour.js](../client/src/services/tour/dashboardTour.js) and
[libraryTour.js](../client/src/services/tour/libraryTour.js)). Each tour filters its step list
down to elements that actually exist *and* are laid out before launching, so it never
spotlights empty space for a user missing that feature (e.g. a Hafiz has no "new
memorization" column). Each tour is gated by its own one-time `localStorage` flag
(`seenDashboardTour`, `seenLibraryTour`, …) so it never replays — except via the `?tour=1`
escape hatch used for demoing it again.

**Q: Why does the self-test live inside the normal Library page instead of a separate
memorize screen?**
An earlier version did split them — a `?mode=memorize` URL flag swapped the sidebar between
"reading controls" and "memorize controls" on the same page. In practice the self-test and
method checklist turned out to be useful on every visit, not just a dedicated session, so
they were merged into one always-available sidebar (§6) rather than kept behind a mode
switch. The one-reader design was kept either way: self-test, the method checklist, and the
mark-done flow all share the existing page's audio playback, verse selection, tafsir panel,
and RTL layout, instead of re-implementing them in a second component — avoiding two
near-identical readers that would drift apart over time.

**Q: How is the code organised, and how do you keep it that way?**
In layers with one direction: on the client `data → utils → services → hooks → components →
pages`, on the server `utils → services → controllers → routes`. Rules are plain functions with
tests, state is in hooks, drawing is in components. Two things keep it that way without anybody
remembering to: the lint refuses an import that goes up a layer, and a file, a function or a
condition that grows past a limit (300 lines a file on both sides). Before December 2026 the
reader was one component of 3,400 lines of code and the plan a controller of 1,300; how they were
taken apart without changing what the app does is in the progress log of
[IMPROVEMENT_PLAN.md](IMPROVEMENT_PLAN.md): the old and the new version were driven side by side
with the same random actions, and everything they answered and showed was compared.

**Q: Where would I point to prove a given requirement is met?**
Use [FEATURES.md](FEATURES.md) — it maps every FR-01–13 and NFR-01–07 to a specific file and
function. This guide explains the *how* and *why* behind those mappings.

---

### A 60-second verbal summary (for the defense)

> "It's a React frontend and an Express/MongoDB backend that talk over a REST API with JWT
> auth — passwords bcrypt-hashed, tokens attached by an axios interceptor and verified by a
> `protect` middleware. The data model is one document per user-page, which records when each
> page was memorized and last reviewed. The core engine, `planToday`, turns that history
> into a daily plan: new pages up to the user's goal, plus two review buckets — recent pages
> reviewed often, older pages cycled oldest-first — which operationalizes the Ebbinghaus
> forgetting curve and spaced repetition. All dates are compared in UTC to stay
> timezone-safe, rest days preserve the streak, and Quran text/audio plus an AI assistant
> that's aware of the user's real progress round out the experience."

---

## 11. Glossary

Quick plain-language definitions of the terms used throughout this guide.

### Domain terms (the subject matter)

- **Quran** — the Islamic scripture. In the standard printed layout it is exactly **604
  pages**, which is why page numbers in this app run 1–604.
- **Mushaf** — a physical (or here, digital) copy of the Quran laid out in pages. The
  Library reader in this app shows the mushaf page by page. The CSS class for the Quranic
  text is even named `.mushaf-text`.
- **Surah** — a chapter of the Quran. There are 114, of very different lengths, so a single
  page can contain the end of one surah and the start of another (that's why
  `QuranMetadata` stores a `surahs` *array* per page).
- **Ayah** — a verse (a single numbered sentence/unit within a surah). Audio and per-verse
  tafsir are addressed at the ayah level.
- **Juz** — one of the **30** roughly equal parts the Quran is traditionally divided into
  (each ≈ 20 pages). The Progress page visualizes memorization as a 30-Juz grid.
- **Muraja'ah** (مراجعة) — systematic *revision/review* of already-memorized Quran. The
  "review" tasks in this app are exactly this: keeping memorized pages fresh.
- **Hafiz** — someone who has memorized the *entire* Quran. In code this is the
  `isHafiz` state: no new pages remain, so the app switches to review-only
  and shows a congratulations banner.
- **Tashkeel** — the diacritical marks (short-vowel and pronunciation signs) written above
  and below Arabic letters. Correct tashkeel is essential for reciting the Quran accurately,
  which is why the reader draws each page with the printed mushaf's own per-page QCF glyph
  fonts, so every mark sits exactly as printed; Uthmani text in Amiri Quran / Scheherazade
  New is used only outside the page (the tafsir preview, search).

### Technical terms (the engineering)

- **REST** — a convention for building web APIs where the client acts on *resources* using
  standard HTTP verbs (GET to read, POST to create, PUT to update, DELETE to remove) and
  exchanges JSON. This app's whole `client ↔ server` boundary is REST, e.g.
  `GET /api/progress/today`.
- **JWT (JSON Web Token)** — a small, digitally *signed* token the server hands out at
  login. It carries a little data (here, the user id and its issue time) and an expiry, and the
  signature lets the server later confirm it issued the token without storing any session on
  its side. The browser sends it on every request as a `Bearer` token.
- **bcrypt** — a deliberately slow, one-way *password hashing* algorithm with a built-in
  random *salt*. "One-way" means you can't reverse a hash back to the password; you can only
  hash a login attempt and compare. The slowness and salt make large-scale guessing attacks
  impractical. (This project uses the `bcryptjs` implementation.)
- **Optimistic UI** — updating the interface *immediately* as if an action succeeded,
  instead of waiting for the server's reply, then quietly reconciling (or offering Undo) if
  needed. The dashboard does this when you mark a page complete — the card flips to "Done"
  at once, so the app feels instant.
- **Spaced repetition** — a learning technique where you review material at *increasing*
  intervals over time rather than cramming. Each well-timed review strengthens long-term
  memory, so you retain more with less total effort. It's the principle behind this app's
  review scheduling (formalized historically by Pimsleur 1967 and the Leitner system 1972).
- **Ebbinghaus forgetting curve** — Hermann Ebbinghaus's finding (1885) that memory of newly
  learned material decays roughly exponentially over time *unless* it's reinforced — fastest
  right after learning, then more slowly. It's the *why* behind spaced repetition: review
  freshly learned pages often (steepest decay) and older, more-stable pages less often.

## Keyboard shortcuts must work on any keyboard layout

Match letter shortcuts with `isShortcutKey` from `client/src/utils/shortcutKeys.js`,
never with a bare `e.key === 'p'`.

`e.key` is the character the reader's **layout produces**. On an Arabic layout the
physical <kbd>P</kbd> key emits `'ح'`; on Russian it emits `'з'`, on Greek `'π'`.
A shortcut written as `e.key === 'p'` therefore does nothing at all for a large
share of this app's readers — silently, with no error to notice. `e.code` names
the **physical** key (`'KeyP'`) and ignores the layout entirely.

The helper accepts either, deliberately:

```js
import { isShortcutKey } from '../utils/shortcutKeys';

if (isShortcutKey(e, 'p')) selectTool('pen');
```

- `e.code` is what rescues non-Latin layouts.
- `e.key` keeps the letter the reader **sees printed on the key** on AZERTY and
  Dvorak, and covers IMEs and on-screen keyboards, where `e.code` can be empty.

`shortcutValue(e, { p: 'pen', h: 'highlighter' })` does the same for a whole map.

**Digits go through the same helper** — `isShortcutKey(e, '1')` — which has a
separate rule for them, because the number row drifts too: AZERTY types
`& é " '` unshifted (the digit needs Shift), the macOS Arabic layout types the
Arabic-Indic `١ ٢ ٣ ٤`, and Persian / Urdu layouts type `۱ ۲ ۳ ۴`. A digit
matches on any of:

- `e.code` `'Digit1'` — the physical number-row key, whatever it types;
- `e.key` `'1'`, `'١'` or `'۱'` — the digit in any of the three scripts (this is
  also what catches the numpad with NumLock on, and on-screen keyboards);
- `e.code` `'Numpad1'` **only while it types a character** — with NumLock off
  the numpad keys are End / ArrowDown / PageDown / ArrowLeft and must stay
  navigation keys (two of them turn the page).

Never fire a digit shortcut with Ctrl / Alt / Meta held — Ctrl+1…9 switches
browser tabs and must reach the browser un-prevented. Shift is fine (AZERTY needs
it). Skip `e.repeat`, or holding the key runs a toggle over and over. The reader's
annotation tools (1 pen, 2 highlighter, 3 eraser, 4 text note, beside P / H / E / T)
are the worked example: `DRAW_TOOLS` in
[data/readerOptions.js](../client/src/data/readerOptions.js) carries each tool's `key` and `num`,
and [useReaderKeys.js](../client/src/hooks/reader/useReaderKeys.js) tries both through this
helper.

**Not affected:** `Escape`, `ArrowLeft` / `ArrowRight`, `PageUp` / `PageDown`.
Their `e.key` is already identical on every layout, so match those on `e.key` as
before — adding `e.code` there would only add noise.

Verify a shortcut the honest way: switching the UI language changes i18n, not the
keyboard layout, and proves nothing. Dispatch an event that carries a non-Latin
character on the right physical key — `key: 'ح'` with `code: 'KeyP'`, or for a digit
`key: '&'` (AZERTY) or `key: '١'` (Mac Arabic) with `code: 'Digit1'` — and assert
the action actually happened.

## The shared timer — one clock for every page

The stopwatch / countdown / clock in the Library sidebar and on the Dashboard is
**one** timer, not two widgets that happen to look alike. Five decisions make that
true, and each is a pattern worth knowing:

- **Wall-clock maths, never tick counting.** A run is `{ startedAt, accumulated }`
  ([utils/timerCore.js](../client/src/utils/timerCore.js)): elapsed time is
  `accumulated + (Date.now() - startedAt)`. A background tab's timers fire once a
  second at best (Chrome can stretch them to once a minute), so adding 1 every
  tick would drift by exactly that much. Here the tick only decides how often the
  screen *looks* at the clock; whenever it looks, the answer is right.
- **A store outside React.** [services/timer/timerStore.js](../client/src/services/timer/timerStore.js)
  holds the state in a plain class; the provider ([context/TimerContext.jsx](../client/src/context/TimerContext.jsx))
  only hands out the store object, which never changes. Components read it through
  `useSyncExternalStore` hooks ([hooks/useTimer.js](../client/src/hooks/useTimer.js))
  that return the exact text they show, so a readout re-renders once a second and
  the reader never re-renders for the clock at all. Same idea as the zoom (`PageZoom`, §6).
- **localStorage + the `storage` event.** The state survives reloads and route
  changes and works without an account. Every other tab gets a `storage` event when
  one tab writes, so two tabs can never show two different timers.
- **One tab chimes.** When a countdown ends, *every* open tab reacts (its screen
  reader hears it, a reciting Library tab can pause), but only one plays the chime.
  The claim ([claimOnce.js](../client/src/services/timer/claimOnce.js)) is a Web Lock
  (`navigator.locks`), which the browser grants atomically across tabs. Reading localStorage
  alone isn't enough, since each tab sees the others' writes slightly late. A hidden tab waits
  1.2 s before claiming, so a visible one wins.
- **Audio is unlocked by a click.** Browsers refuse to start sound a page wasn't
  asked for. The chime is a Web Audio bell ([services/chime.js](../client/src/services/chime.js))
  whose `AudioContext` is created by the Start click; after a reload, the reader's
  next click or key press anywhere re-unlocks it. It's a separate audio path from
  the recitation's `<audio>` elements, so it never interrupts them.

Both places show the same component, [TimeTool.jsx](../client/src/components/timer/TimeTool.jsx),
inside a folding section whose closed row still shows the running time.

## Verse search — a local index that lands on exact glyphs

The Library's search (the Search button by the page navigation, `/` or Ctrl+K) finds
words, phrases, references ("2:255", "البقرة 255") and surah names, then steps through
every occurrence with a bar of ‹ 3 / 47 › and Done. Four decisions are worth knowing:

- **A committed index, not a search API.** The mushaf has no Quran *text* — it draws
  glyphs from per-page fonts. [seed/fetchSearchIndex.js](../server/seed/fetchSearchIndex.js)
  is a one-time generator (like `fetchQuranStructure.js`) that writes
  `client/public/data/search-index.json`: every verse's words in their modern (imla'i)
  spelling, with tashkeel, in **word-position order**. Because word *i* of a verse is
  exactly the glyph the reader tags `data-word-position = i + 1`, a hit is reported as
  `{ ord, from, to }` and tints the right glyphs. The generator doesn't assume that — it
  fetches the reader's own word data for all 604 pages and fails on any mismatch.
- **Normalise both sides the same way.** [utils/arabicText.js](../client/src/utils/arabicText.js)
  strips tashkeel and Quranic marks and unifies spelling variants (alef forms, hamza
  seats, ى/ي, ة/ه) in the index *and* in the query, so typing with or without vowels
  meets the text on the same letters. Matching is consecutive words inside one verse,
  with the last word allowed to be half-typed.
- **Lazy and cheap.** The index (~1.3 MB, ~260 KB gzipped) is fetched the first time
  search opens; [services/quranSearch.js](../client/src/services/quranSearch.js) turns
  it into flat typed arrays (one token id per word), yielding to the browser every 250
  verses so building it is never a long task. After that a keystroke's search is a scan
  of ~78k integers: a few milliseconds, so no Web Worker is needed.
- **The bar takes the navbar's band.** The page fits the window by design (§6, Zoom), so
  the occurrence bar ([SearchFindBar.jsx](../client/src/components/search/SearchFindBar.jsx))
  may not take room from it or float over text. It replaces the navbar while it is up —
  the strip the height budget already reserves — so the page's size and position never
  change. Its arrows follow the book: the LEFT one is "next" in both languages.

## Recent pages — what counts as "read"

The search box, with nothing typed, lists the pages the reader recently read ("Page 291 ·
Al-Isra · 2 hours ago"), and the panel shows the last few as chips under the pager.
The hard part is not the list but deciding what goes in it:

- **Time on the page, not visits.** [hooks/useRecentPageTracker.js](../client/src/hooks/useRecentPageTracker.js)
  counts a page as read after ~8 seconds of *visible* time (a background tab isn't
  being read), or at once when the reader does something on it — selects a verse,
  annotates, bookmarks, ticks it, reveals a verse in the self-test. Flipping, the
  scrubber and a quick look never reach the list. A two-page spread is one entry.
- **The recitation is the exception.** While it plays and the page follows it, the
  pages it turns to are passed through, not read — none counts by time. The page where
  listening *stops* is recorded. Turning by hand while it plays hands the pages back to
  the reader, and they count normally again.
- **One small store, shared by every tab.** [services/recentPages.js](../client/src/services/recentPages.js)
  keeps the list in localStorage (`recentPages`: `{ pages, page, at }`, newest first,
  at most 12; reading a page again replaces any older entry sharing a page with it: the rules
  are in [utils/recentPages.js](../client/src/utils/recentPages.js)). It works signed out, and the `storage` event keeps every tab's list in step. It does
  not follow the reader to another device. `lastMushafPage` (where the Library opens)
  still follows every turn; whenever the page on screen has counted as read, the two
  agree.
- **The clock lives in the lists.** The "2 hours ago" labels re-render every 30 s, but
  only the list components subscribe to that clock
  ([hooks/useRecentPages.js](../client/src/hooks/useRecentPages.js)), so the Library
  itself never re-renders for it.

## Plumbing every page relies on

Small, shared pieces that most changes touch. Each exists because a specific failure
happened without it.

**Server**
- **Error codes.** Every error reply is `{ success: false, code, message }` with a stable
  `code` ([middleware/errorCode.js](../server/middleware/errorCode.js) fills one in for any
  status that lacks it). The client never parses messages; it maps codes to its own
  sentences in both languages ([utils/apiError.js](../client/src/utils/apiError.js)).
- **Logging without leaking.** `logError` ([utils/errorResponse.js](../server/utils/errorResponse.js))
  logs a refused value's *class, code and field names* — never the value (a racing sign-up's
  duplicate-key error carries the email). Groq failures are logged by class, status, request
  id and cause chain, never the body, which can quote the user's words.
- **Shutdown.** [utils/shutdown.js](../server/utils/shutdown.js) drains in-flight requests and
  closes Mongo on SIGTERM, which Render sends on every deploy.
- **Mail.** [utils/mailer.js](../server/utils/mailer.js) is the one seam for email
  (`EMAIL_TRANSPORT`): `none`, or `console` for development (refused in production). A real
  provider is one more entry there.
- **The assistant sees no identity.** The progress summary sent to Groq holds no name, email
  or date ([chatController.js](../server/controllers/chatController.js)); a test checks the
  outgoing body. What each outside service receives is inventoried in
  [docs/legal/README.md](legal/README.md), next to the unpublished privacy-policy and terms
  drafts.

**Client**
- **Load failures are never silent.** Every loader's `catch` calls `reportLoadFailure(err, what)`
  ([utils/reportError.js](../client/src/utils/reportError.js)): a failed request is logged
  with what failed and how, anything else goes to `reportError` — the single hook an error
  service (Sentry) would plug into. The screen then shows an error with Retry, never an
  empty "none yet".
- **Requests are bounded.** Axios times out reads at 20 s and writes at 60 s; requests to
  other hosts go through [utils/fetchWithTimeout.js](../client/src/utils/fetchWithTimeout.js),
  which throws `NetworkError` or `RequestTimeoutError` so callers can tell them apart.
- **Crashes stay in their region.** [ErrorBoundary.jsx](../client/src/components/ErrorBoundary.jsx)
  wraps the tasks, the timer, the to-do, the reader's sidebar and panels, the chat. Given a
  *function* as children it renders it inside the boundary, so values computed while
  rendering that region (the dashboard's task lists, the tafsir paragraphs) crash the region,
  not the page. Data that the page's own render needs is checked as it arrives instead
  (bookmarks, the annotation summary).
- **Storage never throws.** [utils/safeStorage.js](../client/src/utils/safeStorage.js) wraps
  localStorage (private windows and blocked storage throw) and lists every key the app
  keeps, sorted into the person's (cleared on sign-out) and the device's (kept).
- **Dialogs.** [hooks/useDialog.js](../client/src/hooks/useDialog.js) gives every modal and
  sheet its first focus, a focus trap, Escape and an inert background, and returns focus
  where it came from.
- **Shortcuts.** [utils/shortcutKeys.js](../client/src/utils/shortcutKeys.js) matches a key by
  `e.code` or `e.key` (see "Keyboard shortcuts" above) and holds the Settings switch that
  turns single-key shortcuts off (WCAG 2.1.4).
- **Titles and share cards.** [hooks/usePageTitle.js](../client/src/hooks/usePageTitle.js)
  names each page in both languages; [siteMeta.js](../client/siteMeta.js) feeds the build's
  share cards, `robots.txt` and, with `VITE_SITE_URL` (on Vercel, its production URL when
  that is unset), the sitemap and canonical links.
- **Loading less up front.** Each page is its own chunk; the locale JSON is fetched for the
  active language only (a small script `vite.config.js` adds to `index.html` starts that
  fetch alongside the entry chunk); recharts loads with the chart; the UI fonts are
  self-hosted ([src/fonts.css](../client/src/fonts.css)) rather than fetched from Google.
- **Headers.** [client/vercel.json](../client/vercel.json) sets the security headers
  (`frame-ancestors 'none'` is already enforced), cache rules and a *report-only*
  Content-Security-Policy, to be enforced once it has been watched in production. Its
  `connect-src` and `media-src` name the API (`https://quran-tracker-api.onrender.com`)
  and every Quran and audio host: change `VITE_API_URL` or add an outside host, and that
  header has to change with it.
