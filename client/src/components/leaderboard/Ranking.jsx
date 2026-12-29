import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';

// The first three places stand out by their number's own disc.
const PLACE = { 1: 'bg-review-soft text-review-ink', 2: 'bg-sunken text-ink', 3: 'bg-sunken text-ink' };

function Row({ entry: { rank, displayName, streak, pages, isMe }, showStreak }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  return (
    <tr className={isMe ? 'bg-brand-soft' : ''} aria-current={isMe || undefined}>
      <td className="w-14 ps-3 sm:ps-5 py-2.5">
        <span className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-sm font-semibold ${PLACE[rank] ?? 'text-muted'}`}>{fmtNum(rank)}</span>
      </td>
      {/* A row is about a person, so the name heads it. */}
      <th scope="row" className="py-2.5 px-2 text-start font-medium text-ink max-w-0 w-full">
        <span className="flex flex-wrap items-center gap-x-2 min-w-0">
          {/* Isolated, so "Bilal K." keeps its full stop at its end in Arabic. */}
          <bdi className="min-w-0 wrap-break-word leading-snug">{displayName}</bdi>
          {isMe && <span className="shrink-0 text-caption font-semibold text-brand-ink">{t('leaderboard.you')}</span>}
        </span>
      </th>
      {showStreak && <td className="py-2.5 px-2 text-end text-ink-2">{fmtNum(streak)}</td>}
      <td className="py-2.5 ps-2 pe-4 sm:pe-6 text-end font-semibold text-ink">{fmtNum(pages)}</td>
    </tr>
  );
}

// The board, as the server ranks it: `entries`, and `me` when the reader's own place is below them.
// Ranks are unique within a board; entries carry no user ids (only isMe).
export default function Ranking({ board: { entries, me, meInTop }, isWeek }) {
  const { t } = useTranslation();
  // A streak is a count of days up to now, so it has no place in "this week".
  const showStreak = !isWeek;
  return (
    <table className="w-full text-ui tabular-nums">
      <caption className="sr-only">{t('leaderboard.title')}: {t(isWeek ? 'leaderboard.thisWeek' : 'leaderboard.allTime')}</caption>
      <thead className="text-caption text-muted">
        <tr className="border-b border-line">
          <th scope="col" className="ps-3 sm:ps-5 py-3 font-medium text-start"><span className="sr-only">{t('leaderboard.rank')}</span></th>
          <th scope="col" className="px-2 py-3 font-medium text-start">{t('leaderboard.player')}</th>
          {showStreak && <th scope="col" className="px-2 py-3 font-medium text-end">{t('leaderboard.streak')}</th>}
          <th scope="col" className="ps-2 pe-4 sm:pe-6 py-3 font-medium text-end">{t('leaderboard.pages')}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {entries.map((entry) => <Row key={entry.rank} entry={entry} showStreak={showStreak} />)}
      </tbody>
      {me && !meInTop && (
        <tfoot className="border-t-4 border-double border-line-strong"><Row entry={me} showStreak={showStreak} /></tfoot>
      )}
    </table>
  );
}
