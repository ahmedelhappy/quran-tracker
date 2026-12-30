import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Assistant from './components/assistant/Assistant';
import LanguageNotice from './components/LanguageNotice';
import NewPage from './components/NewPage';
import AccountScope from './components/routing/AccountScope';
import ProtectedRoute from './components/routing/ProtectedRoute';
import PublicRoute from './components/routing/PublicRoute';
import SessionNotice from './components/routing/SessionNotice';
import SkipLink from './components/SkipLink';
import PageLoader from './components/ui/PageLoader';
import { AssistantProvider } from './context/AssistantContext';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { TimerProvider } from './context/TimerContext';
import { ToastProvider } from './context/ToastContext';
import { usePageTitle } from './hooks/usePageTitle';

// Each page is a chunk of its own, which keeps what only one of them needs (the charts of /progress, the tours
// of /dashboard and /library) out of the first download.
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Settings = lazy(() => import('./pages/Settings'));
const Progress = lazy(() => import('./pages/Progress'));
const Library = lazy(() => import('./pages/Library'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const About = lazy(() => import('./pages/About'));

function Pages() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<PublicRoute><Landing /></PublicRoute>} />
        <Route path="/about" element={<><SessionNotice /><About /></>} />
        {/* The mushaf reads without an account: the page, the recitation and the tafsir are public, and
            everything that saves to an account gives way to a nudge to sign in. */}
        <Route path="/library" element={<><SessionNotice /><Library /></>} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
        {/* Not a PublicRoute (H-06): someone still signed in on this device may be following the link in their
            email, and sending them to the dashboard would lose it. */}
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/dashboard" element={<ProtectedRoute hasPlan><Dashboard /></ProtectedRoute>} />
        <Route path="/onboarding" element={<ProtectedRoute hasPlan={false}><Onboarding /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
        <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

// The title of whichever page is showing, in the reader's language (L-09).
function PageTitle() {
  usePageTitle();
  return null;
}

export default function App() {
  const { i18n } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr';
  }, [i18n.language]);

  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <LanguageNotice />
          {/* Above the router: the one timer outlives every change of page. */}
          <TimerProvider>
            <BrowserRouter>
              <SkipLink />
              <NewPage />
              <PageTitle />
              <AccountScope>
                <AssistantProvider>
                  <Pages />
                  <Assistant />
                </AssistantProvider>
              </AccountScope>
            </BrowserRouter>
          </TimerProvider>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
