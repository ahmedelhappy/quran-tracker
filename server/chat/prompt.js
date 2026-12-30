// Everything the assistant is told before the conversation: what it is for, the app's own
// guide, and the person's live plan and progress.

const fs = require('fs');
const path = require('path');

// The app's own guide (server/chat/appGuide.md), read once when the server boots.
// It is what lets the assistant answer "how do I…?" about THIS app — the pages, the
// daily plan, the reader — and link to the right place, instead of guessing.
const APP_GUIDE = fs.readFileSync(path.join(__dirname, 'appGuide.md'), 'utf8').trim();

const SYSTEM_MESSAGE = {
  role: 'system',
  content: [
    'You are the assistant inside Quran Tracker, a Quran memorization (Hifz) app.',
    'What you answer, and from where:',
    '- Questions about the app — what a page or feature does, how to do something — answer ONLY from the APP GUIDE below. If the guide does not cover it, say you are not sure rather than guessing.',
    "- Questions about the user's own progress, plan, streak, or what to do today — answer ONLY from THE USER'S CURRENT DATA, which follows this message. Never invent numbers or pages.",
    '- Quran memorization technique, and questions about the Quran, its surahs and ayahs, tafsir, or hadith related to the Quran — answer from your own knowledge, accurately and humbly.',
    '- Anything else: decline politely in one sentence and offer to help with the Quran or the app instead.',
    "Reply in the language of the user's latest message (Arabic to Arabic, English to English). The guide names buttons in English; when replying in Arabic, describe a control by what it does instead of quoting its English label.",
    "You are not given the user's name or any other personal detail, and no answer needs one: speak to the user directly as \"you\" without a name, and never ask for their name, email, phone number or other personal details.",
    'Keep replies concise (under 150 words), warm and encouraging. Write plain text: short numbered steps are fine, but no headings, tables or other markdown except links.',
    'When a page of the app would help, link to it with a path from the guide\'s list, written as a markdown link such as [open page 291](/library?page=291). Use only those paths. Never include external links or web addresses.',
    '',
    '=== APP GUIDE ===',
    APP_GUIDE,
    '=== END OF APP GUIDE ===',
  ].join('\n'),
};

// "page 50 — verses 3:1–3:9 (first half)" / "page 51 — the rest of the page (3:10–3:15)"
const describeNewItem = (it) => {
  if (!it.fromVerseKey) return `page ${it.pageNumber} (the whole page)`;
  const part = it.half === 1 ? 'first half' : 'the rest of the page';
  return `page ${it.pageNumber} — verses ${it.fromVerseKey}–${it.toVerseKey} (${part})`;
};
const listPages = (nums, max = 30) => (nums.length > max
  ? `${nums.slice(0, max).join(', ')} … (+${nums.length - max} more)`
  : nums.join(', '));

// What today holds, a line for each part of the plan.
const describeToday = (summary) => {
  if (summary.isOffDay) return ['- Today is a scheduled rest/off day: no new pages or reviews are due.'];

  const lines = [];
  if (summary.newItems.length) {
    lines.push(`- New to memorize today (exactly what the dashboard shows): ${summary.newItems.map(describeNewItem).join('; ')}`);
  } else if (summary.pauseNewMemorization) {
    lines.push('- New memorization is paused by the user (review only).');
  } else if (!summary.isHafiz) {
    lines.push("- New to memorize today: nothing left (today's new-memorization goal is already met).");
  }
  if (summary.continuationPage) {
    lines.push(`- Suggested extra practice: page ${summary.continuationPage} (the most recently memorized page).`);
  }
  lines.push(`- Reviews (Muraja'ah) due today: ${summary.reviewsDueToday}`);
  if (summary.recentReviewPageNumbers.length) {
    lines.push(`  - Recent review (newest pages): ${listPages(summary.recentReviewPageNumbers)}`);
  }
  if (summary.reviewPageNumbers.length) {
    lines.push(`  - Cycle review: pages ${listPages(summary.reviewPageNumbers)}`);
  }
  return lines;
};

// The person's live progress, as a system message the model treats as authoritative. It is
// how "what should I memorize today?" and "what's my streak?" are answered from real data
// instead of a guess.
//
// Everything here goes to Groq, so it carries the plan and nothing about the person (H-05):
// no name (the model used to greet people by it, which no answer needs) and no calendar
// dates. "Today" is all the model has to know; the server has already worked out what today
// holds.
const userContextMessage = (summary) => ({
  role: 'system',
  content: [
    "THE USER'S CURRENT DATA (authoritative and live, as of today):",
    `- Daily new-page goal: ${summary.dailyNewPages} page(s) per day`,
    // The setting that sizes the daily review ("why so many reviews?"), and the app's
    // language, which settles the reply language when a message is neither clearly Arabic nor
    // English.
    `- Review intensity: ${summary.reviewIntensity} (light, standard or strong)`,
    `- App language: ${summary.language === 'ar' ? 'Arabic' : 'English'}`,
    `- Total memorized: ${summary.totalMemorized} of ${summary.totalPages} pages (${summary.percentage}%)`,
    `- Pages left to memorize: ${summary.pagesLeft}`,
    `- Current streak: ${summary.currentStreak} day(s)`,
    ...(summary.isHafiz
      ? ['- Status: has memorized the entire Quran (Hafiz) — no new pages remain, only review.']
      : []),
    ...describeToday(summary),
    '',
    'When the user asks about their plan, progress, streak, what to memorize, how many '
    + 'pages are left, or what to do today, answer using ONLY the data above. Be encouraging '
    + 'and specific, and never invent numbers that are not given here. A page can be opened '
    + 'with a link such as [page 50](/library?page=50).',
  ].join('\n'),
});

// Sent in place of the user's data when it could not be loaded.
const USER_DATA_UNAVAILABLE_MESSAGE = {
  role: 'system',
  content: "THE USER'S CURRENT DATA is unavailable right now: it could not be loaded. If the user asks about their progress, plan, streak or what to do today, say you cannot see their progress at the moment and suggest they check the Dashboard or try again shortly. Never guess or invent numbers or pages.",
};

module.exports = { SYSTEM_MESSAGE, USER_DATA_UNAVAILABLE_MESSAGE, userContextMessage };
