import { useTranslation } from 'react-i18next';
import { FiDroplet, FiFlag, FiMessageSquare, FiPenTool, FiType, FiX } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useFmtNum } from '../../../hooks/useFmtNum';
import ErrorNotice from '../../ErrorNotice';
import Button from '../../ui/Button';
import Disclosure from '../../ui/Disclosure';
import IconButton from '../../ui/IconButton';
import { useGo } from './useGo';

// What a page holds, as small pictures: [kind, icon, colour].
const KINDS = [
  ['highlight', FiDroplet, 'text-review'],
  ['note', FiMessageSquare, 'text-info'],
  ['hard', FiFlag, 'text-danger-ink'],
  ['text', FiType, 'text-ink-2'],
  ['drawing', FiPenTool, 'text-brand-ink'],
];
const ROW = 'grow min-w-0 min-h-10 pointer-coarse:min-h-11 px-2 rounded-lg text-start text-sm hover:bg-subtle transition-colors';
const HERE = 'font-medium text-brand-ink';

function Counts({ counts }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  return KINDS.filter(([kind]) => counts[kind] > 0).map(([kind, icon, color]) => {
    const Icon = icon;
    return (
      <span key={kind} className="inline-flex items-center gap-1 text-caption text-muted">
        <Icon className={`w-3.5 h-3.5 ${color}`} aria-hidden="true" />
        <span className="sr-only">{t(`library.annotations.kind.${kind}`)}</span>
        {kind !== 'drawing' && fmtNum(counts[kind])}
      </span>
    );
  });
}

// A folded list with its count. What it says when it could not be read, or has nothing, is its own.
function MarkList({ title, items, hasFailed, onRetry, failedText, emptyText, children }) {
  const fmtNum = useFmtNum();
  return (
    <Disclosure title={title} summary={items.length > 0 ? <span className="tabular-nums">{fmtNum(items.length)}</span> : null}>
      {hasFailed && <ErrorNotice variant="inline" message={failedText} onRetry={onRetry} />}
      {!items.length && !hasFailed && <p className="pb-2 text-sm text-muted">{emptyText}</p>}
      {items.length > 0 && children}
    </Disclosure>
  );
}

function MarkedPages() {
  const { t } = useTranslation();
  const { layout, nav, annotations: { summary, summaryFailed, loadSummary }, markedPages } = useReaderContext();
  return (
    <MarkList
      title={t('library.annotations.navTitle')}
      items={summary}
      hasFailed={summaryFailed}
      onRetry={loadSummary}
      failedText={t('library.annotations.navLoadError')}
      emptyText={t('library.annotations.navEmpty')}
    >
      <div className="pb-2">
        <ul className="-mx-2 max-h-72 overflow-y-auto">
          {summary.map(({ pageNumber, counts, noteExcerpt }) => {
            const isHere = pageNumber === nav.activePage;
            return (
              <li key={pageNumber} className="flex">
                <button
                  type="button"
                  onClick={() => { markedPages.jump(pageNumber); layout.closeSheet(); }}
                  aria-current={isHere ? 'page' : undefined}
                  className={`${ROW} py-1.5`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={`grow ${isHere ? HERE : 'text-ink'}`}>{t('library.pageInfoLabel', { n: pageNumber })}</span>
                    <Counts counts={counts} />
                  </span>
                  {noteExcerpt && <span className="block truncate text-caption text-muted" dir="auto">{noteExcerpt}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {summary.length > 1 && (
          <div className="mt-1 flex gap-2">
            <Button variant="secondary" size="sm" className="flex-1" onClick={() => markedPages.step(-1)}>{t('library.annotations.prevAnnotated')}</Button>
            <Button variant="secondary" size="sm" className="flex-1" onClick={() => markedPages.step(1)}>{t('library.annotations.nextAnnotated')}</Button>
          </div>
        )}
      </div>
    </MarkList>
  );
}

function HardList() {
  const { t } = useTranslation();
  const { names, nav, annotations: { hard, hardFailed, loadHard }, marks } = useReaderContext();
  const go = useGo();
  return (
    <MarkList
      title={t('library.annotations.hardTitle')}
      items={hard}
      hasFailed={hardFailed}
      onRetry={loadHard}
      failedText={t('library.annotations.hardLoadError')}
      emptyText={t('library.annotations.hardEmpty')}
    >
      <ul className="-mx-2 pb-2 max-h-72 overflow-y-auto">
        {hard.map((item) => {
          const name = names.hardItem(item);
          return (
            <li key={item._id} className="flex items-center">
              <button type="button" onClick={() => go(item.pageNumber)} className={`${ROW} ${item.pageNumber === nav.activePage ? HERE : 'text-ink'}`}>
                <span className="block truncate">{name}</span>
              </button>
              <IconButton
                size="sm"
                variant="danger"
                icon={FiX}
                iconClassName="w-4 h-4"
                label={t('library.annotations.removeHardFor', { name })}
                tooltip={t('library.annotations.removeHard')}
                onClick={() => marks.removeHard(item)}
              />
            </li>
          );
        })}
      </ul>
    </MarkList>
  );
}

// What the reader has marked: the pages with highlights, notes or drawings, and the verses and pages found
// hard.
export default function Marks() {
  const { signedIn } = useReaderContext();
  if (!signedIn) return null;
  return (
    <div>
      <MarkedPages />
      <HardList />
    </div>
  );
}
