# UI/UX audit and overhaul, December 2026

Every screen of the live version (`main`) was shot and measured before any change, then
reworked on `ui/ux-overhaul`. It follows on from [UI_UX_REVIEW.md](UI_UX_REVIEW.md), which
moved explanations into hints and left the layout work as proposals.

**How it was measured:** 26 routes and states, 1440 / 768 / 390 px, light and dark, English
and Arabic (308 full-page shots), plus 32 deeper states (each onboarding step, dialogs,
reader panels). On every shot: axe-core (WCAG 2.2 AA + best practice), touch target sizes,
sideways overflow, word count, font sizes and heading order.

## 1. Where it stood

| Measure (live version) | Result |
|---|---|
| Contrast failures over 308 shots | 2,395 |
| All axe findings | 2,750 |
| Controls smaller than 24 px, English light shots | 511 |
| Phone: where today's plan starts | 1,395 px down, about 1.7 screens |
| Phone: where the mushaf page starts in the reader | 930 px down, under the audio bar |
| Different colour classes in the code | 445, with four different "brand greens" |
| Font sizes in use | 14, five of them under 12 px |
| Page background colours | 3, two of them under a star pattern |

**In one line:** the features are strong, but every feature sits on screen at the same volume,
so nothing leads. The phone view is the desktop page stacked in one column.

## 2. Principles used for the fixes

1. **One job per screen.** The thing the person came for is first and biggest.
2. **One filled button per area.** Everything else is outline, text or an icon.
3. **Show on demand.** Options appear when opened, not all at once.
4. **Say it once.** No repeated labels, badges, numbers or buttons.
5. **Same part, same look.** One card, one button set, one switch, one page header.
6. **Thumb first on phones.** Main navigation at the bottom, 44 px targets, nothing over content.
7. **Undo instead of "are you sure".** Confirm only what cannot be undone.

## 3. Findings and fixes

Severity: **H** blocks or slows a main task, **M** adds effort or doubt, **L** polish.

### Everywhere (G)

| # | Sev | Finding | Fix |
|---|---|---|---|
| G1 | H | Grey and teal text fails contrast on every page | One palette of named colours, every text pair at 4.5:1 or better in both themes |
| G2 | H | Phone navigation hides behind a menu icon; five taps deep for a page change | Bottom tab bar with the four main pages |
| G3 | H | The chat bubble covers content on every page and the audio bar in the reader | The assistant opens from the top bar; nothing floats over content |
| G4 | M | Targets of 16 to 20 px (hints, links, footer) | 24 px minimum with a mouse, 44 px on touch |
| G5 | M | Uppercase, wide-spaced 10 px labels | Sentence case, 12 px minimum |
| G6 | M | Star pattern and three page colours behind busy cards | One quiet background; the pattern stays on sign-in only |
| G7 | M | Five button styles, four greens, cards with and without borders or shadows | Shared Button, Card, Field, Switch, Segmented and PageHeader parts |
| G8 | M | Header: language, theme, gear and avatar all compete; the active link sits 1 px off | One account menu holds profile, settings, theme, language and log out |
| G9 | L | Footer takes 140 px on every page, says 2025 | One slim line with the current year |
| G10 | L | Error toast is white on light red, 4.1:1 | Toasts use the new danger and brand colours |
| G11 | L | Decorative icons and emoji repeat what the words say | Removed, or one icon per card |

### Landing (L) and About (A)

| # | Sev | Finding | Fix |
|---|---|---|---|
| L1 | H | Privacy, Terms and Contact links go nowhere | Contact opens email; the two legal links wait until the pages exist |
| L2 | M | "Arabic and English, light and dark" is said four times | Said once |
| L3 | M | Three hero buttons | Two: start, and read the mushaf |
| L4 | M | "Spaced repetition algorithms… Retention 92%" is not what the app does | Plain, true description of the review cycle |
| L5 | M | The hero picture is a made-up card, not the product | A small, real "today" list |
| L6 | L | No call to action at the end of the page | One closing button |
| A1 | L | Logo and name repeated three times, internal wording about requirements | One header, shorter text |

### Sign in, register, reset (S)

