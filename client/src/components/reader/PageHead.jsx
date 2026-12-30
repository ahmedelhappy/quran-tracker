import { useTranslation } from 'react-i18next';
import { FiBookmark, FiEdit2, FiEye, FiEyeOff } from 'react-icons/fi';
import { juzOfPage } from '../../data/juzRanges';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useFmtNum } from '../../hooks/useFmtNum';
import IconButton from '../ui/IconButton';

const TOOL = 'text-review-ink! hover:bg-black/5! dark:hover:bg-white/10!';

const pencilLabel = ({ anchor, toolsOpen }, page) => {
  if (anchor !== page) return 'library.draw.enter';
  return toolsOpen ? 'library.draw.exit' : 'library.draw.showTools';
};

// The pencil, from which the drawing tools hang, and the eye that hides the marks. The clicks are theirs: one
// on the card makes its page the active one.
function Tools({ page }) {
  const { t } = useTranslation();
  const { marksVisible, setMarksVisible, marking, drawing } = useReaderContext();
  return (
    <>
      <IconButton
        ref={drawing.anchor === page ? drawing.pencilRef : undefined}
        size="sm"
        variant={drawing.isOn ? 'solid' : 'ghost'}
        className={drawing.isOn ? '' : TOOL}
        icon={FiEdit2}
        iconClassName="w-4 h-4"
        label={t('library.draw.enter')}
        tooltip={t(pencilLabel(drawing, page))}
        aria-pressed={drawing.isOn}
        onClick={(e) => { e.stopPropagation(); drawing.pressPencil(page); }}
        disabled={marking.on}
      />
      <IconButton
        size="sm"
        className={TOOL}
        icon={marksVisible ? FiEye : FiEyeOff}
        iconClassName="w-4 h-4"
        label={t(marksVisible ? 'library.annotations.hideAll' : 'library.annotations.showAll')}
        onClick={(e) => { e.stopPropagation(); setMarksVisible(!marksVisible); }}
        disabled={drawing.isOn}
      />
    </>
  );
}

// What a printed mushaf has above its text: the surah, and the Juz in the corner. On a computer the page's own
// tools are on the Juz's inner side; a phone has them in its Tools sheet.
export default function PageHead({ page, verses }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { signedIn, names, layout, bookmarks } = useReaderContext();
  const hasTools = signedIn && layout.isWide;
  return (
    <div className="flex items-center justify-between gap-2 min-h-8 mb-1 px-2 text-caption font-medium text-review-ink select-none" dir="rtl">
      <span className="min-w-0 flex items-center gap-1.5">
        {bookmarks.pages.has(page) && <FiBookmark className="w-3.5 h-3.5 shrink-0 text-brand-ink fill-current" role="img" aria-label={t('library.bookmarks.marked')} />}
        <span className="truncate">{names.surahsOf(verses)}</span>
      </span>
      <span className="shrink-0 flex items-center gap-1">
        {hasTools && <Tools page={page} />}
        <span className={hasTools ? 'ms-1' : ''}>{t('library.juzInfoLabel', { n: fmtNum(juzOfPage(page)) })}</span>
      </span>
    </div>
  );
}
