import { useTranslation } from 'react-i18next';
import { formatSurahNames, formatSegmentLabel, isMultiSurahPage } from '../../utils/surahDisplay';
import { formatPageList, joinParts } from '../../utils/formatNumber';
import { intlLocale } from '../../utils/intlLocale';

const parts = (iso, isAr) => {
  const d = new Date(`${iso}T00:00:00Z`);
  const f = (o) => d.toLocaleDateString(intlLocale(isAr), { ...o, timeZone: 'UTC' });
  return { weekday: f({ weekday: 'long' }), date: f({ month: 'short', day: 'numeric' }) };
};

// What is new on a day: every page of it, and its surah when that is one surah.
const newLabel = (infos, count, isAr, t) => {
  if (infos.length === 0) return count > 0 ? t('dashboard.reviewCount', { count }) : null;
  const nums = infos.map((p) => p.pageNumber);
  const pages = nums.length === 1
    ? t('dashboard.fmtPage', { num: nums[0] })
    : t('dashboard.fmtPagesMulti', { nums: formatPageList(nums, isAr) });
  // A half-page plan's day is a single segment: which half says more than the
  // surah's name, which would not tell the two apart.
  const segment = infos.length === 1 ? formatSegmentLabel(infos[0].segment, isAr, t) : null;
  if (segment) return joinParts([pages, segment], isAr);
  const surah = formatSurahNames(infos[0], isAr);
  const oneSurah = !infos.some(isMultiSurahPage) && infos.every((p) => formatSurahNames(p, isAr) === surah);
  return joinParts([pages, oneSurah && surah], isAr);
};

const DayRow = ({ date, isToday, isOffDay, newText, reviewCount }) => {
  const { t, i18n } = useTranslation();
  const { weekday, date: shortDate } = parts(date, i18n.language === 'ar');
  return (
    <li data-testid="week-day" className="grid grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[9rem_minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 py-3.5">
      <div className="row-span-2 sm:row-span-1">
        <p className={`text-[15px] ${isToday ? 'font-semibold text-brand-ink' : 'font-medium text-ink'}`}>{isToday ? t('dashboard.today') : weekday}</p>
        <p className="text-[13px] text-muted">{shortDate}</p>
      </div>
      {isOffDay ? (
        <p className="text-[15px] text-muted sm:col-span-2 self-center">{t('dashboard.week.restDay')}</p>
      ) : (
        <>
          <p className="text-[15px] text-ink sm:self-center">{newText ?? <span className="text-muted">{t('dashboard.week.noNew')}</span>}</p>
          <p className="text-sm text-review-ink sm:self-center sm:text-end">
            {reviewCount > 0 ? t('dashboard.week.toReview', { count: reviewCount }) : ''}
          </p>
        </>
      )}
    </li>
  );
};

// Today and the six days after it, as one list. Today's numbers come from the
// loaded plan (its daily total does not shrink as pages are ticked off); the
// coming days are the server's projection.
export default function WeekPlan({ today, todayDate, days }) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  return (
    <ul className="divide-y divide-line">
      <DayRow
        date={todayDate}
        isToday
        isOffDay={today?.isOffDay}
        newText={newLabel(today?.newPages ?? [], 0, isAr, t)}
        reviewCount={today?.stats?.dailyReviewTotal
          ?? ((today?.reviewPages?.length ?? 0) + (today?.recentReviewPages?.length ?? 0))}
      />
      {(days ?? []).map((day) => (
        <DayRow
          key={day.date}
          date={day.date}
          isOffDay={day.isOffDay}
          newText={newLabel(day.newPagesInfo ?? (day.newPageInfo ? [day.newPageInfo] : []), day.newPagesCount ?? 0, isAr, t)}
          reviewCount={day.reviewPagesCount ?? 0}
        />
      ))}
    </ul>
  );
}
