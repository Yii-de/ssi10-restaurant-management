export type UserRole =
  | 'Administrator'
  | 'RestaurantManager'
  | 'Host'
  | 'Waiter'
  | 'KitchenStaff'
  | 'Cashier';

export type BillStatus = 'Draft' | 'Paid' | 'Reopened' | 'Voided';
export type PaymentMethod = 'Cash' | 'Card' | 'Transfer';
export type PaymentStatus = 'Completed' | 'Voided';

/** One row of `GET /api/bills`. */
export interface BillSummary {
  id: string;
  billCode: string;
  orderId: string;
  orderNumber: string;
  tableId: string;
  tableCode: string;
  status: BillStatus;
  subTotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  grandTotal: number;
  createdAt: string;
  paidAt?: string | null;
}

export interface BillListResponse {
  items: BillSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface BillLine {
  id: string;
  dishId: string;
  dishCode: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  note?: string | null;
  status: 'Draft' | 'SentToKitchen' | 'Served' | 'Cancelled';
}

export interface BillPayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  referenceCode?: string | null;
  paidAt: string;
}

/** `GET /api/bills/{id}`: the stored totals (computed by the server) with the order lines and payments. */
export interface BillDetail {
  id: string;
  billCode: string;
  status: BillStatus;
  subTotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  grandTotal: number;
  createdAt: string;
  paidAt?: string | null;
  order: {
    id: string;
    orderNumber: string;
    tableId: string;
    tableCode: string;
    status: 'Open' | 'Billing' | 'Closed' | 'Cancelled';
    openedAt: string;
    closedAt?: string | null;
    lines: BillLine[];
  };
  discount?: { id: string; code: string; name: string } | null;
  payments: BillPayment[];
}

/** `GET /api/discounts`. */
export interface DiscountInfo {
  id: string;
  code: string;
  name: string;
  type: 'Percentage' | 'FixedAmount';
  value: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  isActive: boolean;
  validFrom: string;
  validTo: string;
}

/** An order from `GET /api/orders` as the billing screen needs it (to list tables still without a bill). */
export interface BillingOrder {
  id: string;
  orderNumber: string;
  status: 'Open' | 'Billing' | 'Closed' | 'Cancelled';
  openedAt: string;
  restaurantTable?: { id: string; code: string; diningArea?: { name: string } };
  lines: { id: string; quantity: number; unitPrice: number; status: 'Draft' | 'SentToKitchen' | 'Served' | 'Cancelled' }[];
  bill?: { id: string } | null;
}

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
