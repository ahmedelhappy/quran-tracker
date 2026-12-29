import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiChevronLeft, FiChevronRight, FiChevronUp, FiHeadphones, FiPause, FiPlay, FiSidebar, FiSkipBack, FiSkipForward, FiSliders, FiX } from 'react-icons/fi';
import MushafZoomControl from '../MushafZoomControl';
import { TimerChip, TimerSummary } from '../timer/TimerSummary';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';

// The reader's one bar, always at the bottom of the window. What it holds depends
// on what is going on (Library.jsx decides): a verse's actions, the drawing tools,
// or these, the recitation and the way around.

// `player`: { playing, buffering, active, disabled, atStart, atEnd, status, detail,
// counting, failed, onToggle, onPrev, onNext, onRetry, onStop }.
function Transport({ player }) {
  const { t } = useTranslation();
  const { playing, buffering, disabled } = player;
  return (
    // Playback runs left to right in both languages, like every player's.
    <div dir="ltr" className="flex items-center gap-0.5 shrink-0">
      <IconButton icon={FiSkipBack} iconClassName="w-4 h-4" label={t('tooltips.prevVerse')} onClick={player.onPrev} disabled={disabled || player.atStart} />
      <IconButton variant="solid" size="lg" className="rounded-full!" label={t(playing ? 'tooltips.pause' : 'tooltips.play')} onClick={player.onToggle} disabled={disabled}>
        {buffering && playing
          ? <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" aria-hidden="true" />
          : playing ? <FiPause className="w-5 h-5" aria-hidden="true" /> : <FiPlay className="w-5 h-5 ms-0.5" aria-hidden="true" />}
      </IconButton>
      <IconButton icon={FiSkipForward} iconClassName="w-4 h-4" label={t('tooltips.nextVerse')} onClick={player.onNext} disabled={disabled || player.atEnd} />
    </div>
  );
}

// 44 px for a finger without room of its own in the line.
const REACH = "pointer-coarse:before:absolute pointer-coarse:before:-inset-x-2 pointer-coarse:before:-inset-y-2.5 pointer-coarse:before:content-['']";

function PlayStatus({ player }) {
  const { t } = useTranslation();
  return (
    <div className="grow min-w-0 leading-tight">
      {player.failed ? (
        // Retry plays the verse again, the same as pressing play: said here so the
        // error is not a dead end (M-14).
        <p role="alert" className="text-sm text-danger-ink">
          {t('library.audioError')}{' '}
          <button type="button" onClick={player.onRetry} className={`relative min-h-6 font-semibold underline underline-offset-2 ${REACH}`}>{t('common.retry')}</button>
        </p>
      ) : <p className="truncate max-[360px]:whitespace-normal max-[360px]:line-clamp-2 text-sm font-medium text-ink">{player.status}</p>}
      {/* How far a passage has come is worth a second line; a reciter's name is not. */}
      <p data-testid="repeat-progress" className={`text-caption text-muted ${player.counting ? '' : 'truncate'}`}>{player.detail}</p>
    </div>
  );
}

// A computer's bar: one line between the docked panels.
export function WideBar({ player, settings, zoom, fmtNum, panelOpen, onPanel, onTimer, tafsirOpen, onTafsir }) {
  const { t } = useTranslation();
  const panelLabel = t(panelOpen ? 'library.sidebar.hide' : 'library.sidebar.show');
  return (
    <>
      <IconButton data-testid="sidebar-toggle" icon={FiSidebar} iconClassName="w-4.5 h-4.5 rtl:-scale-x-100" active={panelOpen} aria-pressed={panelOpen} label={panelLabel} onClick={onPanel} />
      {/* A running time would be out of sight with its panel hidden. */}
      {!panelOpen && <TimerChip onOpen={onTimer} />}
      <span className="w-px h-6 mx-1 bg-line shrink-0" aria-hidden="true" />
      <Transport player={player} />
      <PlayStatus player={player} />
      {settings}
      <MushafZoomControl zoom={zoom} fmtNum={fmtNum} />
      <Button variant="ghost" size="sm" data-testid="tafsir-toggle" icon={FiBookOpen} aria-pressed={tafsirOpen} className={tafsirOpen ? 'bg-brand-soft' : ''} onClick={onTafsir}>{t('library.tafsir')}</Button>
    </>
  );
}

// A phone's: the page and the way to turn it, with a line for the recitation above
// it only while there is one. `place`: { name, page, separator }; a long surah name is
// cut short, the page's number never.
export function CompactBar({ player, onSettings, repeating, place, placeLabel, onPlace, onNext, onPrev, atLast, atFirst, onTools }) {
  const { t } = useTranslation();
  return (
    <>
      {player.active && (
        <div className="flex items-center gap-1 pt-1.5">
          <Transport player={player} />
          <PlayStatus player={player} />
          <IconButton icon={FiSliders} active={repeating} label={t('library.audio.settings')} onClick={onSettings} />
          <IconButton icon={FiX} label={t('library.audio.stop')} onClick={player.onStop} />
        </div>
      )}
      <div className="flex items-center gap-0.5 h-14">
        {/* dir=ltr: left is forward in the mushaf, in both languages. */}
        <div className="grow min-w-0 flex items-center" dir="ltr">
          <IconButton size="lg" icon={FiChevronLeft} label={t('library.nextPage')} tooltip={null} onClick={onNext} disabled={atLast} />
          <button
            type="button"
            data-tour="lib-nav"
            onClick={onPlace}
            aria-haspopup="dialog"
            className="grow min-w-0 h-11 px-2 rounded-xl flex items-center justify-center gap-1.5 text-sm font-semibold text-ink hover:bg-subtle"
          >
            <span className="sr-only">{placeLabel}</span>
            <bdi className="min-w-0 flex">
              <span className="truncate">{place.name}</span>
              <span className="shrink-0 whitespace-pre">{place.name ? place.separator : ''}{place.page}</span>
            </bdi>
            <FiChevronUp className="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
          </button>
          <IconButton size="lg" icon={FiChevronRight} label={t('library.prevPage')} tooltip={null} onClick={onPrev} disabled={atFirst} />
        </div>
        {!player.active && <IconButton size="lg" icon={FiHeadphones} label={t('library.listen')} tooltip={null} onClick={player.onToggle} disabled={player.disabled} />}
        <button type="button" data-testid="reader-tools-open" data-tour="lib-tools" onClick={onTools} aria-haspopup="dialog" className="shrink-0 min-w-11 h-11 px-3 rounded-xl inline-flex flex-col items-center justify-center leading-tight text-sm font-semibold text-brand-ink hover:bg-brand-soft">
          {/* A running time sits over the word, which leaves the page's name its room. */}
          <TimerSummary onlyLive plain />
          {t('library.tools.title')}
        </button>
      </div>
    </>
  );
}
