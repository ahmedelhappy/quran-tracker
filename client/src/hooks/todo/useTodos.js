import { useEffect, useSyncExternalStore } from 'react';
import { localBackend } from '../../services/todo/localBackend';
import { serverBackend } from '../../services/todo/serverBackend';
import { todoStoreFor } from '../../services/todo/todoStore';
import { useAuth } from '../useAuth';

const WAITING = { items: [], status: 'loading' };
const UNVERIFIED = { items: [], status: 'unverified' };
const noSubscribe = () => () => {};
const waiting = () => WAITING;
const unverifiedSnapshot = () => UNVERIFIED;

const storeOf = (userId) => (userId ? todoStoreFor(`user:${userId}`, serverBackend) : todoStoreFor('guest', localBackend));

// The to-do list for whoever is reading: the account's list (on the server)
// when signed in, this browser's guest list otherwise. This is the ONE place
// that looks at the session — the list's component just gets a store.
//
// While the session is still being checked (a saved token, /auth/me in flight)
// there is no store yet, so nothing is requested until we know whose list it
// is: a visitor never calls /api/todos (whose 401 would send them to /login).
//
// Nor is there one while a stored session could not be checked at all (no
// network, a 5xx — AuthContext's sessionError). That reader is signed in, not a
// guest: falling back to the guest list put their items into this browser's
// guest list, which outlives sign-out, instead of their account (M-03).
export function useTodos() {
  const { user, loading, sessionError } = useAuth();
  const userId = user?._id ?? user?.id;
  const unverified = !loading && !userId && !!sessionError;
  const store = loading || unverified ? null : storeOf(userId);
  const waitingFor = unverified ? unverifiedSnapshot : waiting;
  const snapshot = useSyncExternalStore(store?.subscribe ?? noSubscribe, store?.getSnapshot ?? waitingFor);
  useEffect(() => store?.activate(), [store]);
  return { ...snapshot, store, isLocal: !!store && !userId };
}
