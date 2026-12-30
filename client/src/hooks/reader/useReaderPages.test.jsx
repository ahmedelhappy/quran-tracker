import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { BrowserRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReaderPages } from './useReaderPages';

const open = (address, { isWide = true } = {}) => {
  window.history.replaceState(null, '', address);
  return renderHook(() => useReaderPages({ isWide }), { wrapper: BrowserRouter }).result;
};
const address = () => window.location.pathname + window.location.search;
// The same, with every render kept, and the router's own way to go somewhere.
const watch = (start) => {
  window.history.replaceState(null, '', start);
  const renders = [];
  const { result } = renderHook(() => {
    const nav = useReaderPages({ isWide: true });
    renders.push(nav);
    return { nav, navigate: useNavigate() };
  }, { wrapper: BrowserRouter });
  return { result, renders };
};

describe('useReaderPages', () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(cleanup);

  describe('which page it opens on', () => {
    it('the one in the address, whatever was open last', async () => {
      localStorage.setItem('lastMushafPage', '77');
      const nav = open('/library?page=50');
      expect(nav.current).toMatchObject({ currentPage: 50, landed: true });
      act(() => nav.current.landOn(3));
      expect(nav.current.currentPage).toBe(50);
    });

    it('then the last one open, which it does not overwrite on the way', async () => {
      localStorage.setItem('lastMushafPage', '77');
      const nav = open('/library');
      await waitFor(() => expect(nav.current).toMatchObject({ currentPage: 77, landed: true }));
      expect(localStorage.getItem('lastMushafPage')).toBe('77');
    });

    it('then the one it is told', async () => {
      const nav = open('/library');
      expect(nav.current.landed).toBe(false);
      act(() => nav.current.landOn(12));
      await waitFor(() => expect(nav.current).toMatchObject({ currentPage: 12, landed: true }));
    });

    it('without passing by page 1, which would load it and remember it as the last one', async () => {
      localStorage.setItem('lastMushafPage', '77');
      const { result, renders } = watch('/library');
      await waitFor(() => expect(result.current.nav.landed).toBe(true));
      expect(renders.filter((nav) => nav.landed).map((nav) => nav.currentPage)).not.toContain(1);
    });

    it("and the same again when Library is pressed in the menu: the reader's place is not lost", async () => {
      const { result, renders } = watch('/library?page=50');
      act(() => { result.current.navigate('/library'); });
      await waitFor(() => expect(address()).toBe('/library?page=50'));
      await waitFor(() => expect(result.current.nav).toMatchObject({ currentPage: 50, landed: true }));
      expect(renders.filter((nav) => nav.landed).every((nav) => nav.currentPage === 50)).toBe(true);
      expect(localStorage.getItem('lastMushafPage')).toBe('50');
    });

    it('also where the browser lets nothing be stored', async () => {
      const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
      const { result } = watch('/library?page=50');
      act(() => { result.current.navigate('/library'); });
      await waitFor(() => expect(address()).toBe('/library?page=50'));
      expect(result.current.nav).toMatchObject({ currentPage: 50, landed: true });
      blocked.mockRestore();
    });

    it('and the rest of the address stays: ?tour=1 is still there for the tour to see', async () => {
      localStorage.setItem('lastMushafPage', '77');
      const nav = open('/library?tour=1');
      await waitFor(() => expect(nav.current.currentPage).toBe(77));
      expect(address()).toBe('/library?tour=1&page=77');
    });
  });

  describe('turning', () => {
    it('counts every press, also the ones that come before the page has changed', async () => {
      const nav = open('/library?page=50');
      const { goNext } = nav.current; // as a listener from an older render would hold it
      act(() => { goNext(); goNext(); goNext(); });
      await waitFor(() => expect(nav.current).toMatchObject({ currentPage: 53, turnDir: 'fwd' }));
      act(() => { nav.current.goPrev(); });
      await waitFor(() => expect(nav.current).toMatchObject({ currentPage: 52, turnDir: 'back' }));
    });

    it('stops at both ends, and says that it did not turn', () => {
      const nav = open('/library?page=604');
      expect(nav.current).toMatchObject({ atLast: true, atFirst: false });
      act(() => { expect(nav.current.goNext()).toBe(false); });
      expect(nav.current.currentPage).toBe(604);
    });

    it('goes by pairs in a spread, from its right-hand page', async () => {
      localStorage.setItem('mushafView', 'double');
      const nav = open('/library?page=50');
      expect(nav.current.visiblePages).toEqual([49, 50]);
      act(() => { nav.current.goToPage(100); });
      await waitFor(() => expect(nav.current.visiblePages).toEqual([99, 100]));
      act(() => { nav.current.goNext(); });
      await waitFor(() => expect(nav.current.visiblePages).toEqual([101, 102]));
    });

    it('shows one page where there is no room for two', () => {
      localStorage.setItem('mushafView', 'double');
      expect(open('/library?page=50', { isWide: false }).current.visiblePages).toEqual([50]);
    });

    it('hands out the same functions after a turn, so that nothing that uses them runs again', async () => {
      const nav = open('/library?page=50');
      const { landOn, goToPage } = nav.current;
      act(() => { goToPage(51); });
      await waitFor(() => expect(nav.current.currentPage).toBe(51));
      expect(nav.current.landOn).toBe(landOn);
      expect(nav.current.goToPage).toBe(goToPage);
    });
  });

  it('the half of a spread that was used last counts until the page turns', async () => {
    localStorage.setItem('mushafView', 'double');
    const nav = open('/library?page=49');
    act(() => nav.current.setActivePage(50));
    expect(nav.current.activePage).toBe(50);
    act(() => { nav.current.goNext(); });
    await waitFor(() => expect(nav.current.activePage).toBe(51));
  });

  it('the page field follows the page, and puts back what is not one', async () => {
    const nav = open('/library?page=50');
    for (const typed of ['', '0', '605', '12.5']) {
      act(() => nav.current.setPageInput(typed));
      act(() => nav.current.commitPageInput());
      expect(nav.current.pageInput).toBe('50');
    }
    act(() => nav.current.setPageInput('300'));
    act(() => nav.current.commitPageInput());
    await waitFor(() => expect(nav.current).toMatchObject({ currentPage: 300, pageInput: '300' }));
  });
});
