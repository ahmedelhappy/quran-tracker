import { useTranslation } from 'react-i18next';
import { FiCheck } from 'react-icons/fi';
import { round1 } from '../../utils/formatNumber';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';

// Three ladders, each measured by one number. A rung is [how many, id, picture].
const LADDERS = [
  { id: 'pages', rungs: [[1, 'first_page', '🌱'], [10, '10_pages', '📖'], [50, '50_pages', '🎯'], [100, '100_pages', '💯'], [300, '300_pages', '🌟'], [604, 'hafiz', '👑']] },
  { id: 'juz', rungs: [[1, 'first_juz', '📚'], [5, '5_juz', '📕'], [10, '10_juz', '📗'], [15, '15_juz', '📘'], [30, '30_juz', '🕋']] },
  { id: 'streak', rungs: [[3, 'streak_3', '🔥'], [7, 'streak_7', '⚡'], [30, 'streak_30', '💪'], [100, 'streak_100', '🏆']] },
];

// The badges as three short lists. An earned one is ticked; the next one shows how
// far along it is, and those after it only what they ask for.
export default function Badges({ pages, juz, streak }) {
  const { t } = useTranslation();
  const now = { pages, juz, streak };
  return (
    <div className="grid gap-4 md:grid-cols-3 items-start">
      {LADDERS.map(({ id, rungs }) => {
        const have = now[id];
        const earned = rungs.filter(([goal]) => have >= goal).length;
        return (
          <Card
            key={id}
            title={t(`progress.ladder.${id}`)}
            action={<span className="text-sm text-muted tabular-nums">{t('progress.nOf', { n: earned, total: rungs.length })}</span>}
          >
            <ol className="space-y-4">
              {rungs.map(([goal, badge, picture], i) => {
                const got = i < earned;
                return (
                  <li key={badge} className="flex items-start gap-3">
                    <span className={`w-10 h-10 shrink-0 rounded-full inline-flex items-center justify-center text-xl ${got ? 'bg-brand-soft' : 'bg-subtle grayscale opacity-60'}`} aria-hidden="true">{picture}</span>
                    <div className="grow min-w-0">
                      <p className="text-[15px] leading-snug font-medium text-ink">{t(`achievements.${badge}_name`)}</p>
                      <p className="text-[13px] leading-snug text-muted">{t(`achievements.${badge}_desc`)}</p>
                      {i === earned && (
                        <>
                          <ProgressBar className="h-1.5 mt-2" value={have} max={goal} label={t(`achievements.${badge}_name`)} />
                          <p className="mt-1 text-[13px] text-ink-2">{t(`progress.toGo.${id}`, { count: round1(goal - have) })}</p>
                        </>
                      )}
                    </div>
                    {got && (
                      <span className="shrink-0 mt-0.5 text-brand-ink">
                        <FiCheck className="w-5 h-5" aria-hidden="true" /><span className="sr-only">{t('progress.earned')}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </Card>
        );
      })}
    </div>
  );
}
