import { useCallback, useEffect, useState } from 'react';
import { reportLoadFailure } from '../utils/reportError';

// What a screen reads when it opens, and again when `read` changes (keep it stable: a function outside
// the component, or useCallback) or `reload` is called.
//   data        what the last read that worked answered, null before one did; it stays on screen while
//               it is read again, and when that fails
//   isLoading   a read is on its way
//   failure     how the last one failed: 'request' or 'content' (utils/reportError.js), else null
// Only the newest read counts: an older one that answers late is dropped.
export function useLoad(read, what) {
  const [round, setRound] = useState(0);
  const [settled, setSettled] = useState({ data: null });

  useEffect(() => {
    let isOld = false;
    const settle = (result) => { if (!isOld) setSettled((prev) => ({ data: prev.data, failure: null, ...result, read, round })); };
    read().then(
      (data) => settle({ data }),
      (error) => settle({ failure: reportLoadFailure(error, what) }),
    );
    return () => { isOld = true; };
  }, [read, round, what]);

  const isLoading = settled.read !== read || settled.round !== round;
  return {
    data: settled.data,
    isLoading,
    failure: isLoading ? null : settled.failure,
    reload: useCallback(() => setRound((n) => n + 1), []),
  };
}
