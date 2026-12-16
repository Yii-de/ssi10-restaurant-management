# SSI-10 System Design Diagrams (Use Case, Architecture & 15-Entity ERD)

Tài liệu tổng hợp 3 sơ đồ kiến trúc và thiết kế theo **bố cục ngang (Landscape)** tối ưu cho khổ giấy A4 trong Báo cáo cuối kỳ (20–30 trang) và Slide thuyết trình (Mục V #9).

- **Bản ảnh PNG độ phân giải cao (`@2x`, khổ ngang):**
  - `docs/diagrams/01_use_case_diagram.png`
  - `docs/diagrams/02_architecture_diagram.png`
  - `docs/diagrams/03_erd_15_entities.png`

---

## 1. Use Case Diagram (6 Vai Trò & Hệ Thống SSI-10)

```mermaid
flowchart TB
  subgraph ACTORS["6 Actors (JWT RBAC Roles)"]
    direction LR
    Host(["Host"])
    Waiter(["Waiter"])
    Kitchen(["KitchenStaff"])
    Cashier(["Cashier"])
    Manager(["RestaurantManager"])
    Admin(["Administrator"])
  end

  subgraph SYS["SSI-10 Restaurant Ordering & Service Management System"]
    direction LR
    subgraph FLOOR["Floor & Reservations"]
      direction TB
      UC3("UC-03: CRUD Areas & Tables")
      UC4("UC-04: Reservations 120m")
      UC5("UC-05: Check-in Reservation")
      UC6("UC-06: Open Walk-in 90m Lock")
    end
    subgraph POSKDS["POS & Kitchen KDS"]
      direction TB
      UC7("UC-07: CRUD Draft OrderLines")
      UC8("UC-08: Send to KitchenTicket")
      UC9("UC-09: Cook Queued -> Ready")
      UC10("UC-10: Serve Ready -> Served")
      UC11("UC-11: Cancel Preparing Ticket")
    end
    subgraph MENU["Menu & Pricing"]
      direction TB
      UC12("UC-12: CRUD Dishes & DishPrices")
      UC13("UC-13: Toggle Sold-Out")
    end
    subgraph BILL["Billing & Reopen"]
      direction TB
      UC14("UC-14: Generate Bill")
      UC15("UC-15: Discount & Pay Bill")
      UC16("UC-16: Authorised Reopen Paid Bill")
    end
    subgraph XMLREP["XML/XSD, Reports & Audit"]
      direction TB
      UC1("UC-01: JWT Login")
      UC2("UC-02: StatusHistory Audit")
      UC17("UC-17: XML/XSD Export & Rollback Import")
      UC18("UC-18: Dashboard KPIs, Drill-down & Export")
    end
  end

  Host --> UC4
  Host --> UC5
  Host --> UC6

  Waiter --> UC5
  Waiter --> UC6
  Waiter --> UC7
  Waiter --> UC8
  Waiter --> UC9
  Waiter --> UC10
  Waiter --> UC14

  Kitchen --> UC9
  Kitchen --> UC10
  Kitchen --> UC13

  Cashier --> UC14
  Cashier --> UC15
  Cashier --> UC17
  Cashier --> UC18

  Manager --> UC3
  Manager --> UC11
  Manager --> UC12
  Manager --> UC16
  Manager -.->|"Full Operational Access"| SYS

  Admin --> UC3
  Admin --> UC16
  Admin -.->|"Full System & RBAC Access"| SYS

  ACTORS --> UC1
  ACTORS --> UC2
```

---

## 2. System Architecture Diagram (3-Tier Cloud & CI/CD)

```mermaid
flowchart LR
  User(["Staff Browser<br/>6 Roles"])

  subgraph FE["Presentation Tier — Vercel Cloud SPA"]
    direction TB
    SPA["React 19 + TS + Vite<br/>Tailwind v4 (Warm Soft UI)"]
    Router["React Router + ROUTE_ACCESS<br/>vercel.json SPA Fallback"]
    Axios["Axios + JWT Interceptor<br/>Recharts + KDS 8s Polling"]
    SPA ~~~ Router ~~~ Axios
  end

  subgraph BE["Integration & API Tier — Render Docker (:8080)"]
    direction TB
    MW["CORS + GlobalExceptionMiddleware<br/>(400/401/403/404/409/500 JSON)"]
    Auth["JWT Bearer + [Authorize(Roles)]<br/>Swagger OpenAPI 3.0.4 (41 Paths)"]
    Ctrl["11 REST Controllers<br/>(Auth, Tables, Reservations, Menu, Orders,<br/>KDS, Bills, Discounts, XML, Reports, Audit)"]
    Svc["Domain Services<br/>BillingCalculator (decimal 18,2)<br/>ReservationRuleValidator (120m / 90m)<br/>XmlExchangeService (XSD + Tx)<br/>DeploymentConfig (TLS URI + JWT Guard)"]
    MW ~~~ Auth ~~~ Ctrl ~~~ Svc
  end

  subgraph DB["Data Tier — Neon PostgreSQL 16"]
    direction TB
    EF["EF Core 10 + Npgsql TLS<br/>MigrateAsync() + DbSeeder"]
    PG[("PostgreSQL 16<br/>15 3NF Tables<br/>Atomic Tx Rollback")]
    EF ~~~ PG
  end

  subgraph CICD["GitHub Actions CI/CD & Governance"]
    direction TB
    CI["CI: 35 xUnit + tsc/vite<br/>+ xmllint XSD + Docker"]
    AI["AI-Usage Guard & Auto-Sync<br/>(Secret Scan + AI-001..025)"]
    CD["CD: Render Deploy Hook<br/>+ /api/health Check"]
    CI ~~~ AI ~~~ CD
  end

  User -->|"HTTPS"| FE
  FE -->|"HTTPS REST JSON / XML<br/>Bearer JWT"| BE
  BE -->|"EF Core + Tx<br/>TLS 5432"| DB
  CICD -->|"CI/CD & Deploy Hook<br/>/api/health Smoke Check"| BE
```

---

## 3. Database Entity-Relationship Diagram (ERD — 15 Bảng)

```mermaid
erDiagram
  direction LR
  Users {
    uuid Id PK
    string Username UK
    string FullName
    string PasswordHash
    string Role
    bool IsActive
  }

  DiningAreas {
    uuid Id PK
    string Code UK
    string Name
    bool IsActive
  }

  RestaurantTables {
    uuid Id PK
    uuid DiningAreaId FK
    string Code UK
    int Capacity
    int Status
  }

  Customers {
    uuid Id PK
    string FullName
    string Phone
    string Email
  }

  Reservations {
    uuid Id PK
    string Code
    uuid RestaurantTableId FK
    uuid CustomerId FK
    int PartySize
    datetime StartTime
    datetime EndTime
    int Status
  }

  MenuCategories {
    uuid Id PK
    string Code UK
    string Name
    int DisplayOrder
    bool IsActive
  }

  Dishes {
    uuid Id PK
    uuid MenuCategoryId FK
    string Code UK
    string Name
    decimal CurrentPrice
    bool IsAvailable
  }

  DishPrices {
    uuid Id PK
    uuid DishId FK
    decimal Price
    datetime EffectiveFrom
    datetime EffectiveTo
  }

  Orders {
    uuid Id PK
    string OrderNumber
    uuid RestaurantTableId FK
    uuid ReservationId FK
    uuid OpenedByUserId FK
    int Status
    datetime OpenedAt
  }

  KitchenTickets {
    uuid Id PK
    string TicketNumber
    uuid OrderId FK
    int Status
    datetime SentAt
    datetime ReadyAt
  }

  OrderLines {
    uuid Id PK
    uuid OrderId FK
    uuid KitchenTicketId FK
    uuid DishId FK
    int Quantity
    decimal UnitPrice
    int Status
  }

  Discounts {
    uuid Id PK
    string Code UK
    string Name
    int Type
    decimal Value
    decimal MinOrderAmount
    decimal MaxDiscountAmount
    bool IsActive
  }

  Bills {
    uuid Id PK
    string BillCode UK
    uuid OrderId FK
    uuid DiscountId FK
    decimal SubTotal
    decimal DiscountAmount
    decimal ServiceCharge
    decimal TaxAmount
    decimal GrandTotal
    int Status
  }

  Payments {
    uuid Id PK
    uuid BillId FK
    decimal Amount
    int Method
    int Status
    uuid ProcessedByUserId FK
    datetime PaidAt
  }

  StatusHistories {
    uuid Id PK
    string EntityType
    uuid EntityId
    string OldStatus
    string NewStatus
    string Reason
    uuid ChangedByUserId FK
  }

  DiningAreas ||--o{ RestaurantTables : "contains"
  RestaurantTables ||--o{ Reservations : "reserved_for"
  Customers ||--o{ Reservations : "books"
  RestaurantTables ||--o{ Orders : "hosts"
  Reservations |o--o{ Orders : "checks_in"
  Users ||--o{ Orders : "opens"
  MenuCategories ||--o{ Dishes : "groups"
  Dishes ||--o{ DishPrices : "price_history"
  Orders ||--o{ KitchenTickets : "dispatches"
  Orders ||--o{ OrderLines : "contains"
  KitchenTickets |o--o{ OrderLines : "batches"
  Dishes ||--o{ OrderLines : "ordered_in"
  Orders ||--o| Bills : "generates"
  Discounts |o--o{ Bills : "applied_to"
  Bills ||--o{ Payments : "settled_by"
  Users ||--o{ Payments : "processes"
  Users |o--o{ StatusHistories : "audits"
```
