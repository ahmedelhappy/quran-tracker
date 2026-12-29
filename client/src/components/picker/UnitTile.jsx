import { useTranslation } from 'react-i18next';
import { percent, pressedOf } from '../../utils/unitRanges';

const LOOK = {
  full: 'bg-brand text-white border-brand',
  removed: 'bg-danger-soft border-danger-line text-danger-ink',
  partial: 'bg-review-soft border-review-line text-review-ink',
  none: 'bg-surface border-line-strong text-ink hover:bg-subtle',
};
const SAID = { removed: 'onboarding.tileRemoved', partial: 'onboarding.tilePartial' };

// One unit to select (`selection`: hooks/useUnitSelection.js). In the editor its name also says what
// the change does to it, which is otherwise only a colour, and a part of a unit shows how much it is
// (`isRoomy`: where there is room for the figure).
export default function UnitTile({ selection, kind, n, name, isRoomy = true, className, children }) {
  const { t } = useTranslation();
  const status = selection.statusOf(kind, n);
  const pct = percent(selection.shareOf(kind, n));
  const said = selection.isEditor && SAID[status];
  return (
    <button
      type="button"
      data-tile-id={n}
      {...selection.pressProps(kind, n)}
      aria-pressed={pressedOf(status)}
      aria-label={said ? t(said, { unit: name, pct }) : name}
      className={`${className} border cursor-pointer transition-colors touch-pan-y select-none forced-color-adjust-none ${LOOK[status]}`}
    >
      {children}
      {isRoomy && selection.isEditor && status === 'partial' && (
        <>{' '}<span className="text-xs leading-none font-medium" aria-hidden="true">{t('common.percent', { n: pct })}</span></>
      )}
    </button>
  );
}
