import { MockError, type MockRoute } from '@/shared/mocks/mockApi';
import type { NewUser, UserRecord } from './types';

const PEOPLE = [
  'Amara Okafor',
  'Ben Carter',
  'Chen Wei',
  'Diana Lopez',
  'Elif Kaya',
  'Farid Rahimi',
  'Grace Kim',
  'Hugo Martin',
  'Isla Brown',
  'Jonas Berg',
  'Kavya Nair',
  'Liam Walsh',
];

const users: UserRecord[] = PEOPLE.map((name, index) => ({
  id: `user-${index + 1}`,
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
  role: index % 4 === 0 ? 'admin' : 'member',
}));

export const userMocks: MockRoute[] = [
  { method: 'get', path: '/users', handle: () => users },
  {
    method: 'post',
    path: '/users',
    handle: ({ body }) => {
      const input = body as NewUser;
      if (users.some((user) => user.email === input.email)) {
        throw new MockError(409, { message: 'Someone with this email already exists.' });
      }
      const user = { ...input, id: crypto.randomUUID() };
      users.push(user);
      return user;
    },
  },
];
