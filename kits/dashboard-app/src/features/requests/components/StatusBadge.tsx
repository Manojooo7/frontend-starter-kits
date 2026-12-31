import { Badge } from '@/shared/ui/badge';
import { STATUS_LABELS } from '../status';
import type { RequestStatus } from '../types';

const VARIANTS = {
  draft: 'outline',
  submitted: 'secondary',
  approved: 'default',
  rejected: 'destructive',
} as const satisfies Record<RequestStatus, string>;

export function StatusBadge({ status }: { status: RequestStatus }) {
  return <Badge variant={VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>;
}
