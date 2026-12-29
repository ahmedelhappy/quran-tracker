// What was ticked on today's plan, on this screen.
//
// One key per TASK, not per page: on a half-page plan the two halves of a page are two tasks
// (today's, and the other one offered under "Want more?"), and keyed by page alone, finishing one
// showed the other as done without recording it (H-03).
//
// Undo is offered on a page's MOST RECENT new completion only. The server's undo takes back the
// page's latest one (it restores what that completion saved) and can't be told which half: with
// both done here, undoing the earlier would really remove the later. So the earlier half is done
// without an Undo until the later one is undone. Reviews are whole pages, each with its own.
//
//   task   { type: 'new' | 'review', pageNumber, segment }
export const taskKey = ({ type, pageNumber, segment }) =>
  (type === 'new' ? `new-${pageNumber}-${segment?.fromVerseKey ?? 'full'}` : `review-${pageNumber}`);

// Stands for a completion of the page that was not made by this screen, and so matches no task.
const MADE_ELSEWHERE = 'made-elsewhere';

const plus = (set, item) => new Set(set).add(item);
const minus = (set, item) => new Set([...set].filter((x) => x !== item));

export const emptyLedger = {
  done: new Set(),
  busy: new Set(),       // a request is out
  newInOrder: new Map(), // page → the keys of its new tasks done here, oldest first
};

const withOrder = (ledger, pageNumber, change) => {
  const newInOrder = new Map(ledger.newInOrder);
  newInOrder.set(pageNumber, change(newInOrder.get(pageNumber) ?? []));
  return newInOrder;
};

export const begin = (ledger, task) => ({ ...ledger, busy: plus(ledger.busy, taskKey(task)) });
export const end = (ledger, task) => ({ ...ledger, busy: minus(ledger.busy, taskKey(task)) });

// `madeElsewhere`: the server says the page is memorized already, so which completion it holds as the
// latest is not known here, and no half of the page may offer an Undo that could take back the other.
export const tick = (ledger, task, { madeElsewhere = false } = {}) => {
  const key = taskKey(task);
  const last = madeElsewhere ? [key, MADE_ELSEWHERE] : [key];
  return {
    ...ledger,
    done: plus(ledger.done, key),
    newInOrder: task.type === 'new'
      ? withOrder(ledger, task.pageNumber, (keys) => [...keys.filter((k) => !last.includes(k)), ...last])
      : ledger.newInOrder,
  };
};

export const untick = (ledger, task) => {
  const key = taskKey(task);
  return {
    ...ledger,
    done: minus(ledger.done, key),
    newInOrder: task.type === 'new'
      ? withOrder(ledger, task.pageNumber, (keys) => keys.filter((k) => k !== key))
      : ledger.newInOrder,
  };
};

export const taskState = (ledger, task) => {
  const key = taskKey(task);
  const latest = task.type === 'new' ? ledger.newInOrder.get(task.pageNumber)?.at(-1) : undefined;
  return { done: ledger.done.has(key), busy: ledger.busy.has(key), canUndo: latest === undefined || latest === key };
};
