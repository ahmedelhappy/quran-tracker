import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_REVIEWS, PACES, paceLoad } from '../../utils/planOptions';
import ChoiceList from '../ui/ChoiceList';
import WholeNumber from '../ui/WholeNumber';

// How fast everything memorized comes round again: three paces, each with what it
// means in days and in pages for THIS reader, or a number of pages of their own.
// `pace` is 'light' | 'standard' | 'strong' | 'fixed'; `count` is the fixed number.
export default function ReviewPace({ pace, count, min = 1, memorized, onPace, onCount }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div>
      <ChoiceList
        name={`${id}-pace`}
        label={t('plan.reviewTitle')}
        value={pace}
        onChange={onPace}
        options={[
          ...PACES.map((p) => {
            const { pages, days } = paceLoad(p, memorized);
            return {
              value: p,
              label: t(`plan.pace.${p}`),
              description: t('plan.paceDays', { count: days }),
              meta: pages !== null ? t('plan.pacePages', { count: pages }) : null,
            };
          }),
          { value: 'fixed', label: t('plan.pace.fixed'), description: t('plan.paceFixed') },
        ]}
      />
      {pace === 'fixed' && (
        <div className="mt-3 flex items-center gap-3">
          <WholeNumber id={`${id}-count`} value={count} min={min} max={MAX_REVIEWS} onChange={onCount} className="w-24!" />
          <label htmlFor={`${id}-count`} className="text-sm text-ink-2">{t('plan.fixedLabel')}</label>
        </div>
      )}
    </div>
  );
}
