import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { progressAPI } from '../../services/api';
import { begin, emptyLedger, end, taskState, tick, untick } from '../../utils/taskLedger';
import { useToast } from '../useToast';

// A Hafiz can have 87 reviews in a day: all of them sent in the same moment is a burst that the
// server's rate limit would refuse.
const AT_ONCE = 4;

// Runs `job` over `items` a few at a time. Resolves to the items it worked for.
const inBatches = async (items, job) => {
  const queue = [...items];
  const done = [];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (await job(item)) done.push(item);
    }
  }));
  return done;
};

const isMemorizedAlready = (error) =>
  error.response?.status === 409 && error.response.data?.code === 'ALREADY_MEMORIZED';

// Ticking the tasks of today's plan off, and taking that back. A task is { type, pageNumber,
// segment }; `segment` only on a half-page plan, where it says which verses to record.
export function useTaskMarking({ setStreak, reloadTasks }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [ledger, setLedger] = useState(emptyLedger);
  const [reviewsTicked, setReviewsTicked] = useState(0); // one by one
  const [markingAll, setMarkingAll] = useState(false);
  const stateOf = (task) => taskState(ledger, task);
  const say = (messageKey) => showToast(t(messageKey), 'error');

  // Answers true when it is done, false when it failed, and null when there was nothing to do (a
  // second press while the first is out). What a failure says is up to the caller.
  const complete = async (task) => {
    const { done, busy } = stateOf(task);
    if (done || busy) return null;
    const { type, pageNumber, segment } = task;
    setLedger((prev) => begin(prev, task));
    try {
      const res = await progressAPI.markComplete({ pageNumber, type, ...(segment && { segment }) });
      setLedger((prev) => tick(prev, task));
      setStreak(res.data?.data?.newStreak);
      return true;
    } catch (error) {
      // Memorized already: a retried request whose first try did land, or a mark made in another
      // tab. The task is done.
      if (type !== 'new' || !isMemorizedAlready(error)) return false;
      setLedger((prev) => tick(prev, task, { madeElsewhere: true }));
      return true;
    } finally {
      setLedger((prev) => end(prev, task));
    }
  };

  // Answers whether the server took it back.
  const undo = async (task) => {
    try {
      const res = await progressAPI.uncomplete({ pageNumber: task.pageNumber, type: task.type });
      setLedger((prev) => untick(prev, task));
      setStreak(res.data?.data?.currentStreak);
      return true;
    } catch {
      return false;
    }
  };

  return {
    stateOf,
    isDone: (task) => stateOf(task).done,
    hasDone: ledger.done.size > 0,
    reviewsTicked,
    markingAll,
    onComplete: async (task) => {
      const done = await complete(task);
      if (done === false) say('dashboard.failedMark');
      else if (done && task.type === 'review') setReviewsTicked((n) => n + 1);
    },
    onUndo: async (task) => {
      if (!stateOf(task).canUndo) return;
      setLedger((prev) => begin(prev, task));
      const undone = await undo(task);
      setLedger((prev) => end(prev, task));
      if (!undone) say('dashboard.failedUndo');
    },
    // Every review left, in one go: one message for the lot, with one Undo.
    completeAll: async (tasks) => {
      setMarkingAll(true);
      const done = await inBatches(tasks, complete);
      setMarkingAll(false);
      if (done.length < tasks.length) say('dashboard.failedMark');
      if (!done.length) return;
      showToast(t('dashboard.allMarkedReviewed', { count: done.length }), 'success', {
        action: {
          label: t('dashboard.undo'),
          onClick: async () => {
            const back = await inBatches(done, undo);
            if (back.length < done.length) say('dashboard.failedUndo');
          },
        },
      });
    },
    // Counts the page without spending today's goal on it: the plan has another in its place.
    onAlreadyKnow: async (task) => {
      const { done, busy } = stateOf(task);
      if (done || busy) return;
      setLedger((prev) => begin(prev, task));
      try {
        await progressAPI.markComplete({ pageNumber: task.pageNumber, type: 'new', alreadyKnow: true });
        await reloadTasks();
        setLedger((prev) => ({ ...emptyLedger, busy: prev.busy })); // it is another plan now
        showToast(t('dashboard.knownToast', { number: task.pageNumber }), 'success');
      } catch {
        say('dashboard.failedMark');
      } finally {
        setLedger((prev) => end(prev, task));
      }
    },
  };
}
