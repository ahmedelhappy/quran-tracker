import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useDialog } from '../../hooks/useDialog';
import { useFmtNum } from '../../hooks/useFmtNum';
import { verseButton } from '../../utils/mushafDom';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { inputCls } from '../ui/styles';

const MAX_LENGTH = 2000;            // the longest note the server keeps
const COUNT_FROM = MAX_LENGTH * 0.9; // the count shows only once the end is in sight

// One verse's note (useNote): a sheet over the page on a phone, a panel at the window's edge
// otherwise, like the tafsir's.
export default function NoteSheet() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { names, layout, note } = useReaderContext();
  const { sheet, draft, saving, textRef } = note;
  const { dialogProps, titleId } = useDialog({
    open: true,
    onClose: note.dismiss,
    modal: layout.isPhone,
    fallbackFocus: () => verseButton(sheet.verseKey),
    onKeyDown: (e) => { if (e.key === 'Escape' && note.isDirty) { e.preventDefault(); note.hold(); } },
  });
  return (
    <>
      <div data-dialog-keep className="md:hidden fixed inset-0 bg-black/50 z-50" onClick={note.close} />
      <div
        {...dialogProps}
        data-keeps-selection
        className={'fixed z-50 bg-surface shadow-float flex flex-col inset-x-0 bottom-0 max-h-[78dvh] rounded-t-3xl '
          + 'md:inset-x-auto md:inset-y-0 md:end-0 md:w-[400px] md:max-h-none md:rounded-none md:border-s md:border-line'}
      >
        <div className="flex items-start justify-between gap-2 ps-5 pe-3 pt-3 pb-2">
          <div className="min-w-0 pt-1">
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              {t(sheet.isNew ? 'library.annotations.addNote' : 'library.annotations.editNote')}
            </h2>
            <p className="text-sm text-muted">{names.ofKey(sheet.verseKey)}</p>
          </div>
          <IconButton icon={FiX} label={t('tooltips.close')} tooltip={null} onClick={note.close} />
        </div>
        <div className="overflow-y-auto px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <textarea
            ref={textRef}
            data-autofocus
            aria-label={t('library.annotations.noteLabel')}
            value={draft}
            onChange={(e) => note.setDraft(e.target.value)}
            maxLength={MAX_LENGTH}
            rows={7}
            dir="auto"
            placeholder={t('library.annotations.notePlaceholder')}
            className={`${inputCls} h-auto! py-3 leading-relaxed resize-none`}
          />
          {/* Always there, so that the hint is announced when it appears. */}
          <p role="status" className="min-h-5 mt-1 text-caption text-review-ink">{note.hint ? t('library.annotations.unsavedHint') : ''}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="grow text-caption text-muted tabular-nums">
              {draft.length > COUNT_FROM ? `${fmtNum(draft.length)} / ${fmtNum(MAX_LENGTH)}` : ''}
            </span>
            {!sheet.isNew && (
              <Button variant="dangerOutline" onClick={note.remove} disabled={saving}>{t('library.annotations.delete')}</Button>
            )}
            <Button onClick={note.save} disabled={saving}>{t('library.annotations.save')}</Button>
          </div>
        </div>
      </div>
    </>
  );
}
