import { chatMocks } from '@/features/chat/mocks';
import { userMocks } from '@/features/users/mocks';
import { isRole } from '@/shared/auth';
import { installMockApi } from '@/shared/mocks/mockApi';
import { createMockAuthClient } from '@/shared/mocks/mockAuthClient';

/** Add each feature's mock routes here. */
export function startMocks() {
  installMockApi([...chatMocks, ...userMocks]);

  const role = import.meta.env.VITE_MOCK_ROLE;
  return createMockAuthClient(isRole(role) ? role : 'admin');
}
