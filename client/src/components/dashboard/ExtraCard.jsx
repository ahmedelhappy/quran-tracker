import { useState } from 'react';
import { storage } from '../../utils/safeStorage';
import ErrorBoundary from '../ErrorBoundary';
import { RegionFallback } from '../ErrorNotice';
import Disclosure from '../ui/Disclosure';
import { cardCls } from '../ui/styles';

// A card beside the plan that folds: its name, and what matters of it on the same line while it is
// folded. It opens the way it was left on this device (`storageKey`); `defaultOpen` is for before
// that. A crash inside it stays inside it.
export default function ExtraCard({ title, summary, storageKey, defaultOpen = false, testId, name, children }) {
  const [open, setOpen] = useState(() => {
    const left = storage.get(storageKey);
    return left === null ? defaultOpen : left === '1';
  });
  return (
    <Disclosure
      title={title}
      summary={open ? null : summary}
      open={open}
      onOpenChange={(next) => { setOpen(next); storage.set(storageKey, next ? '1' : '0'); }}
      className={cardCls}
      titleClassName="text-base sm:text-lg"
      buttonClassName="px-4 sm:px-6 min-h-14 sm:min-h-16 rounded-2xl"
      bodyClassName="px-4 sm:px-6 pb-4 sm:pb-5"
      data-testid={testId}
    >
      <ErrorBoundary name={name} fallback={({ reset }) => <RegionFallback variant="inline" onRetry={reset} />}>
        {children}
      </ErrorBoundary>
    </Disclosure>
  );
}
