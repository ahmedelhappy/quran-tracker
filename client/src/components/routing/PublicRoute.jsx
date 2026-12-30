import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { safeReturnTo } from '../../utils/returnTo';
import PageLoader from '../ui/PageLoader';
import SessionUnavailable from './SessionUnavailable';

// A page for those who are not signed in. The others go where they were headed when they were asked to sign
// in, if that is a page of this app.
export default function PublicRoute({ children }) {
  const { isAuthenticated, loading, sessionError } = useAuth();
  const [params] = useSearchParams();
  if (loading) return <PageLoader />;
  if (isAuthenticated) return <Navigate to={safeReturnTo(params.get('returnTo')) ?? '/dashboard'} replace />;
  // A stored session that could not be checked is still a session: no landing or login page.
  return sessionError ? <SessionUnavailable /> : children;
}
