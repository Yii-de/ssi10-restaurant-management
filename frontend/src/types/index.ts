export type UserRole =
  | 'Administrator'
  | 'RestaurantManager'
  | 'Host'
  | 'Waiter'
  | 'KitchenStaff'
  | 'Cashier';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

export interface RestaurantTable {
  id: string;
  diningAreaId: string;
  code: string;
  capacity: number;
  status: 'Available' | 'Reserved' | 'Occupied' | 'Billing' | 'Inactive';
}

export interface Dish {
  id: string;
  menuCategoryId: string;
  code: string;
  name: string;
  description?: string;
  currentPrice: number;
  isAvailable: boolean;
}

export interface DashboardSummary {
  totalNetRevenue: number;
  activeTables: number;
  totalTables: number;
  paidOrdersCount: number;
  averageBill: number;
  averagePrepTimeMinutes: number;
  totalCancellations: number;
}
