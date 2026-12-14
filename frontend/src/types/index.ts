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

/** One row of `GET /api/menu/dishes/{id}/prices` (the open row has no `effectiveTo`). */
export interface DishPriceRecord {
  id: string;
  dishId: string;
  price: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

/** One validation problem from `POST /api/xml/bills/import` (line and column are 0 for business-rule errors). */
export interface XmlImportError {
  lineNumber: number;
  linePosition: number;
  severity: string;
  message: string;
}

export interface XmlImportResult {
  isValid: boolean;
  importedBillsCount: number;
  errors: XmlImportError[];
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
