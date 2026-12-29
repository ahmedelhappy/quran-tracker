import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiChevronRight } from 'react-icons/fi';
import Tooltip from '../Tooltip';
import Button from '../ui/Button';
import { joinParts } from '../../utils/formatNumber';
import { formatSurahNames, formatSegmentLabel, formatTaskSurahLabel, isMultiSurahPage } from '../../utils/surahDisplay';

// The round check at the start of a row: press it when the page is done, press
// it again to take that back. The ring is 24 px, its target 44.
const CheckButton = ({ label, done, busy, disabled, onClick }) => (
  <Tooltip label={label}>
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy || undefined}
      className="group/check shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-full disabled:cursor-default"
    >
      <span
        aria-hidden="true"
        className={`w-6 h-6 rounded-full border-2 inline-flex items-center justify-center transition-colors ${
          done
            ? 'bg-brand border-brand text-white'
            : busy
              ? 'border-line-strong border-t-brand-ink animate-spin'
              : 'border-field text-transparent group-hover/check:border-brand-ink group-hover/check:text-brand-ink'
        }`}
      >
        {/* High-contrast themes paint a transparent mark like any other. */}
        {!busy && <FiCheck className={`w-3.5 h-3.5 ${done ? '' : 'forced-colors:opacity-0'}`} strokeWidth={3} />}
      </span>
    </button>
  </Tooltip>
);

// One page of today's plan: a check, what it is, and the way to it.
//
//   new    — "Memorize" opens the page in the reader; that is the work, the
//            check only records it. "Already know it" counts a page without
//            spending today's goal on it.
//   review — the row itself opens the page.
//
// `isExtra` is a page past today's plan: an offer, so its button is a quieter one.
// `done`, `busy` and `canUndo` are the caller's; without `onUndo` a done row
// cannot be taken back (an earlier half of a page: see canUndo in Dashboard).
export default function TaskRow({ page, type, isExtra = false, done = false, busy = false, canUndo = true, onComplete, onUndo, onAlreadyKnow }) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const isNew = type === 'new';
  const { pageNumber, segment } = page;
  const title = t('dashboard.fmtPage', { num: pageNumber });
  // A half page says which half; the surah's name alone would not.
  const segmentLabel = isNew ? formatSegmentLabel(segment, isAr, t) : null;
  const detail = segmentLabel
    ? joinParts([!isMultiSurahPage(page) && formatSurahNames(page, isAr), segmentLabel], isAr)
    : formatTaskSurahLabel(page, isAr, t, isNew); // '' on a page of several surahs
  const to = `/library?page=${pageNumber}`;

  const check = (
    <CheckButton
      label={done
        ? (canUndo ? t('dashboard.undoPage', { page: title }) : t('dashboard.doneLabel', { page: title }))
        : t('dashboard.markPage', { page: title })}
      done={done}
      busy={busy}
      disabled={busy || (done && !canUndo)}
      onClick={() => (done ? onUndo : onComplete)?.(pageNumber, type, segment)}
    />
  );

  if (!isNew) {
    return (
      <li data-testid="task-row" data-page={pageNumber} data-done={done || undefined} className="flex items-center">
        {check}
        <Link to={to} className="group min-w-0 grow flex items-center gap-2 min-h-11 ps-1.5 pe-2 rounded-xl hover:bg-subtle transition-colors">
          <span className="min-w-0 grow flex flex-wrap items-baseline gap-x-2">
            <span className={`text-ui font-medium ${done ? 'text-muted' : 'text-ink'}`}>{title}</span>
            {detail && <span className="text-sm text-muted">{detail}</span>}
          </span>
          {done
            ? <span className="shrink-0 text-caption text-muted">{t('dashboard.done')}</span>
            : <FiChevronRight className="w-4 h-4 shrink-0 text-muted rtl:rotate-180" aria-hidden="true" />}
        </Link>
      </li>
    );
  }

  return (
    <li data-testid="task-row" data-page={pageNumber} data-done={done || undefined} className="flex items-start py-1.5">
      {check}
      <div className="min-w-0 grow flex flex-wrap items-center gap-x-3 gap-y-1 ps-1.5 pe-1 py-0.5">
        <div className="min-w-0 grow basis-40">
          <p className={`text-base font-medium ${done ? 'text-muted' : 'text-ink'}`}>{title}</p>
          {detail && <p className="text-sm text-muted">{detail}</p>}
        </div>
        {done ? (
          <span className="shrink-0 pe-1 text-caption text-muted">{t('dashboard.done')}</span>
        ) : (
          <div className="flex items-center max-sm:flex-row-reverse gap-1">
            {onAlreadyKnow && (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => onAlreadyKnow(pageNumber, segment)}>
                {t('dashboard.alreadyKnow')}
              </Button>
            )}
            <Button size="sm" variant={isExtra ? 'secondary' : 'primary'} to={to}>
              {t('dashboard.memorize')}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
