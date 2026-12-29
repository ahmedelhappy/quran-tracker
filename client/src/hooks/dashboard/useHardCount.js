import { useEffect, useState } from 'react';
import { annotationsAPI } from '../../services/api';
import { reportLoadFailure } from '../../utils/reportError';

// How many verses and pages are marked hard, and the first page with one, for the way there. An
// extra: nothing is missing from the day without it, so a failure is only logged.
export function useHardCount() {
  const [hard, setHard] = useState({ count: 0, firstPage: null });
  useEffect(() => {
    annotationsAPI.listByKind('hard').then((res) => {
      const list = res.data?.data ?? [];
      if (list.length) setHard({ count: list.length, firstPage: Math.min(...list.map((a) => a.pageNumber)) });
    }).catch((error) => reportLoadFailure(error, 'the hard-verses count'));
  }, []);
  return hard;
}
