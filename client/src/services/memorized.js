// What the account has memorized: read, and changed by the progress editor.
import { coverageFromProgress, splitCoverageForSave, toVerseKeyRanges } from '../utils/unitRanges';
import { progressAPI } from './api';

// { juz, pages, coverage, all }: the Juz summary, the numbers of the pages with anything memorized on
// them, the same as merged verse ranges (exact where a page is known in part, or saving from it would
// round the part up to a page), and the reply they come from.
export const readMemorized = async () => {
  const [juz, all] = await Promise.all([progressAPI.getJuzProgress(), progressAPI.getAllProgress()]);
  const { memorizedPages = [], partialPages = [] } = all.data.data;
  return {
    juz: juz.data.data,
    pages: memorizedPages,
    coverage: coverageFromProgress(memorizedPages, partialPages),
    all: all.data.data,
  };
};

// Saves a change of it: the verses `added` and the verses `removed`, as merged ranges.
//
// Only what the reader CHANGED is sent. Saving the whole selection as a replace deleted every page the
// editor did not show: one marked elsewhere since it loaded, or everything when the load had failed
// (H-02). What was not touched keeps its dates, reviews and verse segments.
//
// Whole pages go through the page delta in one request (a page entirely added was empty before; one
// entirely removed is empty now); the mid-page remainders, a Hizb boundary or a half page, go through
// the units endpoint as verse ranges, removals first. Ranges are merged, so a whole Hizb of quarters
// costs one request, not four.
//
// An error says with `isPartlySaved` whether an earlier request of the same save had gone through.
export const saveMemorizedChange = async ({ added, removed }) => {
  const [add, remove] = [added, removed].map(splitCoverageForSave);
  const changeVerses = (action, ranges) =>
    toVerseKeyRanges(ranges).map((ref) => () => progressAPI.updateUnits({ action, unit: 'verses', ref }));
  const requests = [
    ...(add.fullPages.length || remove.fullPages.length
      ? [() => progressAPI.changeMemorized({ add: add.fullPages, remove: remove.fullPages })]
      : []),
    ...changeVerses('remove', remove.leftovers),
    ...changeVerses('add', add.leftovers),
  ];
  let saved = 0;
  try {
    for (const send of requests) {
      await send();
      saved += 1;
    }
  } catch (error) {
    throw Object.assign(error, { isPartlySaved: saved > 0 });
  }
};
