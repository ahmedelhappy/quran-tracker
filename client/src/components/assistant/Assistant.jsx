import { useAssistant } from '../../hooks/useAssistant';
import { useAuth } from '../../hooks/useAuth';
import ErrorBoundary from '../ErrorBoundary';
import { RegionFallback } from '../ErrorNotice';
import AssistantPanel from './AssistantPanel';

// The assistant opens over whichever page is showing, so a crash in it must stay in it (M-14): a small notice
// with Retry takes its place, and the page underneath carries on. For those who have a plan to ask about.
export default function Assistant() {
  const { user } = useAuth();
  const { setOpen } = useAssistant();
  if (!user?.onboardingComplete) return null;
  return (
    <ErrorBoundary name="chat assistant" fallback={({ reset }) => (
      <div className="fixed top-[4.5rem] end-4 z-[60] w-80 max-w-[calc(100vw-2rem)]">
        <RegionFallback className="shadow-float" onRetry={reset} onDismiss={() => { setOpen(false); reset(); }} />
      </div>
    )}>
      <AssistantPanel />
    </ErrorBoundary>
  );
}
