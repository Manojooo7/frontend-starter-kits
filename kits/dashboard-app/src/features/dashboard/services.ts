import { apiClient } from '@/shared/lib/apiClient';
import type { DashboardSummary } from './types';

export const getSummary = (months: number) =>
  apiClient.get<DashboardSummary>('/dashboard/summary', undefined, { params: { months } });
