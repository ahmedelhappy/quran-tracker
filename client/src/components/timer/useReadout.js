import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useTimerState, useTimerValue } from '../../hooks/useTimer';
import { isLive } from '../../utils/timerCore';

// What `read(state, settings, now, isArabic)` answers, { which, status, text } or null, with its text in
// the reader's own digits. The component renders again only when one of the three changes: a value
// taken from the clock has to be a primitive (hooks/useTimer.js), so they travel as one string.
export const useReadout = (read) => {
  const { i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const state = useTimerState();
  const line = useTimerValue((...now) => {
    const readout = read(...now, i18n.language === 'ar');
    return readout ? `${readout.which}|${readout.status}|${fmtNum(readout.text)}` : '';
  }, { live: isLive(state) });
  if (!line) return null;
  const [which, status, text] = line.split('|');
  return { which, status, text };
};
