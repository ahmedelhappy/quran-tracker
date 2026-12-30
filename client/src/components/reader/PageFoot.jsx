import { useTranslation } from 'react-i18next';
import { FiAlertCircle, FiCheckCircle, FiCircle, FiFlag } from 'react-icons/fi';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useFmtNum } from '../../hooks/useFmtNum';

// It says its state in words and, where `page` is given, names its page for whoever cannot see which page it is
// under.
function FootButton({ icon, className = '', iconClassName = '', page, children, ...rest }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const Icon = icon;
  return (
    <button
      type="button"
      className={`min-h-8 pointer-coarse:min-h-11 px-2 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...rest}
    >
      <Icon className={`w-4 h-4 shrink-0 ${iconClassName}`} aria-hidden="true" />
      {children}
      {page && <> <span className="sr-only">{t('library.pageInfoLabel', { n: fmtNum(page) })}</span></>}
    </button>
  );
}

// Whether the page is memorized, and the way to say so. Until that is known it can't be pressed
// (useMemorizedPages).
function MemorizedButton({ page }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { memorized } = useReaderContext();
  if (memorized.load === 'error') {
    return (
      <FootButton icon={FiAlertCircle} data-tour="lib-mark" onClick={memorized.retry} className="text-danger-ink">
        {t('library.foot.failed')}
      </FootButton>
    );
  }
  const isReady = memorized.load === 'ready';
  const isDone = memorized.pages.has(page);
  const share = isDone ? memorized.partial.get(page) : undefined;
  const isWhole = isDone && share === undefined;
  const state = () => {
    if (share !== undefined) return t('library.foot.partly', { pct: fmtNum(Math.round(share * 100)) });
    return t(isWhole ? 'library.foot.done' : 'library.foot.mark');
  };
  return (
    <FootButton
      icon={isWhole ? FiCheckCircle : FiCircle}
      data-tour="lib-mark"
      page={page}
      onClick={() => memorized.toggle(page)}
      disabled={!isReady || memorized.saving}
      aria-busy={!isReady || undefined}
      className={isWhole ? 'text-brand-ink' : ''}
    >
      {state()}
    </FootButton>
  );
}

function HardButton({ page }) {
  const { t } = useTranslation();
  const { marking, marks, annotations } = useReaderContext();
  const isHard = !!marks.find(page, 'hard', null);
  return (
    <FootButton
      icon={FiFlag}
      page={page}
      onClick={() => marks.toggleHard(page)}
      disabled={marks.saving || marking.on || !annotations.isKnown(page)}
      className={isHard ? 'text-danger-ink' : ''}
      iconClassName={isHard ? 'fill-current' : ''}
    >
      {t(isHard ? 'library.foot.hard' : 'library.foot.markHard')}
    </FootButton>
  );
}

// What a printed mushaf has under its text: the page's number. The reader adds what belongs to one page of the
// account's: whether it is memorized, and whether it is hard.
export default function PageFoot({ page }) {
  const { i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const { signedIn } = useReaderContext();
  return (
    // Its own direction: a spread lays its two pages out right to left.
    <div dir={i18n.dir()} className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center min-h-9 text-caption text-review-ink select-none">
      <div className="justify-self-start">{signedIn && <MemorizedButton page={page} />}</div>
      <span className="px-2 font-medium tabular-nums">{fmtNum(page)}</span>
      <div className="justify-self-end">{signedIn && <HardButton page={page} />}</div>
    </div>
  );
}
