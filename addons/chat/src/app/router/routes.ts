import { lazy, type ComponentType } from 'react';
import type { Role } from '@/shared/auth';

export interface AppRoute {
  path: string;
  Page: ComponentType;
  /** Text in the top navigation. Leave out for pages reached another way. */
  navLabel?: string;
  /** Who may open it. Leave out for every signed-in user. */
  roles?: readonly Role[];
  /** The page fills the window under the header and does its own scrolling. */
  fullHeight?: boolean;
}

const ChatPage = lazy(() => import('@/pages/ChatPage'));

/**
 * Every page in the app. One entry gives you the route, its nav link and its
 * role check. Pages are lazy, so each ships as its own chunk.
 */
export const ROUTES: AppRoute[] = [
  { path: '/', Page: lazy(() => import('@/pages/HomePage')) },
  { path: '/chat', Page: ChatPage, navLabel: 'Chat', fullHeight: true },
  { path: '/chat/:chatId', Page: ChatPage, fullHeight: true },
  {
    path: '/users',
    Page: lazy(() => import('@/pages/UsersPage')),
    navLabel: 'Users',
    roles: ['admin'],
  },
];
