import { useTranslation } from 'react-i18next';
import { joinParts } from '../../utils/formatNumber';
import { optionForPage, paceLoad } from '../../utils/planOptions';
import ReviewPace from '../plan/ReviewPace';
import Button from '../ui/Button';
import Card from '../ui/Card';

const WEEK = [0, 1, 2, 3, 4, 5, 6];

const startNameOf = ({ startPage, direction }, t) => {
  if (startPage == null) return t(`plan.start.${direction}`);
  const [unit, n] = (optionForPage(startPage) ?? '').split('-');
  return unit === 'juz' ? t('common.juzN', { n }) : t('dashboard.fmtPage', { num: startPage });
};

// The plan in a few lines: { label, value, step: the one that set it, if there is one to go back to }.
const linesOf = ({ plan, memorizedCount, startsFromZero, knowsItAll, finishText }, { t, isArabic }) => {
  const reviews = plan.pace === 'fixed' ? plan.count : paceLoad(plan.pace, memorizedCount).pages;
  const restDays = WEEK.filter((day) => plan.offDays.includes(day)).map((day) => t(`plan.day${day}`)).join(isArabic ? '، ' : ', ');
  return [
    {
      label: t('onboarding.sumMemorized'),
      value: startsFromZero ? t('onboarding.sumNothing') : t('units.pages', { count: memorizedCount }),
      step: 1,
    },
    !knowsItAll && {
      label: t('onboarding.sumNew'),
      value: joinParts([t('onboarding.sumPerDay', { count: plan.pages }), startNameOf(plan, t)], isArabic),
      step: 2,
    },
    !knowsItAll && { label: t('onboarding.sumRest'), value: restDays || t('onboarding.sumNoRest'), step: 2 },
    !startsFromZero && reviews !== null && { label: t('onboarding.sumReview'), value: t('plan.pacePages', { count: reviews }) },
    finishText && { label: t('onboarding.sumFinish'), value: finishText },
  ].filter(Boolean);
};

function Line({ label, value, onChange }) {
  const { t } = useTranslation();
  return (
    <div className="relative ps-4 sm:ps-6 pe-24 min-h-14 py-2 flex flex-col justify-center sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-ui font-medium text-ink">
        {value}
        {onChange && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute end-2 sm:end-4 top-1/2 -translate-y-1/2"
            onClick={onChange}
            aria-label={t('onboarding.changeItem', { item: label })}
          >
            {t('onboarding.change')}
          </Button>
        )}
      </dd>
    </div>
  );
}

// The plan that came out of the answers, each line leading back to the step that set it, and the pace of the
// reviews for whoever has something to review. `onboarding` is what useOnboarding() answers.
export default function PlanStep({ onboarding, goTo }) {
  const { t, i18n } = useTranslation();
  const { plan, change, memorizedCount, startsFromZero } = onboarding;
  return (
    <div className="space-y-4">
      <Card as="div" padded={false}>
        <dl className="divide-y divide-line">
          {linesOf(onboarding, { t, isArabic: i18n.language === 'ar' }).map(({ label, value, step }) => (
            <Line key={label} label={label} value={value} onChange={step && (() => goTo(step))} />
          ))}
        </dl>
      </Card>
      {!startsFromZero && (
        <Card title={t('plan.reviewTitle')} hint={t('plan.reviewHint')}>
          <ReviewPace
            pace={plan.pace}
            count={plan.count}
            memorized={memorizedCount}
            onPace={(pace) => change({ pace })}
            onCount={(count) => change({ count })}
          />
        </Card>
      )}
    </div>
  );
}
