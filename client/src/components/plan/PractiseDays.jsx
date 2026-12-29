import { useTranslation } from 'react-i18next';
import { weekOrder } from '../../utils/planOptions';
import DayPicker from '../ui/DayPicker';

// The days with a plan. What is kept is the other ones (`offDays`, JavaScript day
// numbers); at least one day stays on.
export default function PractiseDays({ offDays, onChange }) {
  const { t, i18n } = useTranslation();
  const toggle = (day) => {
    if (offDays.includes(day)) onChange(offDays.filter((d) => d !== day));
    else if (offDays.length < 6) onChange([...offDays, day]);
  };
  return (
    <DayPicker
      label={t('plan.daysTitle')}
      days={weekOrder(i18n.language === 'ar').map((day) => ({
        key: day, label: t(`plan.day${day}`), on: !offDays.includes(day), onToggle: () => toggle(day),
      }))}
    />
  );
}
