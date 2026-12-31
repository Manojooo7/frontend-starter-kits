import { apiClient } from '@/shared/lib/apiClient';
import type { RequestDraft, RequestRecord, RequestRow } from './types';

const url = (id: string) => `/requests/${encodeURIComponent(id)}`;

export const getRequests = () => apiClient.get<RequestRow[]>('/requests');

export const getRequest = (id: string) => apiClient.get<RequestRecord>(url(id));

/** Creates the draft on the first save, and updates it after that. */
export const saveDraft = (id: string | undefined, draft: RequestDraft) =>
  id === undefined
    ? apiClient.post<RequestRecord>('/requests', draft)
    : apiClient.put<RequestRecord>(url(id), draft);

export const submitRequest = (id: string) =>
  apiClient.post<RequestRecord>(`${url(id)}/submit`, undefined, { success: 'Request submitted' });

export const deleteDraft = (id: string) =>
  apiClient.delete<null>(url(id), { success: 'Draft deleted' });
