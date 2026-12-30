import { useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiSearch, FiX } from 'react-icons/fi';
import { useActiveOption } from '../../../hooks/search/useActiveOption';
import { useEscape, usePressOutside } from '../../../hooks/useDismiss';
import { listen } from '../../../utils/listen';
import { nameOfReciter, reciterGroups } from '../../../utils/reciterSearch';
import { keepFocus } from '../../search/keepFocus';
import IconButton from '../../ui/IconButton';
import { inputCls } from '../../ui/styles';

function SearchBox({ inputRef, query, setQuery, ...rest }) {
  const { t } = useTranslation();
  const clear = () => {
    setQuery('');
    inputRef.current.focus();
  };
  return (
    <div className="p-2 border-b border-line">
      <div className="relative">
        <FiSearch className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-label={t('library.reciters.search')}
          placeholder={t('library.reciters.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          data-testid="reciter-search"
          className={`${inputCls} ps-9! pe-11!`}
          {...rest}
        />
        {query && (
          <span className="absolute top-1/2 -translate-y-1/2 end-1">
            <IconButton size="sm" icon={FiX} iconClassName="w-4 h-4" label={t('library.reciters.clear')} tooltip={null} onClick={clear} />
          </span>
        )}
      </div>
    </div>
  );
}

// `isLately`: among those used lately, where the style is not said by the group's name.
function Reciter({ reciter, id, isArabic, isLately, isSelected, isActive, onPoint, onPick }) {
  const { t } = useTranslation();
  return (
    <div
      id={id}
      role="option"
      aria-selected={isSelected}
      data-reciter={reciter.id}
      onMouseDown={keepFocus}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onPoint(); }}
      onClick={onPick}
      className={`mx-1 flex items-center gap-2 rounded-lg px-2.5 py-2 cursor-pointer text-sm ${
        isActive ? 'bg-subtle' : ''} ${isSelected ? 'text-brand-ink font-semibold' : 'text-ink'}`}
    >
      <span className="flex-1 min-w-0">
        <span className="block truncate">{nameOfReciter(reciter, isArabic)}</span>
        {/* The other script underneath, so that he can be told by either spelling. <bdi> isolates its direction
            without turning its alignment around. */}
        <span className="block truncate text-caption font-normal text-muted"><bdi>{nameOfReciter(reciter, !isArabic)}</bdi></span>
      </span>
      {isLately && <span className="shrink-0 text-caption font-normal text-muted">{t(`library.reciters.style.${reciter.style}`)}</span>}
      <FiCheck className={`w-4 h-4 shrink-0 text-brand-ink ${isSelected ? '' : 'invisible'}`} aria-hidden="true" />
    </div>
  );
}

// The open list of a ReciterPicker, over the button.
//
// KEYBOARD. The focus stays in the search box all the time and the list is driven from there: ↑ ↓ Home End
// move, Enter picks, Escape closes with the focus back on the button. Being in a field, the reader's own
// shortcuts (the arrows turn pages, the letters pick tools) stand down by themselves.
//
// WHERE. On <body>, with a fixed position measured from the button (`place`), because the settings it belongs to
// scroll; `onMoved` measures again when they do.
// data-keeps-selection: using it never lets go of the verse that was picked. data-reciter-panel: a press in it
// doesn't count as one outside those settings.
export default function ReciterList({ buttonRef, place, onMoved, value, recents, isArabic, onPick, onClose }) {
  const { t } = useTranslation();
  const uid = useId();
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const [query, setQuery] = useState(null); // null: not touched yet

  const groups = useMemo(() => reciterGroups(query ?? '', { recents, isArabic }), [query, recents, isArabic]);
  const reciters = groups.flatMap((group) => group.reciters);
  // It opens on the reciter in use, and on the first that is found once something is typed.
  const active = useActiveOption({
    idPrefix: `${uid}-option`,
    count: reciters.length,
    start: query === null ? Math.max(0, reciters.findIndex(({ id }) => id === value)) : 0,
    startsOverWith: query,
  });

  const follow = useEffectEvent(onMoved);
  useEffect(() => listen(window, { resize: () => follow(), scroll: () => follow() }, true), []);
  // Typing straight away is the point with a keyboard. On a touch screen it would throw the soft one over the
  // very list the reader came to scroll.
  useEffect(() => {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) inputRef.current.focus({ preventScroll: true });
  }, []);
  usePressOutside([panelRef, buttonRef], () => onClose());
  useEscape(() => onClose({ returnsFocus: true }));

  const onKeyDown = (e) => {
    if (e.key === 'Tab') { onClose(); return; }
    if (active.onArrow(e) || !reciters.length) return;
    const isToEnd = !query && (e.key === 'Home' || e.key === 'End'); // else they move through what is typed
    if (e.key !== 'Enter' && !isToEnd) return;
    e.preventDefault();
    if (isToEnd) active.pick(e.key === 'Home' ? 0 : reciters.length - 1);
    else onPick(reciters[active.index].id);
  };

  return (
    <div
      ref={panelRef}
      data-keeps-selection
      data-reciter-panel
      dir={isArabic ? 'rtl' : 'ltr'}
      style={{ position: 'fixed', ...place }}
      className="z-50 flex flex-col bg-surface rounded-2xl border border-line shadow-float overflow-hidden"
    >
      <SearchBox
        inputRef={inputRef}
        query={query ?? ''}
        setQuery={setQuery}
        onKeyDown={onKeyDown}
        aria-controls={`${uid}-list`}
        aria-activedescendant={active.id}
      />
      <div id={`${uid}-list`} role="listbox" aria-label={t('tooltips.reciter')} className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-1">
        {!reciters.length && <p className="px-4 py-6 text-center text-sm text-muted">{t('library.reciters.noMatch', { query })}</p>}
        {groups.map(({ key, first, reciters: ofGroup }) => (
          <div key={key} role="group" aria-labelledby={`${uid}-${key}`}>
            <p id={`${uid}-${key}`} className="sticky top-0 z-10 px-3.5 pt-2.5 pb-1 text-caption text-muted bg-surface">
              {t(key === 'recent' ? 'library.reciters.recent' : `library.reciters.style.${key}`)}
            </p>
            {ofGroup.map((reciter, i) => (
              <Reciter
                key={reciter.id}
                reciter={reciter}
                id={active.idOf(first + i)}
                isArabic={isArabic}
                isLately={key === 'recent'}
                isSelected={reciter.id === value}
                isActive={first + i === active.index}
                onPoint={() => active.pick(first + i)}
                onPick={() => onPick(reciter.id)}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="px-3.5 py-2 border-t border-line text-caption text-muted">{t('library.reciters.hafsNote')}</p>
    </div>
  );
}
