import type { Role } from '@/shared/auth';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type NewUser = Omit<UserRecord, 'id'>;
