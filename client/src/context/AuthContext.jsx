import { useSession } from '../hooks/auth/useSession';
import { AuthContext } from '../hooks/useAuth';

// Who is signed in, for the whole app (hooks/auth/useSession.js). The context object and its useAuth()
// hook live in hooks/useAuth.js, so that this file exports only a component.
export const AuthProvider = ({ children }) => {
  const session = useSession();
  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>;
};
