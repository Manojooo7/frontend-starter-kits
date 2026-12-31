import { useEffect, useRef, type FormEvent } from 'react';
import { FormProvider } from 'react-hook-form';
import { Navigate, useLocation } from 'react-router-dom';
import { LeaveDialog } from '@/shared/components/LeaveDialog';
import { Stepper } from '@/shared/components/Stepper';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardFooter } from '@/shared/ui/card';
import { STEPS } from '../steps';
import type { RequestRecord } from '../types';
import { useRequestForm } from '../useRequestForm';
import { LoadedRequest } from './LoadedRequest';

/** Focuses the step's heading after a step change, so screen readers announce the new step. */
function StepHeading({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { state } = useLocation() as { state: { stepChanged?: boolean } | null };
  const stepChanged = state?.stepChanged;

  useEffect(() => {
    if (stepChanged) ref.current?.focus();
  }, [stepChanged, title]);

  return (
    <h2 ref={ref} tabIndex={-1} className="mb-5 text-lg font-medium outline-none">
      {title}
    </h2>
  );
}

function RequestForm({ record }: { record?: RequestRecord }) {
  const wizard = useRequestForm(record);
  const { step, isLast, isSaving } = wizard;
  const nextLabel = isLast ? 'Submit request' : 'Next';

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const go = isLast ? wizard.submit : wizard.next;
    void go();
  };

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">
        {record ? `Request ${record.number}` : 'New request'}
      </h1>
      <Stepper steps={STEPS} current={wizard.stepIndex} />
      <FormProvider {...wizard.form}>
        <form onSubmit={onSubmit} noValidate>
          <Card>
            <CardContent>
              <StepHeading title={step.title} />
              {/* No typing while saving: the saved values replace the ones on screen. */}
              <fieldset disabled={isSaving}>
                <step.Fields />
              </fieldset>
            </CardContent>
            <CardFooter className="flex-wrap gap-3">
              {wizard.stepIndex > 0 && (
                <Button type="button" variant="outline" onClick={wizard.back} disabled={isSaving}>
                  Back
                </Button>
              )}
              {wizard.isDirty && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void wizard.saveOnly()}
                  disabled={isSaving}
                >
                  Save draft
                </Button>
              )}
              <Button type="submit" className="ml-auto" disabled={isSaving}>
                {isSaving ? 'Saving…' : nextLabel}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </FormProvider>
      <LeaveDialog
        blocker={wizard.blocker}
        onSave={async () => (await wizard.save()) !== null}
        isSaving={isSaving}
      />
    </section>
  );
}

export function RequestEditor({ id }: { id?: string }) {
  if (id === undefined) return <RequestForm />;
  return (
    <LoadedRequest id={id}>
      {(record) =>
        record.status === 'draft' ? (
          <RequestForm record={record} />
        ) : (
          <Navigate to={`/requests/${record.id}`} replace />
        )
      }
    </LoadedRequest>
  );
}
