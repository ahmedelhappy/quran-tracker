import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bookmarksAPI } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { bookmarkFrom, inOrder, unnamedOn } from '../../utils/bookmarks';
import { useFmtNum } from '../useFmtNum';
import { useToast } from '../useToast';
import { confirmText } from './confirmText';
import { useBookmarkList } from './useBookmarkList';

const isConflict = (error) => error.response?.status === 409;

// The reader's account-saved bookmarks: adding, renaming in place, moving one to the page being read,
// removing. Each is shown at once and taken back if it cannot be saved; a move or a removal asks first
// (`confirmProps`, for a ConfirmModal) and offers Restore in the toast that follows.
//
//   targetPage            the page an add or a move acts on (the active page of a spread)
//   draft                 the name typed for a new one
//   rowRef(id)            for a row of the list, so that the focus can go back to one of its buttons
export function useBookmarks({ signedIn, targetPage, noteRead }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { showToast } = useToast();
  const { list, setList, isFailed, reload } = useBookmarkList(signedIn);
  const [draft, setDraft] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [asking, setAsking] = useState(null); // { kind: 'move' | 'replace' | 'remove', bookmark, page? }
  const rowsRef = useRef(new Map());
  const pages = useMemo(() => new Set(list.map(({ pageNumber }) => pageNumber)), [list]);

  const change = (id, changes) => setList((now) => now.map((b) => (b._id === id ? { ...b, ...changes } : b)));
  // A 409: the name is taken on that page or, for one without a name, the page has an unnamed bookmark.
  const sayTaken = (label, page) =>
    showToast(label ? t('library.bookmarks.duplicateName') : t('library.bookmarks.unnamedTaken', { n: fmtNum(page) }), 'error');
  const sayFailed = () => showToast(t('common.error'), 'error');
  const sayRestored = (isBack) =>
    showToast(t(isBack ? 'library.bookmarks.restored' : 'library.bookmarks.restoreFailed'), isBack ? 'success' : 'error');

  // Puts the focus back on one of a row's buttons once the list has re-rendered (after a rename, a move
  // that re-sorted the row, a confirm). Rename stands in for a button that is gone; nothing happens once
  // the row is.
  const focusAction = (id, action) => requestAnimationFrame(() => {
    const find = (name) => rowsRef.current.get(id)?.querySelector(`[data-bm-action="${name}"]`);
    (find(action) ?? find('rename'))?.focus();
  });

  const create = async (pageNumber, label) => {
    const added = bookmarkFrom(await bookmarksAPI.add({ pageNumber, ...(label && { label }) }));
    setList((now) => inOrder([...now, added]));
  };
  // Answers whether it was added.
  const add = async () => {
    if (isAdding) return false;
    noteRead();
    setIsAdding(true);
    const label = draft.trim();
    try {
      await create(targetPage, label);
      setDraft('');
      showToast(t('library.bookmarks.added', { n: fmtNum(targetPage) }), 'success');
      return true;
    } catch (error) {
      if (isConflict(error)) sayTaken(label, targetPage);
      else showToast(apiErrorMessage(error, t), 'error');
      return false;
    } finally {
      setIsAdding(false);
    }
  };

  // One that was removed or replaced, made again on the same page under the same name. It gets a new
  // id, and can fail (its name was used again since).
  const recreate = ({ pageNumber, label }) => create(pageNumber, label).then(() => true, () => false);

  const remove = async (bookmark) => {
    setList((now) => now.filter((b) => b._id !== bookmark._id));
    try {
      await bookmarksAPI.remove(bookmark._id);
      showToast(t('library.bookmarks.removed'), 'success', {
        action: { label: t('library.bookmarks.restore'), onClick: async () => sayRestored(await recreate(bookmark)) },
      });
    } catch {
      setList((now) => inOrder([...now, bookmark]));
      sayFailed();
    }
  };

  const rename = async (bookmark, typed) => {
    const label = typed.trim();
    if (label === (bookmark.label ?? '')) return;
    change(bookmark._id, { label });
    try {
      change(bookmark._id, bookmarkFrom(await bookmarksAPI.update(bookmark._id, { label })));
    } catch (error) {
      change(bookmark._id, { label: bookmark.label });
      if (isConflict(error)) sayTaken(label, bookmark.pageNumber);
      else sayFailed();
    }
  };

  // Back to the page it came from and, if it had replaced one there, that one too (after the move back,
  // so the page's one unnamed place is free again).
  const undoMove = async (bookmark, replaced) => {
    try {
      const saved = bookmarkFrom(await bookmarksAPI.update(bookmark._id, { pageNumber: bookmark.pageNumber }));
      setList((now) => inOrder(now.map((b) => (b._id === saved._id ? saved : b))));
      sayRestored(replaced ? await recreate(replaced) : true);
    } catch {
      sayRestored(false);
    }
  };
  // `isReplacing`: the unnamed bookmark already on that page goes; the server swaps them in one request.
  const move = async (bookmark, page, isReplacing) => {
    const occupant = isReplacing ? unnamedOn(list, page, bookmark) : null;
    const arrive = (changes, replacedId) => setList((now) => inOrder(now
      .filter((b) => b._id !== replacedId)
      .map((b) => (b._id === bookmark._id ? { ...b, ...changes } : b))));
    arrive({ pageNumber: page }, occupant?._id);
    focusAction(bookmark._id, 'move');
    try {
      const res = await bookmarksAPI.update(bookmark._id, { pageNumber: page, ...(isReplacing && { replace: true }) });
      const { replaced } = res.data;
      arrive(bookmarkFrom(res), replaced?._id);
      showToast(t('library.bookmarks.moved', { n: fmtNum(page) }), 'success', {
        action: { label: t('library.bookmarks.restore'), onClick: () => undoMove(bookmark, replaced) },
      });
    } catch (error) {
      // Only this move is taken back, on the list as it is NOW: a rename or a removal that finished
      // meanwhile has already reached the server.
      setList((now) => {
        const back = now.map((b) => (b._id === bookmark._id ? bookmark : b));
        const isMissing = occupant && !back.some((b) => b._id === occupant._id);
        return inOrder(isMissing ? [...back, occupant] : back);
      });
      // Another device put an unnamed bookmark there since the list loaded: ask to replace it.
      if (isConflict(error) && error.response.data?.conflict) setAsking({ kind: 'replace', bookmark, page });
      else if (isConflict(error)) sayTaken(null, page);
      else sayFailed();
    }
  };

  // Moving asks once: usually a plain "Change … to page N?", or, for an unnamed bookmark landing where
  // an unnamed one already is, whether to replace that.
  const askToMove = (bookmark, page) => {
    if (bookmark.pageNumber === page) return;
    const isTaken = !bookmark.label && unnamedOn(list, page, bookmark);
    setAsking({ kind: isTaken ? 'replace' : 'move', bookmark, page });
  };
  const confirmProps = {
    isOpen: asking != null,
    onClose: () => {
      // Back to the button that asked: its row may have moved or been drawn again meanwhile.
      if (asking) focusAction(asking.bookmark._id, asking.kind === 'remove' ? 'remove' : 'move');
      setAsking(null);
    },
    onConfirm: () => {
      const { kind, bookmark, page } = asking;
      if (kind === 'remove') remove(bookmark);
      else move(bookmark, page, kind === 'replace');
    },
    ...(asking && confirmText(asking, { t, fmtNum })),
  };

  return {
    list, pages, isFailed, reload,
    draft, setDraft, add, isAdding,
    rename, askToMove, askToRemove: (bookmark) => setAsking({ kind: 'remove', bookmark }),
    confirmProps, focusAction,
    rowRef: (id) => (el) => { rowsRef.current.set(id, el); return () => rowsRef.current.delete(id); },
  };
}
