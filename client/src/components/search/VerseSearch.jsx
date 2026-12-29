import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCornerDownLeft, FiSearch, FiX } from 'react-icons/fi';
import { useDialog } from '../../hooks/useDialog';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useRecentOptions } from '../../hooks/search/useRecentOptions';
import { useSearchResults } from '../../hooks/search/useSearchResults';
import InfoHint from '../InfoHint';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import RecentOptions from './RecentOptions';
import ResultOptions from './ResultOptions';

// The search dialog: one box for words, phrases, references and names (a combobox: the input keeps
// the focus, ↑/↓ move the active option, Enter takes it, Escape closes).
//
// Under it, what the query finds (hooks/search/useSearchResults.js), or with nothing typed the pages
// read recently (hooks/search/useRecentOptions.js) and a few examples.
export default function VerseSearch({
  open, query, onQueryChange, onClose, onPickOccurrence, onJump, recentExclude = [], onPickRecent, onRemoveRecent, onClearRecent,
}) {
  const { t } = useTranslation();
  const listId = useId();
  const inputRef = useRef(null);
  // Tab stays inside the box, the reader behind it is inert, Escape closes it. Focus going back is
  // the reader's job (to the occurrence bar when one comes up), and the hook's own return to the
  // opener is the floor under it.
  const { dialogProps } = useDialog({ open, onClose, initialFocusRef: inputRef });

  const isTyped = query.trim().length > 0;
  const results = useSearchResults({ isOpen: open, query, idPrefix: `${listId}-opt`, onJump, onPickOccurrence });
  const recent = useRecentOptions({
    isOpen: open, isTyped, exclude: recentExclude, idPrefix: `${listId}-recent`, onPick: onPickRecent, onRemove: onRemoveRecent,
  });
  const list = isTyped ? results : recent;

  // Focus the box and select what is in it, so typing replaces the last query.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [open]);

  if (!open) return null;

  // Every button in the dialog hands the focus back to the box.
  const andFocus = (action) => (...args) => {
    action(...args);
    inputRef.current?.focus();
  };

  return (
    <div className="fixed inset-0 z-60 flex justify-center items-start p-3 sm:p-4 sm:pt-[9vh]" data-keeps-selection>
      <div data-dialog-keep className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        {...dialogProps}
        // Escape, Tab and keeping keys from the reader's shortcuts are useDialog's.
        onKeyDown={(e) => { list.onKeyDown(e); dialogProps.onKeyDown(e); }}
        aria-labelledby={undefined}
        aria-label={t('library.search.dialogLabel')}
        className="relative z-10 w-full max-w-160 max-h-[calc(100dvh-1.5rem)] sm:max-h-[78vh] flex flex-col bg-surface rounded-2xl shadow-float overflow-hidden"
      >
        <div className="flex items-center gap-2 ps-4 pe-2 border-b border-line">
          <FiSearch className="w-5 h-5 shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={list.choices.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={list.active.id}
            aria-label={t('library.search.dialogLabel')}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t('library.search.placeholder')}
            dir="auto"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="search-input flex-1 min-w-0 bg-transparent py-3.5 text-base text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {isTyped && (
            <IconButton
              size="sm" icon={FiX} iconClassName="w-4 h-4" tooltip={null}
              label={t('library.search.clear')} onClick={andFocus(() => onQueryChange(''))}
            />
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>{t('common.close')}</Button>
        </div>

        {isTyped ? (
          <ResultOptions id={listId} list={results} query={query} />
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain" data-search-empty>
            {recent.rows.length > 0 && (
              <RecentOptions id={listId} list={recent} onRemove={andFocus(onRemoveRecent)} onClear={andFocus(onClearRecent)} />
            )}
            <Examples onPick={andFocus(onQueryChange)} />
          </div>
        )}
        <KeyLegend canRemove={!isTyped && recent.rows.length > 0} />
      </div>
    </div>
  );
}

function Examples({ onPick }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const examples = [
    'الرحمن', 'يا أيها الذين آمنوا', fmtNum('2:255'), t('library.search.exampleSurah'), t('library.search.examplePage'),
  ];
  return (
    <div className="px-4 py-5">
      <p className="text-sm text-muted">{t('library.search.emptyBody')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {examples.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onPick(example)}
            dir="auto"
            className="min-h-8 pointer-coarse:min-h-11 px-3 rounded-lg bg-subtle text-sm text-ink hover:bg-sunken transition-colors"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}

// The keys, behind one hint, for whoever has a keyboard.
function KeyLegend({ canRemove }) {
  const { t } = useTranslation();
  const keys = (
    <span className="flex flex-col gap-1.5">
      <span><kbd className="search-kbd">↑</kbd> <kbd className="search-kbd">↓</kbd> {t('library.search.keys.move')}</span>
      <span><kbd className="search-kbd"><FiCornerDownLeft className="inline w-3 h-3" /></kbd> {t('library.search.keys.open')}</span>
      {canRemove && <span><kbd className="search-kbd">Del</kbd> {t('library.recent.keys.remove')}</span>}
      <span><kbd className="search-kbd">Esc</kbd> {t('library.search.keys.close')}</span>
    </span>
  );
  return (
    <div className="hidden sm:flex pointer-coarse:hidden items-center justify-end gap-1 px-4 py-1 border-t border-line text-caption text-muted">
      <span>{t('library.search.keys.title')}</span>
      <InfoHint label={t('library.search.keys.title')} size="xs" text={keys} />
    </div>
  );
}
