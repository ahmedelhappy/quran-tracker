import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../hooks/useFmtNum';
import Modal from './ui/Modal';

/**
 * A recommended 7-step way to memorize one page, as a short read. The steps live
 * in i18n (`howTo.steps`), which the Library's own checklist reads too. Opened
 * from the Dashboard and from the Library's sidebar.
 */
export default function HowToMemorizeModal({ isOpen, onClose }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const steps = t('howTo.steps', { returnObjects: true });
  return (
    <Modal open={isOpen} onClose={onClose} title={t('howTo.title')}>
      <ol className="space-y-4">
        {(Array.isArray(steps) ? steps : []).map((step, i) => (
          <li key={i} className="flex items-start gap-3.5">
            <span className="w-7 h-7 rounded-full bg-brand-soft text-brand-ink inline-flex items-center justify-center shrink-0 text-sm font-semibold" aria-hidden="true">
              {fmtNum(i + 1)}
            </span>
            <div className="pt-0.5">
              <p className="text-[15px] font-semibold text-ink">{step.title}</p>
              <p className="text-[15px] leading-relaxed text-ink-2">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
