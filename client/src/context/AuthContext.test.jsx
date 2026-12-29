import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { AuthProvider } from './AuthContext';
import { useAuth } from '../hooks/useAuth';

const api = vi.hoisted(() => ({ getMe: vi.fn(), login: vi.fn(), updateProfile: vi.fn() }));
const session = vi.hoisted(() => ({ token: 'stored' }));

vi.mock('../services/api', () => ({
  authAPI: api,
  getSessionToken: () => session.token,
  setSessionToken: (token) => { session.token = token; },
  adoptSessionToken: (token) => { session.token = token; },
}));
vi.mock('../i18n', () => ({ default: { language: 'en', t: (key) => key }, switchLanguage: vi.fn() }));

// What a route sees: waiting, signed in, or nobody (which sends it to /login).
const Probe = () => {
  const { user, loading, login } = useAuth();
  return (
    <>
      <p data-testid="state">{loading ? 'waiting' : user ? user.name : 'nobody'}</p>
      <button type="button" onClick={() => login('a@b.c', 'pw')}>log in</button>
    </>
  );
};
const state = () => screen.getByTestId('state').textContent;
const deferred = () => {
  const d = {};
  d.promise = new Promise((resolve, reject) => { d.resolve = resolve; d.reject = reject; });
  return d;
};
const me = (name) => ({ data: { data: { _id: name, name } } });

describe('AuthProvider: how long the routes wait', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); session.token = 'stored'; });

  // StrictMode checks twice, as a token changed in another tab does.
  it('a check that was replaced does not end the wait, so a deep link is not sent to the login page', async () => {
    const first = deferred();
    const second = deferred();
    api.getMe.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    render(<StrictMode><AuthProvider><Probe /></AuthProvider></StrictMode>);
    expect(state()).toBe('waiting');

    await act(async () => { first.resolve(me('Amina')); });
    expect(state()).toBe('waiting');

    await act(async () => { second.resolve(me('Amina')); });
    expect(state()).toBe('Amina');
  });

  it('logging in while a check is still out ends the wait', async () => {
    api.getMe.mockReturnValue(deferred().promise);
    api.login.mockResolvedValue({ data: { data: { token: 'fresh', _id: '1', name: 'Amina' } } });
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(state()).toBe('waiting');

    await act(async () => { screen.getByRole('button').click(); });
    expect(state()).toBe('Amina');
  });
});
