import type { UserRole } from '../types';

export interface RouteAccess {
  path: string;
  roles: UserRole[];
}

/**
 * Single source of truth for which roles may open which screen.
 * Used by the sidebar (Layout) and by RoleRoute (direct URL access).
 * Order matters: the first entry a role may open is that role's default landing page.
 */
export const ROUTE_ACCESS: RouteAccess[] = [
  {
    path: '/tables-reservations',
    roles: ['Administrator', 'RestaurantManager', 'Host', 'Waiter', 'Cashier'],
  },
  {
    path: '/pos-orders',
    roles: ['Administrator', 'RestaurantManager', 'Waiter', 'Cashier'],
  },
  {
    path: '/kitchen-kds',
    roles: ['Administrator', 'RestaurantManager', 'KitchenStaff', 'Waiter'],
  },
  {
    path: '/billing',
    roles: ['Administrator', 'RestaurantManager', 'Cashier', 'Waiter'],
  },
  {
    path: '/menu-xml',
    roles: ['Administrator', 'RestaurantManager', 'KitchenStaff', 'Cashier'],
  },
  {
    path: '/dashboard',
    roles: ['Administrator', 'RestaurantManager', 'Cashier'],
  },
];

export const getAllowedRoles = (path: string): UserRole[] =>
  ROUTE_ACCESS.find((r) => r.path === path)?.roles ?? [];

/** First screen the given role is allowed to open; falls back to /login if none. */
export const getDefaultRoute = (role: UserRole | undefined): string => {
  if (!role) return '/login';
  return ROUTE_ACCESS.find((r) => r.roles.includes(role))?.path ?? '/login';
};
