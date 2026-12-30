import { useCallback, useState } from 'react';

const valueIn = (kept, stay) => (kept.stay === stay ? kept.value : stay.initial);

// State that belongs to something: the page on screen, an answer of the search, the account. It starts
// over whenever that changes, also when it changes back.
//
// The value is kept together with the stay it was set in, so one from an earlier stay is simply not it and
// nothing has to be cleared. (Clearing it, with `if (seen !== owner) setValue(initial)` while rendering, can
// be lost: React forgets a state set during a render when an update of that same state, one that changed
// nothing, is still in its queue. A page turn is a transition, which leaves such an update waiting.)
// For the same reason a late answer that sets it after its stay is over changes nothing.
export function useStateFor(owner, initial) {
  const [stay, setStay] = useState({ number: 0, owner, initial });
  if (!Object.is(stay.owner, owner)) setStay({ number: stay.number + 1, owner, initial });

  const [kept, setKept] = useState({ stay, value: initial });
  const set = useCallback((next) => setKept((current) => {
    if (current.stay.number > stay.number) return current;
    const before = valueIn(current, stay);
    const value = typeof next === 'function' ? next(before) : next;
    return current.stay === stay && Object.is(value, before) ? current : { stay, value };
  }), [stay]);
  return [valueIn(kept, stay), set];
}
