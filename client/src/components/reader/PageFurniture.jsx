import { useTranslation } from 'react-i18next';
import { FiAlertCircle, FiBookmark, FiCheckCircle, FiCircle, FiEdit2, FiEye, FiEyeOff, FiFlag } from 'react-icons/fi';
import IconButton from '../ui/IconButton';

// What a printed mushaf carries around its text: the surah and the Juz above it,
// the page number under it. The reader adds what belongs to one page: drawing on
// it, whether it is memorized, whether it is hard.
const TOOL = 'text-review-ink! hover:bg-black/5! dark:hover:bg-white/10!';
const FOOT_BTN = 'min-h-8 pointer-coarse:min-h-11 px-2 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors ' +
  'hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed';

// `tools` ({ visible, onVisible, drawing, drawLabel, onDraw, disabled }) puts the eye
// and the pencil up here, where there is a pointer for them; a phone has both in
// its Tools sheet. `pencilRef` is where the drawing tools hang from.
export function PageHead({ surah, juz, bookmarked, tools, pencilRef, fmtNum }) {
  const { t } = useTranslation();
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  return (
    <div className="flex items-center justify-between gap-2 min-h-8 mb-1 px-2 text-caption font-medium text-review-ink select-none" dir="rtl">
      <span className="min-w-0 flex items-center gap-1.5">
        {bookmarked && <FiBookmark className="w-3.5 h-3.5 shrink-0 text-brand-ink fill-current" role="img" aria-label={t('library.bookmarks.marked')} />}
        <span className="truncate">{surah}</span>
      </span>
      {/* The Juz in the corner, as in print; the tools on its inner side. */}
      <span className="shrink-0 flex items-center gap-1">
        {tools && (
          <>
            <IconButton
              ref={pencilRef}
              size="sm"
              variant={tools.drawing ? 'solid' : 'ghost'}
              className={tools.drawing ? '' : TOOL}
              icon={FiEdit2}
              iconClassName="w-4 h-4"
              label={t('library.draw.enter')}
              tooltip={tools.drawLabel}
              aria-pressed={tools.drawing}
              onClick={stop(tools.onDraw)}
              disabled={tools.disabled}
            />
            <IconButton
              size="sm"
              className={TOOL}
              icon={tools.visible ? FiEye : FiEyeOff}
              iconClassName="w-4 h-4"
              label={t(tools.visible ? 'library.annotations.hideAll' : 'library.annotations.showAll')}
              onClick={stop(tools.onVisible)}
              disabled={tools.drawing}
            />
          </>
        )}
        <span className={tools ? 'ms-1' : ''}>{t('library.juzInfoLabel', { n: fmtNum(juz) })}</span>
      </span>
    </div>
  );
}

// `memorized`: { load: 'loading' | 'ready' | 'error', done, pct, saving, onToggle,
// onRetry }, `hard`: { on, disabled, onToggle }; neither without an account. Each
// button says its state in words, and names its page for whoever cannot see which
// page it is under.
export function PageFoot({ page, fmtNum, memorized, hard }) {
  const { t, i18n } = useTranslation();
  const ofPage = <span className="sr-only">{t('library.pageInfoLabel', { n: fmtNum(page) })}</span>;
  const { load, done, pct } = memorized ?? {};
  const partly = done && pct != null;
  return (
    // Its own direction: a spread lays its two pages out right to left.
    <div dir={i18n.dir?.()} className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center min-h-9 text-caption text-review-ink select-none">
      <div className="justify-self-start">
        {memorized && (load === 'error' ? (
          <button type="button" data-tour="lib-mark" onClick={memorized.onRetry} className={`${FOOT_BTN} text-danger-ink`}>
            <FiAlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            {t('library.foot.failed')}
          </button>
        ) : (
          <button
            type="button"
            data-tour="lib-mark"
            onClick={memorized.onToggle}
            disabled={load !== 'ready' || memorized.saving}
            aria-busy={load !== 'ready' || undefined}
            className={`${FOOT_BTN} ${done && !partly ? 'text-brand-ink' : ''}`}
          >
            {done && !partly
              ? <FiCheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              : <FiCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
            {partly ? t('library.foot.partly', { pct: fmtNum(pct) }) : t(done ? 'library.foot.done' : 'library.foot.mark')}
            {' '}{ofPage}
          </button>
        ))}
      </div>
      <span className="px-2 font-medium tabular-nums">{fmtNum(page)}</span>
      <div className="justify-self-end">
        {hard && (
          <button
            type="button"
            onClick={hard.onToggle}
            disabled={hard.disabled}
            className={`${FOOT_BTN} ${hard.on ? 'text-danger-ink' : ''}`}
          >
            <FiFlag className={`w-4 h-4 shrink-0 ${hard.on ? 'fill-current' : ''}`} aria-hidden="true" />
            {t(hard.on ? 'library.foot.hard' : 'library.foot.markHard')}
            {' '}{ofPage}
          </button>
        )}
      </div>
    </div>
  );
}
