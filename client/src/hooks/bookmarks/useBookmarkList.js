import { useEffect, useState } from 'react';
import { bookmarksAPI } from '../../services/api';
import { isUsable } from '../../utils/bookmarks';
import { reportError, reportLoadFailure } from '../../utils/reportError';

const readList = async () => {
  const list = (await bookmarksAPI.list()).data?.data;
  // No list at all (an HTML page from a misrouted request, say) is a failed load too, not "no
  // bookmarks".
  if (!Array.isArray(list)) throw new Error('Unexpected bookmarks payload');
  const usable = list.filter(isUsable);
  if (usable.length !== list.length) {
    reportError(new Error('Bookmarks the reader cannot show were left out'), {
      source: 'load', what: 'bookmarks', dropped: list.length - usable.length,
    });
  }
  return usable;
};

// The account's bookmarks. An account feature, so nothing is asked for while signed out.
//   isFailed   the last read failed. That used to show "none yet", which reads as "you have none"
//              (M-14).
export function useBookmarkList(signedIn) {
  const [list, setList] = useState([]);
  const [isFailed, setIsFailed] = useState(false);
  const [round, setRound] = useState(0);
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn);
    setList([]);
    setIsFailed(false);
  }

  useEffect(() => {
    if (!signedIn) return undefined;
    let isOld = false;
    readList().then((read) => {
      if (isOld) return;
      setList(read);
      setIsFailed(false);
    }, (error) => {
      reportLoadFailure(error, 'bookmarks');
      if (!isOld) setIsFailed(true);
    });
    return () => { isOld = true; };
  }, [signedIn, round]);

  return {
    list, setList, isFailed,
    // `isCleared` empties the list at once (Retry after the panel crashed: drawing the same list again
    // would only crash again).
    reload: ({ isCleared = false } = {}) => {
      if (isCleared) setList([]);
      setRound((n) => n + 1);
    },
  };
}
