import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiBookmark, FiEdit2, FiMapPin, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useFmtNum } from '../../../hooks/useFmtNum';
import ErrorNotice from '../../ErrorNotice';
import Button from '../../ui/Button';
import IconButton from '../../ui/IconButton';
import InlineEdit from '../../ui/InlineEdit';
import { inputCls } from '../../ui/styles';
import { useGo } from './useGo';

const NAME_MAX = 50;

function AddForm({ bookmarks: { draft, setDraft, add, isAdding }, onAdded }) {
  const { t } = useTranslation();
  const submit = async (e) => {
    e.preventDefault();
    if (await add()) onAdded();
  };
  return (
    <form onSubmit={submit} className="mt-1 mb-2 flex gap-2">
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={NAME_MAX}
        aria-label={t('library.bookmarks.labelPlaceholder')}
        placeholder={t('library.bookmarks.labelPlaceholder')}
        className={`${inputCls} min-w-0`}
      />
      <Button type="submit" className="h-11 shrink-0" loading={isAdding}>{t('library.bookmarks.save')}</Button>
    </form>
  );
}

// What can be done to a bookmark. `data-bm-action` is how hooks/bookmarks finds the button that focus
// goes back to.
function Actions({ name, targetPage, isHere, onRename, onMove, onRemove }) {
  const { t } = useTranslation();
  return (
    <span className="flex shrink-0">
      <IconButton
        size="sm" data-bm-action="rename" icon={FiEdit2} iconClassName="w-4 h-4" onClick={onRename}
        label={t('library.bookmarks.renameFor', { name })} tooltip={t('library.bookmarks.rename')}
      />
      {!isHere && (
        <IconButton
          size="sm" data-bm-action="move" icon={FiMapPin} iconClassName="w-4 h-4" onClick={onMove}
          label={t('library.bookmarks.moveFor', { name, n: targetPage })} tooltip={t('library.bookmarks.moveTo', { n: targetPage })}
        />
      )}
      <IconButton
        size="sm" variant="danger" data-bm-action="remove" icon={FiTrash2} iconClassName="w-4 h-4" onClick={onRemove}
        label={t('library.bookmarks.removeFor', { name })} tooltip={t('library.bookmarks.remove')}
      />
    </span>
  );
}

function BookmarkRow({ bookmark, bookmarks, targetPage, isManaging }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const go = useGo();
  const [isRenaming, setIsRenaming] = useState(false);
  const { _id: id, label, pageNumber } = bookmark;
  const pageName = t('library.bookmarks.pageLabel', { n: pageNumber });
  const name = label || pageName;
  const isHere = pageNumber === targetPage;

  if (isRenaming) {
    return (
      <InlineEdit
        text={label ?? ''}
        onDone={(typed, byKeyboard) => {
          setIsRenaming(false);
          if (byKeyboard) bookmarks.focusAction(id, 'rename');
          if (typed !== null) bookmarks.rename(bookmark, typed);
        }}
        maxLength={NAME_MAX}
        placeholder={pageName}
        aria-label={t('library.bookmarks.renameLabel', { name })}
        className={`${inputCls} mx-2 min-w-0`}
      />
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => go(pageNumber)}
        aria-current={isHere ? 'page' : undefined}
        className={`grow min-w-0 min-h-10 pointer-coarse:min-h-11 px-2 rounded-lg flex items-center gap-2.5 text-start text-ui hover:bg-subtle transition-colors ${isHere ? 'text-brand-ink font-medium' : 'text-ink'}`}
      >
        <FiBookmark className={`w-4 h-4 shrink-0 ${isHere ? 'fill-current' : 'text-muted'}`} aria-hidden="true" />
        <span className="grow truncate" dir="auto">{name}</span>
        {label && <span className="shrink-0 text-caption text-muted tabular-nums">{fmtNum(pageNumber)}</span>}
      </button>
      {isManaging && (
        <Actions
          name={name}
          targetPage={targetPage}
          isHere={isHere}
          onRename={() => setIsRenaming(true)}
          onMove={() => bookmarks.askToMove(bookmark, targetPage)}
          onRemove={() => bookmarks.askToRemove(bookmark)}
        />
      )}
    </>
  );
}

// The reader's saved places (`bookmarks`: hooks/bookmarks/useBookmarks.js). A row goes to its page;
// renaming, moving and removing are behind Edit, and naming a new one behind the plus, so at rest it is
// a plain list.
export default function Bookmarks() {
  const { t } = useTranslation();
  const titleId = useId();
  const { signedIn, nav: { activePage: targetPage }, bookmarks } = useReaderContext();
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const plusRef = useRef(null);
  const { list, isFailed, reload, rowRef } = bookmarks;
  const isManaging = isEditing && list.length > 0;
  if (!signedIn) return null;

  // The form goes, and the focus with it, unless it is given back to the button that opened it.
  const closeForm = () => {
    setIsAdding(false);
    plusRef.current.focus();
  };
  return (
    <section aria-labelledby={titleId}>
      <div className="flex items-center gap-1 min-h-9">
        <h2 id={titleId} className="grow text-ui font-semibold text-ink">{t('library.bookmarks.title')}</h2>
        {list.length > 0 && (
          <Button variant="ghost" size="sm" aria-pressed={isManaging} onClick={() => setIsEditing((v) => !v)}>
            {t(isManaging ? 'library.bookmarks.done' : 'library.bookmarks.edit')}
          </Button>
        )}
        <IconButton
          ref={plusRef}
          icon={isAdding ? FiX : FiPlus}
          label={isAdding ? t('common.cancel') : t('library.bookmarks.add', { n: targetPage })}
          aria-expanded={isAdding}
          onClick={() => setIsAdding((v) => !v)}
        />
      </div>

      {isAdding && <AddForm bookmarks={bookmarks} onAdded={closeForm} />}
      {isFailed && <ErrorNotice variant="inline" message={t('library.bookmarks.loadError')} onRetry={() => reload()} />}
      {list.length === 0 && !isFailed && !isAdding && <p className="text-sm text-muted">{t('library.bookmarks.empty')}</p>}
      {list.length > 0 && (
        <ul className="-mx-2">
          {list.map((bookmark) => (
            <li key={bookmark._id} ref={rowRef(bookmark._id)} className="flex items-center">
              <BookmarkRow bookmark={bookmark} bookmarks={bookmarks} targetPage={targetPage} isManaging={isManaging} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
