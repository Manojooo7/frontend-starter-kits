import { dashboardMocks } from '@/features/dashboard/mocks';
import { mockRequests, requestMocks } from '@/features/requests/mocks';
import { userMocks } from '@/features/users/mocks';
import { isRole } from '@/shared/auth';
import { installMockApi } from '@/shared/mocks/mockApi';
import { createMockAuthClient } from '@/shared/mocks/mockAuthClient';

/** Add each feature's mock routes here. */
export function startMocks() {
  installMockApi([...dashboardMocks(mockRequests), ...requestMocks, ...userMocks]);

  const role = import.meta.env.VITE_MOCK_ROLE;
  return createMockAuthClient(isRole(role) ? role : 'admin');
}
