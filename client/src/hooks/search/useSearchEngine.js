import { useEffect, useState } from 'react';
import { loadSearchEngine } from '../../services/quranSearch';
import { reportLoadFailure } from '../../utils/reportError';

// The index of the Quran's words, loaded the first time it is wanted.
//   engine    null until it is there
//   failure   why it could not be loaded (utils/reportError.js), until `retry` or the next time the
//             box is opened
export function useSearchEngine(isWanted) {
  const [engine, setEngine] = useState(null);
  const [failure, setFailure] = useState(null);
  if (!isWanted && failure) setFailure(null);

  const isMissing = isWanted && !engine && !failure;
  useEffect(() => {
    if (!isMissing) return undefined;
    let isCancelled = false;
    loadSearchEngine()
      .then((loaded) => { if (!isCancelled) setEngine(loaded); })
      .catch((err) => {
        const kind = reportLoadFailure(err, 'the search index');
        if (!isCancelled) setFailure(kind);
      });
    return () => { isCancelled = true; };
  }, [isMissing]);

  return { engine, failure, retry: () => setFailure(null) };
}
