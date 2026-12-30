import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { getReciter, resolveReciterId } from '../../../data/reciters';
import { placeOver } from '../../../utils/placement';
import { hasOtherStyles, nameOfReciter } from '../../../utils/reciterSearch';
import { storage } from '../../../utils/safeStorage';
import { selectCls } from '../../ui/styles';
import ReciterList from './ReciterList';

const RECENTS_KEY = 'recentReciters';
const RECENTS_MAX = 4;
const LIST = { width: 340, least: 220, most: 460, gap: 8, margin: 12 }; // px

const readRecents = () => {
  const ids = storage.getJSON(RECENTS_KEY);
  return Array.isArray(ids) ? ids.filter((id) => resolveReciterId(id) === id).slice(0, RECENTS_MAX) : [];
};

// Picks the reciter: a button that looks like the selects beside it, and opens a list that can be searched,
// grouped by style, with the ones used lately on top (ReciterList). Not a <select>: with dozens of reciters the
// browser's own list is a long scroll without a search, and can't say which of two recordings by al-Husary is
// which.
export default function ReciterPicker({ value, onChange }) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const [place, setPlace] = useState(null); // where the open list is
  const isOpen = place !== null;
  const [recents, setRecents] = useState(readRecents);
  const buttonRef = useRef(null);
  const reciter = getReciter(value);
  const name = nameOfReciter(reciter, isArabic);
  const label = hasOtherStyles(reciter) ? `${name} · ${t(`library.reciters.style.${reciter.style}`)}` : name;

  const open = () => setPlace(placeOver(buttonRef.current.getBoundingClientRect(), { ...LIST, isArabic }));
  const close = ({ returnsFocus = false } = {}) => {
    setPlace(null);
    if (returnsFocus) buttonRef.current.focus();
  };
  const pick = (id) => {
    const next = [id, ...recents.filter((recent) => recent !== id)].slice(0, RECENTS_MAX);
    setRecents(next);
    storage.setJSON(RECENTS_KEY, next);
    if (id !== value) onChange(id);
    close({ returnsFocus: true });
  };
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (isOpen ? close() : open())}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`${t('library.audio.reciter')}: ${label}`}
        data-testid="reciter-picker"
        className={`${selectCls} text-start`}
      >
        <span className="block truncate">{label}</span>
      </button>
      {isOpen && createPortal(
        <ReciterList
          buttonRef={buttonRef}
          place={place}
          onMoved={open}
          value={value}
          recents={recents}
          isArabic={isArabic}
          onPick={pick}
          onClose={close}
        />,
        document.body,
      )}
    </>
  );
}
