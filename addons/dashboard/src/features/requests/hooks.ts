import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteDraft, getRequest, getRequests, saveDraft, submitRequest } from './services';
import type { RequestDraft, RequestRecord } from './types';

const LIST_KEY = ['requests', 'list'];
const requestKey = (id: string | undefined) => ['requests', 'one', id];

export const useRequests = () => useQuery({ queryKey: LIST_KEY, queryFn: getRequests });

export const useRequest = (id: string | undefined) =>
  useQuery({
    queryKey: requestKey(id),
    queryFn: () => getRequest(id!),
    enabled: id !== undefined,
  });

function useStoreRequest() {
  const queryClient = useQueryClient();
  return (record: RequestRecord) => {
    queryClient.setQueryData(requestKey(record.id), record);
    return queryClient.invalidateQueries({ queryKey: LIST_KEY });
  };
}

export function useSaveDraft() {
  const onSuccess = useStoreRequest();
  return useMutation({
    mutationFn: ({ id, draft }: { id: string | undefined; draft: RequestDraft }) =>
      saveDraft(id, draft),
    onSuccess,
  });
}

export function useSubmitRequest() {
  const onSuccess = useStoreRequest();
  return useMutation({ mutationFn: submitRequest, onSuccess });
}

export function useDeleteDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDraft,
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: requestKey(id) });
      return queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}
