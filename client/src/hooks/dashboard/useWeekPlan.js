import { useState } from 'react';
import { progressAPI } from '../../services/api';
import { reportLoadFailure } from '../../utils/reportError';

// The days after today, read the first time they are looked at. `days` is null until then, and when
// they could not be read.
export function useWeekPlan() {
  const [days, setDays] = useState(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    try {
      const res = await progressAPI.getWeekPlan();
      setDays(res.data.data);
    } catch (error) {
      reportLoadFailure(error, 'the week plan');
    } finally {
      setLoading(false);
    }
  };
  return {
    days,
    loading,
    open: () => { if (!days && !loading) load(); },
    clear: () => setDays(null),
    reload: load,
  };
}
