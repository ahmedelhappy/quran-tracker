import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { PAGE_CHOICES, parsePages } from '../../utils/planOptions';
import NumberInput from '../ui/NumberInput';
import { inputCls } from '../ui/styles';

const chipCls = (on) => `h-11 min-w-12 px-3 sm:min-w-14 sm:px-4 rounded-xl border text-[15px] font-semibold tabular-nums transition-colors ${
  on ? 'bg-brand border-brand text-white' : 'border-line-strong text-ink hover:bg-subtle'}`;

// New pages a day: the usual four, or any half step up to ten. The chosen number
// is always a valid one; what is typed counts once it is.
export default function PagesPerDay({ value, onChange }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const id = useId();
  const [custom, setCustom] = useState(!PAGE_CHOICES.includes(value));
  // What is in the box while it is being typed in; otherwise the value itself.
  const [draft, setDraft] = useState(null);
  const other = custom || !PAGE_CHOICES.includes(value);
  const wrong = draft !== null && draft !== '' && parsePages(draft) === null;

  return (
    <div>
      <div role="group" aria-label={t('plan.pagesTitle')} className="flex flex-wrap gap-2">
        {PAGE_CHOICES.map((n) => {
          const on = !other && value === n;
          return (
            <button key={n} type="button" aria-pressed={on} onClick={() => { setCustom(false); setDraft(null); onChange(n); }} className={chipCls(on)}>
              {fmtNum(n)}
            </button>
          );
        })}
        <button type="button" aria-pressed={other} onClick={() => setCustom(true)} className={chipCls(other)}>
          {t('plan.pagesOther')}
        </button>
      </div>
      {other && (
        <div className="mt-3 flex items-center gap-3">
          <NumberInput
            decimal
            id={id}
            aria-label={t('plan.pagesTitle')}
            aria-invalid={wrong || undefined}
            aria-describedby={`${id}-range`}
            value={draft ?? value}
            onChange={(text) => {
              setDraft(text);
              const pages = parsePages(text);
              if (pages !== null) onChange(pages);
            }}
            onBlur={() => setDraft(null)}
            className={`${inputCls} w-24! text-center tabular-nums`}
          />
          <span id={`${id}-range`} className={`text-sm ${wrong ? 'text-danger-ink' : 'text-muted'}`}>{t('plan.pagesRange')}</span>
        </div>
      )}
    </div>
  );
}
