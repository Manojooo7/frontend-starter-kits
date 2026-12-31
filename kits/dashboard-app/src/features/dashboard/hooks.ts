import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getSummary } from './services';

export const useSummary = (months: number) =>
  useQuery({
    queryKey: ['dashboard', 'summary', months],
    queryFn: () => getSummary(months),
    // The numbers depend on other screens, so ask again each time the page opens.
    staleTime: 0,
    // Keep the old numbers on screen while another period loads.
    placeholderData: keepPreviousData,
  });
