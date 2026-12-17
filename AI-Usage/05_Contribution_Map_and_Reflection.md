# Team Contribution Map & AI Reflection

## 1. Role Allocation & Contribution Confirmation (4 Members)

| Role | Full Name | Primary Responsibilities | Contribution | Signature |
| :--- | :--- | :--- | :---: | :---: |
| **BE1** | Tô Tuấn Huy | Backend Architecture, DB Entities/Migrations, Auth/RBAC JWT 6 Roles, Dining Areas/Tables/Reservations API (Time Rule) & Menu CRUD, Docker & Cloud Deployment | 25% | |
| **BE2** | Phạm Quang Trung | Order -> KitchenTicket -> StatusHistory Workflow, Billing/Discount/Payment & Authorised Reopen, XML/XSD Module + 3 XML Samples, Aggregation Reports API & Seed Data | 25% | |
| **FE1** | Đào Hữu Hưng | React/Vite/Tailwind Architecture, Auth Guard & Demo Role Switcher, Screen 1 (Floor Plan & Reservations), Screen 2 (POS Ordering), Screen 3 (Kitchen Display KDS) | 25% | |
| **FE2** | Đỗ Thành Đạt | Screen 4 (Cashier Billing & Manager Reopen Modal), Screen 5 (Menu CRUD & XML Import/Export UI), Screen 6 (Dashboard KPIs, Recharts, Drill-down, CSV Export), AI-Usage Governance & Documentation | 25% | |

## 2. Team Reflection on AI Usage

1. **AI accelerates scaffolding, while humans hold absolute responsibility for domain invariants:**
   AI was highly effective at generating `.NET 10` boilerplate, React/TypeScript UI, DTOs, and CRUD scaffolding, significantly shortening build time. However, for SSI-10's critical boundary rules, initial AI suggestions contained subtle defects that required mathematical verification and manual correction or rejection:
   - **Time boundaries (`ReservationRuleValidator.cs`):** AI used closed inequalities (`<=`, `>=`) and did not filter out `Cancelled`/`NoShow` statuses, causing false conflicts between adjacent slots (`18:00–20:00` and `20:00–22:00`). The team corrected this to half-open intervals `[StartTime, EndTime)` (`<`, `>`) combined with the 90-minute walk-in open-table guard.
   - **Financial calculations (`BillingCalculator.cs`):** AI calculated service charge before discount and tended to use floating-point types (`double`). The team enforced `decimal(18, 2)` with `MidpointRounding.AwayFromZero` on `TaxableBase = SubTotal - DiscountAmount`, verified to match `474,579.00 VND` on `BILL-XML-0001`.
   - **XML Import atomicity (`XmlExchangeService.cs`):** The team rejected calling `SaveChangesAsync()` inside a per-bill loop and replaced it with a two-phase pipeline: validate the entire payload using `XmlSchemaSet` + `BillBatchExchange.xsd` first, then wrap the batch in `BeginTransactionAsync()` / `RollbackAsync()` to guarantee zero partial writes (`0-row rollback`).

2. **Every AI output must pass automated verification and cross-checking:**
   Rather than trusting AI output after a single happy-path run, the team established a two-layer test suite comprising **35 xUnit tests** (time boundaries, billing formula, XML rollback) and **58 Postman/Newman requests** (all 6 RBAC roles, `400`/`401`/`403`/`409` status codes, and end-to-end flows). Testing against the live cloud deployment (Vercel + Render + Neon PostgreSQL) also surfaced CORS, timezone, and XSD parity issues early.

3. **Transparent governance and Zero-Secrets discipline when working with AI:**
   Declaring an `AI-USAGE` block on every Pull Request alongside GitHub Actions auto-sync and secret scanning (`ai-usage-sync.yml`) ensured the AI log accurately reflected development commit-by-commit while preventing passwords, database connection strings, JWT secrets, or API keys from leaking into prompts or source code.

4. **Role-specific takeaways & defense readiness:**
   - **BE1 (Tô Tuấn Huy):** Always inspect generated SQL migrations and `[Authorize(Roles = "...")]` attributes rather than accepting AI defaults; strictly enforce production security settings on Docker/Render/Neon.
   - **BE2 (Phạm Quang Trung):** For financial and XML/XSD workflows, write boundary tests before optimizing code to catch rounding drift and non-atomic transactions immediately.
   - **FE1 (Đào Hữu Hưng):** Cross-check live Swagger JSON contracts and keep `routeAccess.ts` synchronized with backend policies to prevent state mismatches across Tables, POS, and KDS.
   - **FE2 (Đỗ Thành Đạt):** When building aggregate reports and Dashboard charts, verify KPI formulas, date filters, and `Cancelled` line exclusions directly against raw SQL data rather than relying only on UI rendering.
   - **Shared commitment:** Every member can trace a complete request from the React UI through the REST API to PostgreSQL, and independently verify XML/XSD validation and report figures during the defense.
