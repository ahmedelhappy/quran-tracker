import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiX } from 'react-icons/fi';
import { useFmtNum } from '../../hooks/useFmtNum';
import { rangesToPages, toPageRanges, validateRanges } from '../../utils/pageRanges';
import { fullyCoveredPages, withWholePages } from '../../utils/unitRanges';
import { TOTAL_PAGES } from '../../utils/verseIndex';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import NumberInput from '../ui/NumberInput';
import { inputCls } from '../ui/styles';

const EMPTY = { start: '', end: '' };

function RangeRow({ id, row, error, canRemove, onChange, onRemove }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const errorId = `page-range-error-${id}`;
  const message = error.end || error.start;
  const field = (side, label, hint) => (
    <NumberInput
      value={row[side]}
      onChange={(text) => onChange({ ...row, [side]: text })}
      aria-label={t(label)}
      aria-invalid={!!error[side]}
      aria-describedby={message ? errorId : undefined}
      placeholder={fmtNum(hint)}
      className={`${inputCls} text-center tabular-nums`}
    />
  );
  return (
    <div>
      <div className="flex items-center gap-2">
        {field('start', 'onboarding.rangeStart', 1)}
        <span className="shrink-0 text-sm text-ink-2">{t('onboarding.to')}</span>
        {field('end', 'onboarding.rangeEnd', TOTAL_PAGES)}
        <IconButton icon={FiX} variant="danger" label={t('tooltips.removeRange')} onClick={onRemove} disabled={!canRemove} />
      </div>
      {message && <p id={errorId} className="mt-1 text-sm text-danger-ink">{t(message)}</p>}
    </div>
  );
}

// The selection as rows of pages, "from … to …", typed in. The rows start from the whole pages selected
// and replace them; what is selected of a page in part has no row, and is kept.
//
// `onErrorsChange(hasErrors)`: a row became wrong, or none is any more. The rows go when the tab does,
// and their errors with them: a parent that kept "has errors" would block its Continue or Save with
// nothing on screen to say why.
export default function PageRanges({ coverage, setCoverage, onErrorsChange }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState(() => toPageRanges([...fullyCoveredPages(coverage)]));
  const errors = validateRanges(rows);
  const hasErrors = errors.some(({ start, end }) => start || end);

  const report = useEffectEvent((has) => onErrorsChange?.(has));
  useEffect(() => {
    report(hasErrors);
    return () => report(false);
  }, [hasErrors]);

  const change = (next) => {
    setRows(next);
    setCoverage((current) => withWholePages(current, rangesToPages(next)));
  };
  // Taking the last row out leaves an empty one to type in.
  const remove = (i) => change(rows.length > 1 ? rows.filter((_, k) => k !== i) : [EMPTY]);

  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <RangeRow
          key={i}
          id={i}
          row={row}
          error={errors[i]}
          canRemove={rows.length > 1 || row.start !== '' || row.end !== ''}
          onChange={(changed) => change(rows.map((r, k) => (k === i ? changed : r)))}
          onRemove={() => remove(i)}
        />
      ))}
      <Button variant="ghost" size="sm" icon={FiPlus} className="-ms-3" onClick={() => setRows([...rows, EMPTY])}>{t('onboarding.addRange')}</Button>
    </div>
  );
}
