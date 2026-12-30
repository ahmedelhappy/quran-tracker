import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import PageLoader from '../ui/PageLoader';
import SessionUnavailable from './SessionUnavailable';

// A page for those who are signed in.
//   hasPlan   true: who have made their plan too (the others are sent to make one); false: who have not yet
//             (the others are sent to their dashboard); left out, it doesn't matter
export default function ProtectedRoute({ hasPlan, children }) {
  const { user, isAuthenticated, loading, sessionError } = useAuth();
  if (loading) return <PageLoader />;
  // Signed in, but it could not be checked: the login page would be a lie.
  if (!isAuthenticated) return sessionError ? <SessionUnavailable /> : <Navigate to="/login" replace />;
  if (hasPlan === true && !user.onboardingComplete) return <Navigate to="/onboarding" replace />;
  if (hasPlan === false && user.onboardingComplete) return <Navigate to="/dashboard" replace />;
  return children;
}
