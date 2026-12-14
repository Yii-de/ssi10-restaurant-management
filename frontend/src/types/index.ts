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

export interface MenuCategory {
  id: string;
  code: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
}

/** One page of `GET /api/menu/dishes`. */
export interface DishPage {
  items: Dish[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type OrderStatus = 'Open' | 'Billing' | 'Closed' | 'Cancelled';
export type OrderLineStatus = 'Draft' | 'SentToKitchen' | 'Served' | 'Cancelled';
export type KitchenTicketStatus = 'Queued' | 'Preparing' | 'Ready' | 'Served' | 'Cancelled';

export interface OrderLine {
  id: string;
  orderId: string;
  kitchenTicketId?: string | null;
  dishId: string;
  quantity: number;
  /** Price snapshot taken when the line was added. */
  unitPrice: number;
  note?: string | null;
  status: OrderLineStatus;
  dish?: Dish;
}

export interface KitchenTicket {
  id: string;
  ticketNumber: string;
  orderId: string;
  status: KitchenTicketStatus;
  sentAt: string;
  preparingAt?: string | null;
  readyAt?: string | null;
  servedAt?: string | null;
  notes?: string | null;
}

/** Table info embedded in an order (`GET /api/orders`). */
export interface OrderTableInfo {
  id: string;
  code: string;
  capacity: number;
  diningArea?: { id: string; code: string; name: string };
}

export interface Order {
  id: string;
  orderNumber: string;
  restaurantTableId: string;
  reservationId?: string | null;
  status: OrderStatus;
  openedAt: string;
  closedAt?: string | null;
  restaurantTable?: OrderTableInfo;
  reservation?: { id: string; code: string; customer?: { fullName: string } } | null;
  lines: OrderLine[];
  kitchenTickets: KitchenTicket[];
  bill?: { id: string; billCode: string; status: string; grandTotal: number } | null;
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
