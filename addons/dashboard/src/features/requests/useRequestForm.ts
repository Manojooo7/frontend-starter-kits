import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Resolver } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLeaveGuard } from '@/shared/hooks/useLeaveGuard';
import { appToast } from '@/shared/lib/toast';
import { EMPTY_DRAFT, toDraft } from './draft';
import { useSaveDraft, useSubmitRequest } from './hooks';
import { firstOpenStep, STEPS } from './steps';
import type { RequestDraft, RequestRecord } from './types';

type StepSchema = Parameters<typeof zodResolver>[0];

/**
 * The multi-step form: one form over all steps, saved as a draft on the server
 * each time the user goes on. The step is in the address, so reload and the
 * back button work, but it can't go past the first step that isn't finished.
 */
export function useRequestForm(record: RequestRecord | undefined) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const saveDraft = useSaveDraft();
  const submitRequest = useSubmitRequest();

  const saved = record ? toDraft(record) : EMPTY_DRAFT;
  const asked = STEPS.findIndex((step) => step.id === searchParams.get('step'));
  const furthest = firstOpenStep(saved);
  const stepIndex = asked === -1 ? furthest : Math.min(asked, furthest);
  const step = STEPS[stepIndex]!;

  const form = useForm<RequestDraft>({
    defaultValues: saved,
    // Checks the step on screen only.
    resolver: zodResolver(step.schema as StepSchema) as unknown as Resolver<RequestDraft>,
  });
  const { isDirty } = form.formState;
  const { blocker, allowNextNavigation } = useLeaveGuard(isDirty);

  const goTo = (index: number, id = record?.id) => {
    const to = STEPS.at(index)!.id;
    allowNextNavigation();
    void navigate(id ? `/requests/${id}/edit?step=${to}` : `/requests/new?step=${to}`, {
      state: { stepChanged: true },
      // Swap /requests/new for the draft's own address, so Back doesn't start another one.
      replace: !record && !!id,
    });
  };

  /** Saves everything typed so far, finished or not. Null when it failed; the user saw a toast. */
  const save = async () => {
    try {
      const result = await saveDraft.mutateAsync({ id: record?.id, draft: form.getValues() });
      form.reset(toDraft(result));
      return result;
    } catch {
      return null;
    }
  };

  const next = async () => {
    if (!(await form.trigger(undefined, { shouldFocus: true }))) return;
    const result = await save();
    if (result) goTo(stepIndex + 1, result.id);
  };

  const saveOnly = async () => {
    const result = await save();
    if (!result) return;
    appToast.success('Draft saved');
    if (!record) goTo(stepIndex, result.id);
  };

  const submit = async () => {
    // Something can have become invalid since, such as a date that has passed.
    const open = firstOpenStep(form.getValues());
    if (open < stepIndex) {
      goTo(open);
      return;
    }
    const result = isDirty || !record ? await save() : record;
    if (!result) return;
    try {
      await submitRequest.mutateAsync(result.id);
    } catch {
      return;
    }
    allowNextNavigation();
    void navigate(`/requests/${result.id}`, { replace: true });
  };

  return {
    form,
    step,
    stepIndex,
    isLast: stepIndex === STEPS.length - 1,
    isDirty,
    isSaving: saveDraft.isPending || submitRequest.isPending,
    blocker,
    next,
    back: () => goTo(stepIndex - 1),
    save,
    saveOnly,
    submit,
  };
}
