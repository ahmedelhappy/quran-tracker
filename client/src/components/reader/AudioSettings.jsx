import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { RECITERS, RECITER_STYLES } from '../../services/quranApi';
import { SURAH_PAGES } from '../../data/surahPages';
import { ayahCount, ordOf, pageOfOrd, verseOfOrd } from '../../utils/verseIndex';
import ReciterPicker from '../ReciterPicker';
import Button from '../ui/Button';
import Segmented from '../ui/Segmented';
import { selectCls } from '../ui/styles';
import { REPEAT_COUNTS, SPEEDS, VERSE_COUNTS } from './options';

// One setting per line: its name, then its choices (under it on the narrowest phones).
const Row = ({ label, htmlFor, children }) => (
  <div className="grid min-[360px]:grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
    {htmlFor
      ? <label htmlFor={htmlFor} className="text-sm text-ink-2">{label}</label>
      : <span className="text-sm text-ink-2" aria-hidden="true">{label}</span>}
    <div className="min-w-0">{children}</div>
  </div>
);

const Choice = ({ label, ...rest }) => <Row label={label}><Segmented full size="sm" label={label} {...rest} /></Row>;

const Count = ({ counts, fmtNum, ...rest }) => (
  <Choice {...rest} options={counts.map((n) => ({ value: n, label: n === Infinity ? '∞' : `×${fmtNum(n)}` }))} />
);

// A list beside its name has little width, so the words get more of it.
const slimSelect = `${selectCls} ps-3! pe-8! bg-[position:right_8px_center]! rtl:bg-[position:left_8px_center]!`;

// One end of the passage. Any verse of the Quran is reachable, so this is a surah
// and then one of its verses, two short lists, rather than one list of all 6236.
const VerseSelect = ({ label, ord, onChange, isArabic, fmtNum }) => {
  const { t } = useTranslation();
  const id = useId();
  const v = verseOfOrd(ord) ?? { surahNumber: 1, ayahNumber: 1 };
  return (
    <Row label={label} htmlFor={id}>
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
        <select
          id={id}
          value={v.surahNumber}
          // The verse stays in range when the surah shrinks under it.
          onChange={(e) => { const s = Number(e.target.value); onChange(ordOf(s, Math.min(v.ayahNumber, ayahCount(s)))); }}
          className={slimSelect}
        >
          {SURAH_PAGES.map((s) => <option key={s.number} value={s.number}>{`${fmtNum(s.number)}. ${isArabic ? s.arabic : s.name}`}</option>)}
        </select>
        <select
          aria-label={`${label}: ${t('library.audio.verseNumber')}`}
          value={v.ayahNumber}
          onChange={(e) => onChange(ordOf(v.surahNumber, Number(e.target.value)))}
          className={slimSelect}
        >
          {Array.from({ length: ayahCount(v.surahNumber) }, (_, i) => <option key={i} value={i + 1}>{fmtNum(i + 1)}</option>)}
        </select>
      </div>
    </Row>
  );
};

// Everything about how the recitation plays. `compact` (a sheet on a phone) picks
// the reciter from the platform's own list; a computer gets the searchable one.
export default function AudioSettings({ compact, reciter, onReciter, speed, onSpeed, pause, onPause, repeat, fmtNum }) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const id = useId();
  const { mode, onMode, verse, onVerse, start, end, onRange, inRange, onInRange, whole, onWhole, onPlay } = repeat;
  const pages = [pageOfOrd(start), pageOfOrd(end)];
  return (
    <div className="space-y-3">
      {compact ? (
        <Row label={t('library.audio.reciter')} htmlFor={`${id}-reciter`}>
          <select id={`${id}-reciter`} value={reciter} onChange={(e) => onReciter(e.target.value)} className={slimSelect}>
            {RECITER_STYLES.map((style) => (
              <optgroup key={style} label={t(`library.reciters.style.${style}`)}>
                {RECITERS.filter((r) => r.style === style).map((r) => <option key={r.id} value={r.id}>{isArabic ? r.nameAr : r.nameEn}</option>)}
              </optgroup>
            ))}
          </select>
        </Row>
      ) : (
        <Row label={t('library.audio.reciter')}><ReciterPicker value={reciter} onChange={onReciter} isArabic={isArabic} /></Row>
      )}
      <Choice label={t('library.audio.speed')} value={speed} onChange={onSpeed} options={SPEEDS.map((s) => ({ value: s, label: `${fmtNum(s)}×` }))} />
      <Choice
        data-testid="verse-pause"
        label={t('library.audio.versePause')}
        value={pause}
        onChange={onPause}
        options={[{ value: 'natural', label: t('library.audio.versePauseNatural') }, { value: 'tight', label: t('library.audio.versePauseTight') }]}
      />

      <hr className="border-line" />

      <Choice
        label={t('library.audio.repeat')}
        value={mode}
        onChange={onMode}
        options={[
          { value: 'off', label: t('library.audio.repeatOff') },
          { value: 'verse', label: t('library.audio.repeatVerse') },
          { value: 'range', label: t('library.audio.repeatRange') },
        ]}
      />
      {mode === 'verse' && <Count label={t('library.audio.times')} counts={REPEAT_COUNTS} value={verse} onChange={onVerse} fmtNum={fmtNum} data-testid="repeat-verse-count" />}
      {mode === 'range' && (
        <>
          {/* Verses anywhere in the Quran: playing turns the pages to follow. */}
          <VerseSelect label={t('library.audio.rangeFrom')} ord={start} onChange={(ord) => onRange(ord, Math.max(ord, end))} isArabic={isArabic} fmtNum={fmtNum} />
          <VerseSelect label={t('library.audio.rangeTo')} ord={end} onChange={(ord) => onRange(Math.min(ord, start), ord)} isArabic={isArabic} fmtNum={fmtNum} />
          {/* In the order they apply: each verse drilled, then the passage again. */}
          <Count label={t('library.audio.repeatEachVerse')} counts={VERSE_COUNTS} value={inRange} onChange={onInRange} fmtNum={fmtNum} data-testid="repeat-range-verse-count" />
          <Count label={t('library.audio.repeatWholeRange')} counts={REPEAT_COUNTS} value={whole} onChange={onWhole} fmtNum={fmtNum} data-testid="repeat-range-count" />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-caption text-muted">
              {t(pages[0] === pages[1] ? 'library.audio.rangeSpanOnePage' : 'library.audio.rangeSpan', {
                verses: t('library.span.verses', { count: end - start + 1, n: fmtNum(end - start + 1) }),
                from: fmtNum(pages[0]), to: fmtNum(pages[1]),
              })}
            </p>
            <Button onClick={onPlay}>{t('library.audio.playRange')}</Button>
          </div>
        </>
      )}
    </div>
  );
}
