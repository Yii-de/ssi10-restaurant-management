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

export type TableStatus = 'Available' | 'Reserved' | 'Occupied' | 'Billing' | 'Inactive';
export type ReservationStatus = 'Pending' | 'Confirmed' | 'CheckedIn' | 'Completed' | 'Cancelled' | 'NoShow';

export interface RestaurantTable {
  id: string;
  diningAreaId: string;
  code: string;
  capacity: number;
  status: TableStatus;
  diningArea?: DiningArea;
}

export interface DiningArea {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  tables?: RestaurantTable[];
}

export interface Reservation {
  id: string;
  code: string;
  restaurantTableId: string;
  customerId: string;
  partySize: number;
  startTime: string;
  endTime: string;
  status: ReservationStatus;
  notes?: string | null;
  restaurantTable?: RestaurantTable;
  customer?: {
    id: string;
    fullName: string;
    phone: string;
    email?: string | null;
  };
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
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

/** One bucket of `peakHours`: `hour` is "HH:00" in UTC (the API groups by UTC hour). */
export interface PeakHourRow {
  hour: string;
  orderCount: number;
  revenue: number;
}

export interface CategoryRevenueRow {
  menuCategoryId: string;
  categoryName: string;
  quantitySold: number;
  grossItemRevenue: number;
}

export interface DishSummaryRow {
  dishId: string;
  dishCode: string;
  dishName: string;
  categoryName: string;
  quantitySold: number;
  grossRevenue: number;
}

/** Response of `GET /api/reports/dashboard`. */
export interface DashboardResponse {
  kpis: DashboardSummary;
  categoryRevenue: CategoryRevenueRow[];
  peakHours: PeakHourRow[];
  dishSummary: DishSummaryRow[];
}

/** One row of `GET /api/reports/drilldown` (one order line of a paid bill). */
export interface ReportLine {
  billCode: string;
  paidAt: string;
  areaCode: string;
  tableCode: string;
  categoryName: string;
  dishCode: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

/** Minimal shape of `GET /api/areas` and `GET /api/menu/categories` used by the report filters. */
export interface FilterOption {
  id: string;
  code: string;
  name: string;
}
