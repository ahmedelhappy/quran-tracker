import { useTranslation } from 'react-i18next';
import Bookmarks from './Bookmarks';
import GoTo from './GoTo';
import Marks from './Marks';
import Practice from './Practice';
import SignInNudge from './SignInNudge';

// Everything around the page that is not the bar, beside it on a computer: the way around, the bookmarks,
// working on the page, and what was marked. A phone has the same in two sheets (ReaderSheets).
export default function ReaderPanel() {
  const { t } = useTranslation();
  return (
    <aside aria-label={t('library.sidebar.label')} data-keeps-selection className="reader-panel reader-panel--start sticky top-0 h-dvh w-80 shrink-0 pt-16 bg-surface border-e border-line">
      <div className="h-full overflow-y-auto overscroll-contain px-5 pt-5 pb-8 space-y-6">
        <GoTo />
        <SignInNudge />
        <Bookmarks />
        <Practice />
        <Marks />
      </div>
    </aside>
  );
}
