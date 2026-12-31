import { useFormContext } from 'react-hook-form';
import type { RequestDraft } from '../types';
import { RequestSummary } from './RequestSummary';

export function ReviewStep() {
  const { getValues } = useFormContext<RequestDraft>();
  return <RequestSummary request={getValues()} />;
}
