import { useReaderContext } from '../../hooks/reader/readerContext';
import { useFmtNum } from '../../hooks/useFmtNum';
import TafsirPanel from '../TafsirPanel';

// The tafsir, tied to the reader. From lg it is a column of the row rather than something over the
// page: the page's column narrows, and the page, scaled as one, is drawn smaller instead of being
// covered. The side panel makes room for it (useReaderLayout). Below lg it is a sheet.
export default function ReaderTafsir() {
  const fmtNum = useFmtNum();
  const { names, layout, recitation, tafsir, stepVerse } = useReaderContext();
  return (
    <TafsirPanel
      verse={tafsir.verse}
      panelVerseKey={tafsir.verseKey}
      edition={tafsir.edition}
      onEditionChange={tafsir.setEdition}
      dialog={tafsir.dialog}
      onClose={tafsir.close}
      isWide={layout.isWide}
      width={tafsir.width}
      onWidthCommit={tafsir.setWidth}
      stepOrd={tafsir.ord}
      onStep={stepVerse}
      playingOrd={recitation.playingOrd}
      isPlaying={recitation.isPlaying}
      onToggleVerseAudio={recitation.toggleVerse}
      verseRef={names.verse}
      fmtNum={fmtNum}
      isArabic={names.isArabic}
    />
  );
}
