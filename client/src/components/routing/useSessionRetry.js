import { useState } from 'react';
import { FiCloudOff, FiWifiOff } from 'react-icons/fi';
import { useAuth } from '../../hooks/useAuth';

// A stored session that could not be CHECKED (no network, a 5xx, a timeout: hooks/auth/useSession.js), and
// checking it again.
export function useSessionRetry() {
  const { sessionError, retrySession } = useAuth();
  const [isRetrying, setIsRetrying] = useState(false);
  const isOffline = sessionError === 'offline';
  return {
    isOffline,
    icon: isOffline ? FiWifiOff : FiCloudOff,
    isRetrying,
    retry: async () => {
      setIsRetrying(true);
      try { await retrySession(); } finally { setIsRetrying(false); }
    },
  };
}
