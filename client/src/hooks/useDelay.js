import { useEffect, useState } from 'react';

const createDelay = () => {
  let timer = null;
  const cancel = () => clearTimeout(timer);
  return {
    cancel,
    start: (act, ms) => {
      cancel();
      timer = setTimeout(act, ms);
    },
  };
};

// One thing put off until later: `start(act, ms)` takes the place of the one before, `cancel()` calls it off,
// and so does leaving the page.
export function useDelay() {
  const [delay] = useState(createDelay);
  useEffect(() => delay.cancel, [delay]);
  return delay;
}
