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

export type KdsTicketStatus = 'Queued' | 'Preparing' | 'Ready' | 'Served' | 'Cancelled';

export interface KdsTicketLine {
  id: string;
  quantity: number;
  note?: string | null;
  status: 'Draft' | 'SentToKitchen' | 'Served' | 'Cancelled';
  dish?: { id: string; code: string; name: string };
}

/** One ticket of `GET /api/kitchen-tickets` as the kitchen display needs it. */
export interface KdsTicket {
  id: string;
  ticketNumber: string;
  orderId: string;
  status: KdsTicketStatus;
  sentAt: string;
  preparingAt?: string | null;
  readyAt?: string | null;
  servedAt?: string | null;
  notes?: string | null;
  order?: { id: string; orderNumber: string; restaurantTable?: { id: string; code: string } };
  lines: KdsTicketLine[];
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
