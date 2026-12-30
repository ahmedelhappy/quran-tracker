import { useTranslation } from 'react-i18next';
import { FiDroplet, FiFlag, FiMessageSquare, FiPenTool, FiType, FiX } from 'react-icons/fi';
import ErrorNotice from '../ErrorNotice';
import Button from '../ui/Button';
import Disclosure from '../ui/Disclosure';
import IconButton from '../ui/IconButton';

// What a page holds, as small pictures: [count key, icon, colour, string key].
const KINDS = [
  ['highlight', FiDroplet, 'text-review'],
  ['note', FiMessageSquare, 'text-info'],
  ['hard', FiFlag, 'text-danger-ink'],
  ['text', FiType, 'text-ink-2'],
  ['drawing', FiPenTool, 'text-brand-ink'],
];

const ROW = 'grow min-w-0 min-h-10 pointer-coarse:min-h-11 px-2 rounded-lg text-start text-sm hover:bg-subtle transition-colors';

// What the reader has marked: the pages with highlights, notes or drawings, and
// the verses and pages found hard. Folded, each with its count.
export default function Marks({
  pages, pagesFailed, onRetryPages, onPage, onStep, hard, hardFailed, onRetryHard, hardLabel, onHard, onRemoveHard, currentPage, fmtNum,
}) {
  const { t } = useTranslation();
  const count = (n) => (n > 0 ? <span className="tabular-nums">{fmtNum(n)}</span> : null);
  return (
    <div>
      <Disclosure title={t('library.annotations.navTitle')} summary={count(pages.length)}>
        {pagesFailed && <ErrorNotice variant="inline" message={t('library.annotations.navLoadError')} onRetry={onRetryPages} />}
        {pages.length === 0
          ? !pagesFailed && <p className="pb-2 text-sm text-muted">{t('library.annotations.navEmpty')}</p>
          : (
            <div className="pb-2">
              <ul className="-mx-2 max-h-72 overflow-y-auto">
                {pages.map((p) => (
                  <li key={p.pageNumber} className="flex">
                    <button type="button" onClick={() => onPage(p.pageNumber)} aria-current={p.pageNumber === currentPage ? 'page' : undefined} className={`${ROW} py-1.5`}>
                      <span className="flex items-center gap-2.5">
                        <span className={`grow ${p.pageNumber === currentPage ? 'font-medium text-brand-ink' : 'text-ink'}`}>{t('library.pageInfoLabel', { n: fmtNum(p.pageNumber) })}</span>
                        {KINDS.map(([kind, icon, color]) => {
                          const Icon = icon;
                          return p.counts[kind] > 0 && (
                            <span key={kind} className="inline-flex items-center gap-1 text-caption text-muted">
                              <Icon className={`w-3.5 h-3.5 ${color}`} aria-hidden="true" />
                              <span className="sr-only">{t(`library.annotations.kind.${kind}`)}</span>
                              {kind !== 'drawing' && fmtNum(p.counts[kind])}
                            </span>
                          );
                        })}
                      </span>
                      {p.noteExcerpt && <span className="block truncate text-caption text-muted" dir="auto">{p.noteExcerpt}</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {pages.length > 1 && (
                <div className="mt-1 flex gap-2">
                  <Button variant="secondary" size="sm" className="flex-1" onClick={() => onStep(-1)}>{t('library.annotations.prevAnnotated')}</Button>
                  <Button variant="secondary" size="sm" className="flex-1" onClick={() => onStep(1)}>{t('library.annotations.nextAnnotated')}</Button>
                </div>
              )}
            </div>
          )}
      </Disclosure>

      <Disclosure title={t('library.annotations.hardTitle')} summary={count(hard.length)}>
        {hardFailed && <ErrorNotice variant="inline" message={t('library.annotations.hardLoadError')} onRetry={onRetryHard} />}
        {hard.length === 0
          ? !hardFailed && <p className="pb-2 text-sm text-muted">{t('library.annotations.hardEmpty')}</p>
          : (
            <ul className="-mx-2 pb-2 max-h-72 overflow-y-auto">
              {hard.map((h) => (
                <li key={h._id} className="flex items-center">
                  <button type="button" onClick={() => onHard(h)} className={`${ROW} ${h.pageNumber === currentPage ? 'font-medium text-brand-ink' : 'text-ink'}`}>
                    <span className="block truncate">{hardLabel(h)}</span>
                  </button>
                  <IconButton size="sm" variant="danger" icon={FiX} iconClassName="w-4 h-4" label={t('library.annotations.removeHardFor', { name: hardLabel(h) })} tooltip={t('library.annotations.removeHard')} onClick={() => onRemoveHard(h)} />
                </li>
              ))}
            </ul>
          )}
      </Disclosure>
    </div>
  );
}
