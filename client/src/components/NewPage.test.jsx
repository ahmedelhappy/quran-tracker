import { useEffect, useRef, useState } from 'react';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import NewPage from './NewPage';

const Page = ({ title, to, children }) => (
  <main id="main-content"><h1>{title}</h1><Link to={to}>go</Link>{children}</main>
);
const AutoField = () => {
  const ref = useRef(null);
  useEffect(() => { ref.current.focus(); }, []);
  return <input ref={ref} aria-label="field" />;
};
// A page whose code arrives later than the address changes.
let ready;
const Slow = () => {
  const [on, setOn] = useState(false);
  useEffect(() => { ready = () => setOn(true); }, []);
  return on ? <Page title="Slow" to="/a" /> : <p>Loading</p>;
};

const Back = () => {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>back</button>;
};

const App = () => (
  <MemoryRouter initialEntries={['/a']}>
    <NewPage />
    <Routes>
      <Route path="/a" element={<Page title="First" to="/b" />} />
      <Route path="/b" element={<Page title="Second" to="/b?page=2" />} />
      <Route path="/c" element={<Page title="Third" to="/a"><AutoField /></Page>} />
      <Route path="/slow" element={<Slow />} />
    </Routes>
    <Link to="/c">to third</Link>
    <Link to="/slow">to slow</Link>
    <Back />
  </MemoryRouter>
);

describe('NewPage', () => {
  const active = { hasBeenActive: false };
  // jsdom has no layout: the page is as tall as `tall` says, and scrolling stops there.
  let tall;
  let grow;
  const scrollTo = (y) => { window.scrollY = Math.min(y, tall); window.dispatchEvent(new Event('scroll')); };
  beforeEach(() => {
    tall = 2000;
    window.scrollY = 0;
    vi.spyOn(window, 'scrollTo').mockImplementation(({ top }) => scrollTo(top));
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback) { grow = (to) => { tall = to; if (this.on) callback(); }; }
      observe() { this.on = true; }
      disconnect() { this.on = false; }
    });
    active.hasBeenActive = false;
    Object.defineProperty(navigator, 'userActivation', { value: active, configurable: true });
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); delete navigator.userActivation; });

  const press = (link) => { active.hasBeenActive = true; document.activeElement?.blur?.(); fireEvent.click(link); };

  it('leaves focus alone on the page the app opens on', () => {
    render(<App />);
    expect(document.activeElement).toBe(document.body);
  });

  it('puts focus on the heading of the page a link leads to, at its top', () => {
    render(<App />);
    window.scrollTo.mockClear();
    press(screen.getByText('go'));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Second' }));
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
  });

  it('does nothing when only the query changes', () => {
    render(<App />);
    press(screen.getByText('go'));
    window.scrollTo.mockClear();
    const link = screen.getByText('go');
    link.focus();
    fireEvent.click(link); // /b?page=2
    expect(document.activeElement).toBe(link);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('goes Back to where the page was left, as soon as the page is long enough', () => {
    render(<App />);
    scrollTo(900);
    press(screen.getByText('go'));
    expect(window.scrollY).toBe(0);
    tall = 300; // the first page comes back empty, and fills in
    press(screen.getByText('back'));
    expect(screen.getByRole('heading', { name: 'First' })).toBeTruthy();
    expect(window.scrollY).toBe(300);
    grow(2000);
    expect(window.scrollY).toBe(900);
    // Done: what grows later moves nothing.
    scrollTo(100);
    grow(3000);
    expect(window.scrollY).toBe(100);
  });

  it('stops going back once the reader scrolls', () => {
    render(<App />);
    scrollTo(900);
    press(screen.getByText('go'));
    tall = 300;
    press(screen.getByText('back'));
    fireEvent.wheel(window);
    scrollTo(50);
    grow(2000);
    expect(window.scrollY).toBe(50);
  });

  it('keeps the focus a page has placed itself', () => {
    render(<App />);
    press(screen.getByText('to third'));
    expect(document.activeElement).toBe(screen.getByLabelText('field'));
  });

  it('waits for a page that is still loading', async () => {
    render(<App />);
    press(screen.getByText('to slow'));
    expect(document.activeElement).toBe(document.body);
    await act(async () => { ready(); });
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Slow' })));
  });
});
