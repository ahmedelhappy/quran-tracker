import { useTranslation } from 'react-i18next';
import { FiCheck } from 'react-icons/fi';
import Tooltip from '../Tooltip';

const LOOKS = {
  open: 'border-field text-transparent group-hover/check:border-brand-ink group-hover/check:text-brand-ink',
  busy: 'border-line-strong border-t-brand-ink animate-spin',
  done: 'bg-brand border-brand text-white',
};
const LABELS = { mark: 'dashboard.markPage', undo: 'dashboard.undoPage', done: 'dashboard.doneLabel' };

const labelOf = ({ done, canUndo }) => {
  if (!done) return LABELS.mark;
  return canUndo ? LABELS.undo : LABELS.done;
};

// The round check at the start of a row: pressed when the page (`title`) is done, and again to take that back. The
// ring is 24 px, its target 44. `done`, `busy` and `canUndo` are as utils/taskLedger.js has them.
export default function TaskCheck({ title, done, busy, canUndo, onClick }) {
  const { t } = useTranslation();
  const look = (done && 'done') || (busy && 'busy') || 'open';
  return (
    <Tooltip label={t(labelOf({ done, canUndo }), { page: title })}>
      <button
        type="button"
        onClick={onClick}
        disabled={busy || (done && !canUndo)}
        aria-busy={busy || undefined}
        className="group/check shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-full disabled:cursor-default"
      >
        <span
          aria-hidden="true"
          className={`w-6 h-6 rounded-full border-2 inline-flex items-center justify-center transition-colors ${LOOKS[look]}`}
        >
          {/* High-contrast themes paint a transparent mark like any other. */}
          {!busy && <FiCheck className={`w-3.5 h-3.5 ${done ? '' : 'forced-colors:opacity-0'}`} strokeWidth={3} />}
        </span>
      </button>
    </Tooltip>
  );
}
