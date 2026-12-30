import { useTranslation } from 'react-i18next';
import PagesPerDay from '../plan/PagesPerDay';
import PracticeDays from '../plan/PracticeDays';
import StartFrom from '../plan/StartFrom';
import Card from '../ui/Card';

// How many new pages, on which days, and from where. `onboarding` is what useOnboarding() answers.
export default function NewPagesStep({ onboarding: { plan, change, finishText } }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <Card title={t('plan.pagesTitle')}>
        <PagesPerDay value={plan.pages} onChange={(pages) => change({ pages })} />
        <p role="status" className="mt-4 text-ui text-ink-2">{finishText && t('onboarding.finishAt', { finish: finishText })}</p>
      </Card>
      <Card title={t('plan.daysTitle')}>
        <PracticeDays offDays={plan.offDays} onChange={(offDays) => change({ offDays })} />
      </Card>
      <Card title={t('plan.startTitle')}>
        <StartFrom direction={plan.direction} startPage={plan.startPage} onChange={change} />
      </Card>
    </div>
  );
}