| # | Sev | Finding | Fix |
|---|---|---|---|
| S1 | M | "Show password" is a 16 px target | 44 px button inside the field |
| S2 | M | The password rule only appears after a mistake | Shown under the field from the start, ticks off as you type |
| S3 | M | Demo account must be typed by hand | One button signs in to it |
| S4 | M | Login and register use different cards, labels and button colours | Same frame for all four pages |
| S5 | L | "Join thousands" cannot be shown to be true | Replaced |
| S6 | L | Placeholder text at 1.7:1 | Readable placeholders |

### Onboarding (O)

| # | Sev | Finding | Fix |
|---|---|---|---|
| O1 | H | Step 1 asks four questions on one long page | One topic per step: memorized, pace, review and start |
| O2 | M | A welcome page with one button, then a fake 2.5 s "building" screen | Both removed |
| O3 | M | A beginner has to know to press Continue with nothing selected | The button says "Start from zero" until something is picked |
| O4 | M | The finish estimate comes two steps after the choice that sets it | It updates next to the daily goal |
| O5 | L | The last step repeats the choices and adds four tips | A short summary, each line editable |

### Dashboard (D)

| # | Sev | Finding | Fix |
|---|---|---|---|
| D1 | H | The plan is below a greeting, three stat cards, a timer and a to-do | The plan is first; the rest moves beside it (desktop) or below it (phone) |
| D2 | H | Seven filled "Mark as complete" buttons in a column | A round check at the start of each row, like any to-do list |
| D3 | H | "Mark all" fires one toast per page, up to 19, and cannot be undone in one go | One toast with Undo for the whole list |
| D4 | M | The first thing to do with a new page (open it) is the smallest link on the card | "Memorize" is the button; marking it done is the check |
| D5 | M | No sign of how far today has come | "3 of 21 done" with a bar |
| D6 | M | "Recent" badge on every review row | Two short groups: recent pages, and from your cycle |
| D7 | M | "How to memorize" appears three times | Once |
| D8 | L | Tip of the day and a quote | The verse stays, the tip card goes |

### Progress (P) and Leaderboard (B)

| # | Sev | Finding | Fix |
|---|---|---|---|
| P1 | M | "0%" on 23 grey tiles, unreadable at 2.4:1 | Percent only on the Juz in progress |
| P2 | M | Two edit buttons for the same job | One |
| P3 | M | The activity map of a new account is one column of squares and looks broken | Always a full half year |
| P4 | M | Three half-empty cards for three numbers | One strip |
| P5 | M | Locked badges at half opacity | Readable text, plus what is left to reach them |
| P6 | L | The green band exists on two pages only | Same page header everywhere |
| P7 | L | A chart with a single point | Shown from two days of data |
| P8 | L | An empty strip under the footer | Fixed |
| B1 | M | The board is a stack of cards that a screen reader cannot read as a table | A real table |

### Settings (T)

| # | Sev | Finding | Fix |
|---|---|---|---|
| T1 | M | Two fields called "Display name" | "Name" and "Public name" |
| T2 | M | An unknown tab in the address shows an empty page | Falls back to Profile |
| T3 | M | Three password boxes always open | Opens from "Change password" |
| T4 | M | Language is set in two tabs; Theme and Help are nearly empty tabs | One Preferences tab |
| T5 | M | Review pace: four cards with three text styles each | One list of choices, one line each |
| T6 | M | Practice days are seven loose checkboxes | Seven day chips |
| T7 | L | Settings opened with a doubled heading and icon in every group | One heading per group |

### Quran Library (R)

| # | Sev | Finding | Fix |
|---|---|---|---|
| R1 | H | Phone: ten sections of tools come before the mushaf page | The page is first; tools open in a sheet |
| R2 | H | Phone: the audio bar takes a quarter of the screen and covers the first or last lines | A slim docked player; speed, pause, repeat and reciter behind one button |
| R3 | H | Phone: the edge tabs sit on top of the page number and Search | Replaced by labelled buttons |
| R4 | M | Verse actions open on top of the verse they are about | On phones they dock at the bottom |
| R5 | M | Page shown as "50 / 604" and again in a box under it | One editable page number |
| R6 | M | Ten sections of equal weight in the side panel | Grouped: go to, bookmarks, practice, my notes; the rest folded |
| R7 | M | The mushaf text is small on phones because of wide margins | Narrower margins, larger text |
| R8 | L | Footer and page caption repeat what the page already shows | Removed in the reader |

## 4. Result

_Filled in when the work is finished: the same measurements on the new version, and what is left._
