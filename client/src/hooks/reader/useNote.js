import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLatest } from '../useLatest';
import { useToast } from '../useToast';

// The note sheet: one verse's note, to write, change or remove.
//
// Typing that exists nowhere else is never lost without a word (M-12). Escape refuses to close over
// it and says what to do (`hold`); any other way of closing keeps it one Undo away; and turning the
// page, which also happens by itself while a recitation runs, leaves such a sheet open: it belongs
// to its verse, not to the view.
//
//   onOpen()   something else gives way to the sheet: the two side panels never stack
export function useNote({ currentPage, marks, change, onOpen }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [sheet, setSheet] = useState(null); // { pageNumber, verseKey, isNew, saved }
  const [draft, setDraft] = useState('');
  const [hinting, setHinting] = useState(false);
  const [saving, setSaving] = useState(false);
  const textRef = useRef(null);
  const isDirty = sheet != null && draft.trim() !== sheet.saved.trim();
  const focus = () => textRef.current?.focus({ preventScroll: true });

  const show = (next, text) => {
    setSheet(next);
    setDraft(text);
    setHinting(false);
  };
  const close = () => {
    if (isDirty) {
      showToast(t('library.annotations.draftDiscarded'), 'info', {
        action: { label: t('library.annotations.draftRestore'), onClick: () => latest.current.reopen(sheet, draft) },
      });
    }
    setSheet(null);
  };
  // Whatever is open by then gets the same treatment.
  const reopen = (...note) => {
    close();
    onOpen();
    show(...note);
  };
  const latest = useLatest({ reopen });

  const [seenPage, setSeenPage] = useState(currentPage);
  if (seenPage !== currentPage) {
    setSeenPage(currentPage);
    if (!isDirty) setSheet(null);
  }

  const open = (pageNumber, verseKey) => {
    if (marks.refuseUnknown(pageNumber)) return;
    if (sheet?.pageNumber === pageNumber && sheet.verseKey === verseKey) { focus(); return; }
    const saved = marks.find(pageNumber, 'note', verseKey)?.text;
    reopen({ pageNumber, verseKey, isNew: saved == null, saved: saved ?? '' }, saved ?? '');
  };

  // Undone like the other marks: the server's reply has the text that was there before.
  const write = async (text) => {
    if (saving) return;
    if (!text && sheet.isNew) { setSheet(null); return; } // nothing to save or remove
    const { pageNumber, verseKey } = sheet;
    setSaving(true);
    const saved = await change([{ kind: 'note', pageNumber, verseKey, value: text || null }], 'note',
      t(text ? 'library.annotations.noteSaved' : 'library.annotations.noteDeleted'));
    setSaving(false);
    if (saved) setSheet(null);
  };

  return {
    sheet, draft, setDraft, saving, isDirty, textRef, open, close,
    hint: hinting && isDirty,
    dismiss: () => setSheet(null),
    hold: () => { setHinting(true); focus(); },
    save: () => write(draft.trim()),
    remove: () => write(''),
  };
}
