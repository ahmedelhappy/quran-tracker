import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_REVIEWS, PACES, paceLoad } from '../../utils/planOptions';
import ChoiceList from '../ui/ChoiceList';
import { inputCls } from '../ui/styles';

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
          <input
            id={`${id}-count`}
            type="number" inputMode="numeric" min={min} max={MAX_REVIEWS} value={count}
            onChange={(e) => { const n = parseInt(e.target.value, 10); if (!Number.isNaN(n) && n >= min && n <= MAX_REVIEWS) onCount(n); }}
            className={`${inputCls} w-24! text-center tabular-nums`}
          />
          <label htmlFor={`${id}-count`} className="text-sm text-ink-2">{t('plan.fixedLabel')}</label>
        </div>
      )}
    </div>
  );
}
