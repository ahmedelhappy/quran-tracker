import { useReaderContext } from '../../../hooks/reader/readerContext';

// Goes to a page, and puts away the phone's sheet that was asked to.
export function useGo() {
  const { layout, nav } = useReaderContext();
  return (page) => {
    nav.goToPage(page);
    layout.closeSheet();
  };
}
