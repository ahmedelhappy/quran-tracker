import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import NewPagesStep from '../components/onboarding/NewPagesStep';
import PlanStep from '../components/onboarding/PlanStep';
import StepsHeader from '../components/onboarding/StepsHeader';
import { useSteps } from '../components/onboarding/useSteps';
import MemorizedUnitPicker from '../components/picker/MemorizedUnitPicker';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { useOnboarding } from '../hooks/useOnboarding';

const STEPS = 3;

// Three short steps: what is memorized, the pace, and the plan that comes out of them. Someone starting from zero
// is asked nothing about reviews, and someone who has it all is asked nothing about new pages. Everything can be
// changed in Settings, and Back keeps every answer.
export default function Onboarding() {
  const { t } = useTranslation();
  const onboarding = useOnboarding();
  const { coverage, setCoverage, memorizedCount, startsFromZero, knowsItAll, isSaving, save } = onboarding;
  // The Pages tab's rows are the picker's own; it says when they stop being valid.
  const [hasRangeErrors, setHasRangeErrors] = useState(false);
  const { step, goTo, titleRef } = useSteps();
  // The middle step is all about new pages.
  const hop = knowsItAll ? 2 : 1;

  return (
    <div className="min-h-dvh bg-canvas flex flex-col">
      <StepsHeader step={step} steps={STEPS} />

      <main id="main-content" className="grow w-full max-w-2xl mx-auto px-4 sm:px-6 pt-7 pb-8">
        <h1 ref={titleRef} tabIndex={-1} className="text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight text-ink">
          {t(`onboarding.title${step}`)}
        </h1>
        <p className="mt-1.5 mb-6 text-base text-ink-2">{t(`onboarding.text${step}`)}</p>

        {step === 1 && (
          <Card as="div">
            <MemorizedUnitPicker coverage={coverage} setCoverage={setCoverage} onRangeErrorsChange={setHasRangeErrors} />
          </Card>
        )}
        {step === 2 && <NewPagesStep onboarding={onboarding} />}
        {step === 3 && <PlanStep onboarding={onboarding} goTo={goTo} />}
      </main>

      {/* Always in reach, however long the step is. */}
      <div className="sticky bottom-0 z-10 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {step > 1
            ? <Button variant="ghost" size="lg" className="-ms-3 px-4" onClick={() => goTo(step - hop)}>{t('onboarding.back')}</Button>
            : <p role="status" className="text-sm text-ink-2">{startsFromZero ? '' : t('units.pages', { count: memorizedCount })}</p>}
          {step < STEPS ? (
            <Button size="lg" onClick={() => goTo(step + hop)} disabled={hasRangeErrors}>
              {step === 1 && startsFromZero ? t('onboarding.startFromZero') : t('onboarding.continue')}
            </Button>
          ) : (
            <Button size="lg" onClick={save} loading={isSaving}>{t('onboarding.finish')}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
