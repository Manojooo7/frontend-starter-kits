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

const RequestFormPage = lazy(() => import('@/pages/RequestFormPage'));

/**
 * Every page in the app. One entry gives you the route, its nav link and its
 * role check. Pages are lazy, so each ships as its own chunk.
 */
export const ROUTES: AppRoute[] = [
  { path: '/', Page: lazy(() => import('@/pages/HomePage')), navLabel: 'Dashboard' },
  { path: '/requests', Page: lazy(() => import('@/pages/RequestsPage')), navLabel: 'Requests' },
  { path: '/requests/new', Page: RequestFormPage },
  { path: '/requests/:requestId', Page: lazy(() => import('@/pages/RequestPage')) },
  { path: '/requests/:requestId/edit', Page: RequestFormPage },
  {
    path: '/users',
    Page: lazy(() => import('@/pages/UsersPage')),
    navLabel: 'Users',
    roles: ['admin'],
  },
];
