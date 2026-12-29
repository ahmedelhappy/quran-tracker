import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { act, renderHook, waitFor, cleanup } from '@testing-library/react';
import { useBookmarks } from './useBookmarks';
import { bookmarksAPI } from '../../services/api';
import { reportError, reportLoadFailure } from '../../utils/reportError';

const showToast = vi.fn();
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));
vi.mock('../useToast', () => ({ useToast: () => ({ showToast }) }));
vi.mock('../../services/api', () => ({ bookmarksAPI: { list: vi.fn(), add: vi.fn(), update: vi.fn(), remove: vi.fn() } }));
vi.mock('../../utils/reportError', () => ({ reportError: vi.fn(), reportLoadFailure: vi.fn() }));

const props = { signedIn: true, targetPage: 50, noteRead: () => {} };
const listReturns = (data) => bookmarksAPI.list.mockResolvedValueOnce({ data: { success: true, data } });

describe('useBookmarks: the list is checked as it arrives', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(cleanup);

  it('keeps the bookmarks it can draw and reports the rest', async () => {
    listReturns([
      { _id: 'a', pageNumber: 50, label: 'ok' },
      null,
      { _id: 5, pageNumber: 'nine' },
      { _id: 'b', pageNumber: 700 },
      { _id: 'c', pageNumber: 2 },
    ]);
    const { result } = renderHook(() => useBookmarks(props));
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    expect(result.current.list.map((b) => b._id)).toEqual(['a', 'c']);
    expect([...result.current.pages]).toEqual([50, 2]);
    expect(result.current.isFailed).toBe(false);
    expect(reportError).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ what: 'bookmarks', dropped: 3 }));
  });

  it('treats a reply that is not a list, or holds no list at all, as a failed load', async () => {
    for (const body of [{ success: true, data: { not: 'a list' } }, { success: true }, '<!doctype html>']) {
      vi.clearAllMocks();
      bookmarksAPI.list.mockResolvedValueOnce({ data: body });
      const { result, unmount } = renderHook(() => useBookmarks(props));
      await waitFor(() => expect(result.current.isFailed).toBe(true));
      expect(reportLoadFailure).toHaveBeenCalledWith(expect.any(Error), 'bookmarks');
      unmount();
    }
  });

  it('an add whose reply holds no bookmark changes nothing and says so', async () => {
    listReturns([{ _id: 'a', pageNumber: 50, label: '' }]);
    bookmarksAPI.add.mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => useBookmarks(props));
    await waitFor(() => expect(result.current.list).toHaveLength(1));
    await act(() => result.current.add());
    expect(result.current.list.map((b) => b._id)).toEqual(['a']);
    expect(showToast).toHaveBeenLastCalledWith(expect.anything(), 'error');
  });

  it('asks for nothing while signed out', () => {
    const { result } = renderHook(() => useBookmarks({ ...props, signedIn: false }));
    expect(bookmarksAPI.list).not.toHaveBeenCalled();
    expect(result.current.list).toEqual([]);
  });
});

describe('useBookmarks: a change is shown at once and taken back if it fails', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(cleanup);
  const mark = (_id, pageNumber, label = '') => ({ _id, pageNumber, label });
  const refused = (data) => Object.assign(new Error('409'), { isAxiosError: true, response: { status: 409, data } });
  const show = async (list) => {
    listReturns(list);
    const { result } = renderHook(() => useBookmarks(props));
    await waitFor(() => expect(result.current.list).toHaveLength(list.length));
    return result;
  };
  const ids = (result) => result.current.list.map((b) => `${b._id}${b.pageNumber}${b.label}`);
  const confirm = (result) => act(async () => { result.current.confirmProps.onConfirm(); });

  it('renames, and puts the old name back when the new one is taken', async () => {
    const result = await show([mark('a', 5, 'one')]);
    bookmarksAPI.update.mockResolvedValueOnce({ data: { data: mark('a', 5, 'two') } });
    await act(() => result.current.rename(result.current.list[0], ' two '));
    expect(bookmarksAPI.update).toHaveBeenLastCalledWith('a', { label: 'two' });
    expect(ids(result)).toEqual(['a5two']);
    bookmarksAPI.update.mockRejectedValueOnce(refused({}));
    await act(() => result.current.rename(result.current.list[0], 'three'));
    expect(ids(result)).toEqual(['a5two']);
    expect(showToast).toHaveBeenLastCalledWith('library.bookmarks.duplicateName', 'error');
  });

  it('asks before a move, and once whether to replace the unnamed one already there', async () => {
    const result = await show([mark('a', 5), mark('b', 9, 'kept'), mark('c', 50)]);
    act(() => result.current.askToMove(result.current.list[1], 50));
    expect(result.current.confirmProps).toMatchObject({ isOpen: true, title: 'library.bookmarks.changeTitle' });
    act(() => result.current.askToMove(result.current.list[0], 50));
    expect(result.current.confirmProps).toMatchObject({ title: 'library.bookmarks.replaceTitle', isDanger: true });

    bookmarksAPI.update.mockResolvedValueOnce({ data: { data: mark('a', 50), replaced: mark('c', 50) } });
    await confirm(result);
    expect(bookmarksAPI.update).toHaveBeenLastCalledWith('a', { pageNumber: 50, replace: true });
    expect(ids(result)).toEqual(['b9kept', 'a50']);
  });

  it('puts both back when a replace fails, and asks again when another device got there first', async () => {
    const result = await show([mark('a', 5), mark('c', 50)]);
    act(() => result.current.askToMove(result.current.list[0], 50));
    bookmarksAPI.update.mockRejectedValueOnce(new Error('down'));
    await confirm(result);
    expect(ids(result)).toEqual(['a5', 'c50']);

    const other = await show([mark('a', 5)]);
    act(() => other.current.askToMove(other.current.list[0], 50));
    bookmarksAPI.update.mockRejectedValueOnce(refused({ conflict: mark('z', 50) }));
    await confirm(other);
    expect(ids(other)).toEqual(['a5']);
    expect(other.current.confirmProps.title).toBe('library.bookmarks.replaceTitle');
  });

  it('removes after asking, and Restore in the toast makes it again', async () => {
    const result = await show([mark('a', 5, 'one')]);
    act(() => result.current.askToRemove(result.current.list[0]));
    bookmarksAPI.remove.mockResolvedValueOnce({});
    await confirm(result);
    expect(ids(result)).toEqual([]);
    bookmarksAPI.add.mockResolvedValueOnce({ data: { data: mark('new', 5, 'one') } });
    await act(() => showToast.mock.lastCall[2].action.onClick());
    expect(bookmarksAPI.add).toHaveBeenLastCalledWith({ pageNumber: 5, label: 'one' });
    expect(ids(result)).toEqual(['new5one']);
  });
});
