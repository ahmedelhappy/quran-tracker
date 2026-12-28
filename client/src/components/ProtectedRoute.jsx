import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import SessionUnavailable from './SessionUnavailable';
import PageLoader from './ui/PageLoader';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading, sessionError } = useAuth();

  // Show loading while checking auth
  if (loading) return <PageLoader />;

  // Signed in, but the session could not be checked (offline, server down):
  // the login page would be a lie — offer a retry instead.
  if (!isAuthenticated && sessionError) return <SessionUnavailable />;

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Show the protected page
  return children;
};

export default ProtectedRoute;