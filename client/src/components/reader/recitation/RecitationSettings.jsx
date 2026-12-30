import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { REPEAT_COUNTS, SPEEDS, VERSE_COUNTS } from '../../../data/readerOptions';
import { RECITERS, RECITER_STYLES } from '../../../data/reciters';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useFmtNum } from '../../../hooks/useFmtNum';
import { nameOfReciter } from '../../../utils/reciterSearch';
import { ayahCount, ordOf, pageOfOrd, verseOfOrd } from '../../../utils/verseIndex';
import SurahOptions from '../../SurahOptions';
import Button from '../../ui/Button';
import Segmented from '../../ui/Segmented';
import { selectCls } from '../../ui/styles';
import ReciterPicker from './ReciterPicker';

// A list beside its name has little width, so the words get more of it.
const slimSelect = `${selectCls} ps-3! pe-8! bg-[position:right_8px_center]! rtl:bg-[position:left_8px_center]!`;

// One setting per line: its name, then its choices (under it on the narrowest phones).
function Row({ label, htmlFor, children }) {
  return (
    <div className="grid min-[360px]:grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
      {htmlFor
        ? <label htmlFor={htmlFor} className="text-sm text-ink-2">{label}</label>
        : <span className="text-sm text-ink-2" aria-hidden="true">{label}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Choice({ label, ...rest }) {
  return <Row label={label}><Segmented full size="sm" label={label} {...rest} /></Row>;
}

// How often something is said: the counts it can have (`counts`), and which of the repeat's it is (`of`).
function Count({ label, counts, of, ...rest }) {
  const fmtNum = useFmtNum();
  const { recitation: { repeat, setRepeat } } = useReaderContext();
  return (
    <Choice
      label={label}
      value={repeat[of]}
      onChange={(times) => setRepeat({ [of]: times })}
      options={counts.map((n) => ({ value: n, label: n === Infinity ? '∞' : `×${fmtNum(n)}` }))}
      {...rest}
    />
  );
}

// A phone picks from the platform's own list; a computer gets one that can be searched.
function Reciter() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const { layout, recitation: { reciter, setReciter } } = useReaderContext();
  const label = t('library.audio.reciter');
  if (layout.isWide) return <Row label={label}><ReciterPicker value={reciter} onChange={setReciter} /></Row>;
  return (
    <Row label={label} htmlFor={id}>
      <select id={id} value={reciter} onChange={(e) => setReciter(e.target.value)} className={slimSelect}>
        {RECITER_STYLES.map((style) => (
          <optgroup key={style} label={t(`library.reciters.style.${style}`)}>
            {RECITERS.filter((one) => one.style === style).map((one) => (
              <option key={one.id} value={one.id}>{nameOfReciter(one, i18n.language === 'ar')}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </Row>
  );
}

// One end of the passage. Any verse of the Quran can be reached, so this is a surah and then one of its verses,
// two short lists, rather than one list of all 6236.
function VerseSelect({ label, ord, onChange }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const id = useId();
  const { surahNumber, ayahNumber } = verseOfOrd(ord) ?? { surahNumber: 1, ayahNumber: 1 };
  // The verse stays inside when the surah gets shorter under it.
  const pickSurah = (surah) => onChange(ordOf(surah, Math.min(ayahNumber, ayahCount(surah))));
  return (
    <Row label={label} htmlFor={id}>
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
        <select id={id} value={surahNumber} onChange={(e) => pickSurah(Number(e.target.value))} className={slimSelect}>
          <SurahOptions />
        </select>
        <select
          aria-label={`${label}: ${t('library.audio.verseNumber')}`}
          value={ayahNumber}
          onChange={(e) => onChange(ordOf(surahNumber, Number(e.target.value)))}
          className={slimSelect}
        >
          {Array.from({ length: ayahCount(surahNumber) }, (_, i) => <option key={i} value={i + 1}>{fmtNum(i + 1)}</option>)}
        </select>
      </div>
    </Row>
  );
}

// The passage that repeats: verses anywhere in the Quran, since playing turns the pages to follow. It can never
// end before it starts.
function Passage() {
  const { t } = useTranslation();
  const { layout, recitation: { repeat: { start, end }, playPassage }, pickSpan } = useReaderContext();
  const [from, to] = [pageOfOrd(start), pageOfOrd(end)];
  const count = end - start + 1;
  const play = () => {
    layout.closeSheet();
    playPassage(start, end);
  };
  return (
    <>
      <VerseSelect label={t('library.audio.rangeFrom')} ord={start} onChange={(ord) => pickSpan(ord, Math.max(ord, end))} />
      <VerseSelect label={t('library.audio.rangeTo')} ord={end} onChange={(ord) => pickSpan(Math.min(ord, start), ord)} />
      {/* In the order they apply: each verse drilled, then the passage again. */}
      <Count label={t('library.audio.repeatEachVerse')} counts={VERSE_COUNTS} of="each" data-testid="repeat-range-verse-count" />
      <Count label={t('library.audio.repeatWholeRange')} counts={REPEAT_COUNTS} of="whole" data-testid="repeat-range-count" />
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-caption text-muted">
          {t(from === to ? 'library.audio.rangeSpanOnePage' : 'library.audio.rangeSpan', {
            verses: t('library.span.verses', { count, n: count }), from, to,
          })}
        </p>
        <Button onClick={play}>{t('library.audio.playRange')}</Button>
      </div>
    </>
  );
}

function Repeat() {
  const { t } = useTranslation();
  const { selection, recitation: { repeat, setRepeat } } = useReaderContext();
  // While a passage repeats, it IS what is picked on the page.
  const pickMode = (mode) => {
    setRepeat({ mode });
    selection.setSpan(mode === 'range' ? { startOrd: repeat.start, endOrd: repeat.end } : null);
  };
  return (
    <>
      <Choice
        label={t('library.audio.repeat')}
        value={repeat.mode}
        onChange={pickMode}
        options={[
          { value: 'off', label: t('library.audio.repeatOff') },
          { value: 'verse', label: t('library.audio.repeatVerse') },
          { value: 'range', label: t('library.audio.repeatRange') },
        ]}
      />
      {repeat.mode === 'verse' && (
        <Count label={t('library.audio.times')} counts={REPEAT_COUNTS} of="verse" data-testid="repeat-verse-count" />
      )}
      {repeat.mode === 'range' && <Passage />}
    </>
  );
}

// Everything about how the recitation plays: over the bar on a computer (RecitationMenu), in a sheet on a
// phone.
export default function RecitationSettings() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { recitation: { rate, setRate, pauseStyle, setPauseStyle } } = useReaderContext();
  return (
    <div className="space-y-3">
      <Reciter />
      <Choice
        label={t('library.audio.speed')}
        value={rate}
        onChange={setRate}
        options={SPEEDS.map((speed) => ({ value: speed, label: `${fmtNum(speed)}×` }))}
      />
      <Choice
        data-testid="verse-pause"
        label={t('library.audio.versePause')}
        value={pauseStyle}
        onChange={setPauseStyle}
        options={[
          { value: 'natural', label: t('library.audio.versePauseNatural') },
          { value: 'tight', label: t('library.audio.versePauseTight') },
        ]}
      />
      <hr className="border-line" />
      <Repeat />
    </div>
  );
}
