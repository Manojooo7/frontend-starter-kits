import { apiClient } from '@/shared/lib/apiClient';
import type { NewUser, UserRecord } from './types';

// Services only make the call. No React, no caching, no UI.

export const getUsers = () => apiClient.get<UserRecord[]>('/users');

export const createUser = (user: NewUser) =>
  apiClient.post<UserRecord>('/users', user, { success: `${user.name} was added` });
