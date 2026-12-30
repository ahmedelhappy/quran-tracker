// The plan as its controls edit it (components/plan), and the account's fields that keep it.
//
//   pages        new pages a day
//   offDays      the days of the week without new pages, in JavaScript's numbers
//   direction    'fromStart' | 'fromEnd': the end of the mushaf that new pages come from
//   startPage    a page that they start from instead, or null
//   pace, count  how fast what is memorized comes round again: a pace, or 'fixed' with `count` pages a day
//   recent       how many of the newest pages come back every day; null leaves the number to the server
//   cycleStart   the page that the round starts from, or null
export const NEW_PLAN = {
  pages: 1, offDays: [], direction: 'fromStart', startPage: null, pace: 'standard', count: 5, recent: null, cycleStart: null,
};

export const planOf = (user) => ({
  pages: user?.dailyNewPages ?? NEW_PLAN.pages,
  offDays: [...(user?.offDays ?? NEW_PLAN.offDays)].sort(),
  direction: user?.memorizationDirection ?? NEW_PLAN.direction,
  startPage: user?.newMemorizationStartPage ?? null,
  pace: user?.cycleReviewCount != null ? 'fixed' : user?.reviewIntensity ?? NEW_PLAN.pace,
  count: user?.cycleReviewCount ?? NEW_PLAN.count,
  recent: user?.recentReviewCount ?? null,
  cycleStart: user?.cycleReviewStartPage ?? null,
});

// All but the start of the round, which is sent only when it moves.
export const accountFieldsOf = ({ pages, offDays, direction, startPage, pace, count, recent }) => ({
  dailyNewPages: pages,
  offDays,
  memorizationDirection: direction,
  newMemorizationStartPage: startPage,
  recentReviewCount: recent,
  ...(pace === 'fixed' ? { cycleReviewCount: count } : { reviewIntensity: pace, cycleReviewCount: null }),
});
