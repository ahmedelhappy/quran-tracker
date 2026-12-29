import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiBookmark, FiEdit2, FiMapPin, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import ErrorNotice from '../ErrorNotice';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { inputCls } from '../ui/styles';

// The reader's saved places. A row goes to its page; renaming, moving and removing
// are behind Edit, and naming a new one behind the plus, so at rest it is a plain
// list. The state is useBookmarks' (`bm`), and `data-bm-action` is how that hook
// finds the button that focus goes back to.
export default function Bookmarks({ bm, targetPage, onGo, fmtNum }) {
  const { t } = useTranslation();
  const id = useId();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const { bookmarks, bookmarksFailed } = bm;
  const managing = editing && bookmarks.length > 0;

  const add = async (e) => {
    e.preventDefault();
    if (await bm.addBookmark()) setAdding(false);
  };

  return (
    <section aria-labelledby={`${id}-h`}>
      <div className="flex items-center gap-1 min-h-9">
        <h2 id={`${id}-h`} className="grow text-[15px] font-semibold text-ink">{t('library.bookmarks.title')}</h2>
        {bookmarks.length > 0 && (
          <Button variant="ghost" size="sm" aria-pressed={managing} onClick={() => setEditing((v) => !v)}>
            {t(managing ? 'library.bookmarks.done' : 'library.bookmarks.edit')}
          </Button>
        )}
        <IconButton
          icon={adding ? FiX : FiPlus}
          label={adding ? t('common.cancel') : t('library.bookmarks.add', { n: fmtNum(targetPage) })}
          aria-expanded={adding}
          onClick={() => setAdding((v) => !v)}
        />
      </div>

      {adding && (
        <form onSubmit={add} className="mt-1 mb-2 flex gap-2">
          <input
            autoFocus
            value={bm.bookmarkLabel}
            onChange={(e) => bm.setBookmarkLabel(e.target.value)}
            maxLength={50}
            aria-label={t('library.bookmarks.labelPlaceholder')}
            placeholder={t('library.bookmarks.labelPlaceholder')}
            className={`${inputCls} min-w-0`}
          />
          <Button type="submit" className="h-11 shrink-0" loading={bm.savingBookmark}>{t('library.bookmarks.save')}</Button>
        </form>
      )}

      {bookmarksFailed && <ErrorNotice variant="inline" message={t('library.bookmarks.loadError')} onRetry={() => bm.reloadBookmarks()} />}
      {bookmarks.length === 0
        ? !bookmarksFailed && !adding && <p className="text-sm text-muted">{t('library.bookmarks.empty')}</p>
        : (
          <ul className="-mx-2">
            {bookmarks.map((b) => {
              const name = b.label || t('library.bookmarks.pageLabel', { n: fmtNum(b.pageNumber) });
              const here = b.pageNumber === targetPage;
              return (
                <li key={b._id} ref={(el) => { if (el) bm.bookmarkRowRefs.current.set(b._id, el); else bm.bookmarkRowRefs.current.delete(b._id); }} className="flex items-center">
                  {bm.renamingBookmarkId === b._id ? (
                    <input
                      autoFocus
                      onFocus={(e) => e.target.select()}
                      value={bm.renameDraft}
                      onChange={(e) => bm.setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); bm.finishRenameBookmark(b, true, { refocus: true }); }
                        else if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); bm.finishRenameBookmark(b, false, { refocus: true }); }
                      }}
                      onBlur={() => bm.finishRenameBookmark(b, true)}
                      maxLength={50}
                      placeholder={t('library.bookmarks.pageLabel', { n: fmtNum(b.pageNumber) })}
                      aria-label={t('library.bookmarks.renameLabel', { name })}
                      className={`${inputCls} mx-2 min-w-0`}
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onGo(b.pageNumber)}
                        aria-current={here ? 'page' : undefined}
                        className={`grow min-w-0 min-h-10 pointer-coarse:min-h-11 px-2 rounded-lg flex items-center gap-2.5 text-start text-[15px] hover:bg-subtle transition-colors ${here ? 'text-brand-ink font-medium' : 'text-ink'}`}
                      >
                        <FiBookmark className={`w-4 h-4 shrink-0 ${here ? 'fill-current' : 'text-muted'}`} aria-hidden="true" />
                        <span className="grow truncate" dir="auto">{name}</span>
                        {b.label && <span className="shrink-0 text-[13px] text-muted tabular-nums">{fmtNum(b.pageNumber)}</span>}
                      </button>
                      {managing && (
                        <span className="flex shrink-0">
                          <IconButton size="sm" data-bm-action="rename" icon={FiEdit2} iconClassName="w-4 h-4" label={t('library.bookmarks.renameFor', { name })} tooltip={t('library.bookmarks.rename')} onClick={() => bm.startRenameBookmark(b)} />
                          {!here && (
                            <IconButton size="sm" data-bm-action="move" icon={FiMapPin} iconClassName="w-4 h-4" label={t('library.bookmarks.moveFor', { name, n: fmtNum(targetPage) })} tooltip={t('library.bookmarks.moveTo', { n: fmtNum(targetPage) })} onClick={() => bm.requestMoveBookmark(b, targetPage)} />
                          )}
                          <IconButton size="sm" variant="danger" data-bm-action="remove" icon={FiTrash2} iconClassName="w-4 h-4" label={t('library.bookmarks.removeFor', { name })} tooltip={t('library.bookmarks.remove')} onClick={() => bm.requestRemoveBookmark(b)} />
                        </span>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
