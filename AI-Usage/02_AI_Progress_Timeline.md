# AI Progress Timeline (Section VIII Template)

## Entry AI-001 — Requirements Disambiguation & Architecture Setup (2026-12-07)
- **Initial state:** The SSI-10 topic in the requirements document was only 10 lines long, leaving table hold windows, multi-round kitchen order splitting, post-discount tax/charge formulas, and XSD-validated XML Bill/Menu integration unspecified.
- **AI action:** Antigravity (`PROMPT-001`).
- **AI output:** Requirements gap analysis, 15-table ERD diagram, 6 Roles x 6 Screens RBAC matrix, and `.NET 10` + `React TypeScript` project scaffolding.
- **Human evaluation:** The team reviewed practical workload for 4 members (2 BE + 2 FE) within a 7-day timeline and resolved `Microsoft.OpenApi` NuGet conflicts between the default template and `Swashbuckle`.
- **Decision:** **Modified** — Finalized a single internal Web App with JWT Role-based access (plus 6 Demo Login buttons), dropped complex table merge/split, and removed the redundant `Microsoft.AspNetCore.OpenApi` package.
- **Implementation:** `backend/`, `frontend/`, `Schemas/BillBatchExchange.xsd`, `docs/` scaffolding.
- **Verification:** Ran `dotnet build` (`0 Warning, 0 Error`) and `npm run build` (`0 Error`).
- **Reflection:** Locking JSON contracts, math formulas, and XSD on Day 1 enabled the 2 BE and 2 FE members to work in parallel without blocking each other.

---

## Entry AI-002 — Reservation Overlap & Walk-in Lookahead Rule (2026-12-07)
- **Initial state:** Needed to implement *"Prevent reservation conflicts"* both strictly and in a mathematically provable way for the defense.
- **AI action:** Antigravity (`PROMPT-002`).
- **AI output:** Overlap check function between two reservation time windows and walk-in table-opening check.
- **Human evaluation:** Identified a boundary risk where using `<=` / `>=` would block a 20:00 reservation when the previous slot is 18:00–20:00, and noted `Cancelled` / `NoShow` reservations must be excluded.
- **Decision:** **Modified** — Used strict inequalities `newStart < existing.EndTime && newEnd > existing.StartTime` over active statuses (`Pending`, `Confirmed`, `CheckedIn`).
- **Implementation:** `backend/src/RestaurantService.Api/Services/ReservationRuleValidator.cs`.
- **Verification:** Verified a 5-case boundary truth table (see details in `04_Modified_or_Rejected_Cases.md`).
- **Reflection:** All time rules must explicitly define half-open intervals `[Start, End)` to avoid off-by-one conflicts.

---

## Entry AI-004 — feat(frontend): role route guard, 401 interceptor & shared UI components (#24) (2026-12-10)
- **Initial state:** Implement role route guard, Axios 401 interceptor, API error helper, and shared UI components for issue #24. (PR #34 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-004`).
- **AI output:** Code for routeAccess, RoleRoute, ForbiddenPage, 401 interceptor, getApiErrorMessage, Toast, ConfirmModal, LoadingSpinner, formatVnd; a reviewer subagent inspected the diff and gave 4 minor suggestions.
- **Human evaluation:** Cross-checked new role matrix against old Layout matrix; tested in browser (403, standard 401, login 401, error message extraction). Reviewer flagged missing modal focus, redundant aria-live in Toast, duplicate key string in AuthContext, and LoginPage not using error helper; fixed all 4. Also caught that login 401 must not trigger redirect.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/App.tsx`, `frontend/src/api/client.ts`, `frontend/src/components/ConfirmModal.tsx`, `frontend/src/components/Layout.tsx`, `frontend/src/components/LoadingSpinner.tsx`, `frontend/src/components/Toast.tsx`, `frontend/src/config/routeAccess.ts`, `frontend/src/context/AuthContext.tsx` (+3 files) (PR #34, commit `2233150`).
- **Verification:** Both npx tsc --noEmit and npm run build passed with 0 errors; manually tested on Vite dev server with mock session and mock axios adapter. Not yet run against real backend.
- **Reflection:** Login endpoint 401s must be separated from expired-session 401s, and the permission matrix should live in a single source of truth to prevent sidebar and route guard drift.

---

## Entry AI-005 — feat(db): EF Core InitialCreate migration & switch to MigrateAsync (#14) (2026-12-10)
- **Initial state:** Create EF Core InitialCreate migration and switch Program.cs from EnsureCreatedAsync to MigrateAsync for issue #14. (PR #35 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-005`).
- **AI output:** dotnet ef command generating migration and snapshot, one-line change in Program.cs, guidance notes in README and CONTRIBUTING, and PostgreSQL schema verification queries.
- **Human evaluation:** Verified 15 tables, 14 foreign keys, and indexes against model; ran on empty DB and re-ran second time; checked has-pending-model-changes. Reproduced 42P07 error on legacy DB created with EnsureCreated and documented it. One initial legacy-DB simulation failed due to overlapping DB cleanup commands, caught via logs and re-run cleanly.
- **Decision:** **Accepted**
- **Implementation:** `CONTRIBUTING.md`, `README.md`, `backend/src/RestaurantService.Api/Migrations/20261210152351_InitialCreate.Designer.cs`, `backend/src/RestaurantService.Api/Migrations/20261210152351_InitialCreate.cs`, `backend/src/RestaurantService.Api/Migrations/AppDbContextModelSnapshot.cs`, `backend/src/RestaurantService.Api/Program.cs` (PR #35, commit `32b96f5`).
- **Verification:** dotnet build (Debug and Release) 0 errors; ran API with AUTO_MIGRATE=true on empty PostgreSQL 16; queried information_schema and pg_indexes; second startup created no tables; has-pending-model-changes returned no changes.
- **Reflection:** Must simulate legacy DBs created with EnsureCreated because that is a common failure point for the team when switching to migrations.

---

## Entry AI-006 — chore(ci,agents): harden ai-usage-sync workflow & add SSI-10 PR review skill (2026-12-10)
- **Initial state:** Fix duplicate AI-00X ID / skip-ci stall in ai-usage-sync workflow and add SSI-10 PR review Workspace Skill plus AGENTS.md. (PR #38 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-006`).
- **AI output:** Updated ai-usage-sync.yml with concurrency and cumulative docs/ai-usage-sync branch, normalized MERGE_DATE in ai-usage-sync.mjs, plus .agents/skills/ssi10-pr-review/SKILL.md and AGENTS.md.
- **Human evaluation:** Cross-checked directly against Protect main (SSI-10) Ruleset, re-verified VAT formula on (TaxableBase + ServiceCharge) in BillingCalculator.cs and half-open intervals in ReservationRuleValidator.cs, and added git rebase --abort to prevent stuck rebase state on fallback.
- **Decision:** **Modified**
- **Implementation:** `.agents/skills/ssi10-pr-review/SKILL.md`, `.github/scripts/ai-usage-sync.mjs`, `.github/workflows/ai-usage-sync.yml`, `AGENTS.md` (PR #38, commit `9d81646`).
- **Verification:** Checked ai-usage-sync.mjs syntax via node --check, validated AI-USAGE block via ai-usage-check.mjs, and monitored all 6 GitHub Actions CI checks on PR.
- **Reflection:** Automated workflows opening PRs against Ruleset-protected branches must avoid putting [skip ci] on PR branches and should accumulate onto a single branch with a concurrency group to prevent sequential ID collisions.

---

## Entry AI-007 — chore(agents): add Claude Code support (CLAUDE.md + PR review skill wrapper) (2026-12-10)
- **Initial state:** Add Claude Code support for AGENTS.md rules and SSI-10 PR review skill. (PR #41 by @Yii-de).
- **AI action:** Antigravity (Claude Opus 5.5) (`PROMPT-007`).
- **AI output:** CLAUDE.md importing AGENTS.md, wrapper .claude/skills/ssi10-pr-review/SKILL.md pointing to canonical skill, and notes in AGENTS.md.
- **Human evaluation:** Chose import and wrapper approach instead of duplicating content so the two rule sets never drift over time.
- **Decision:** **Accepted**
- **Implementation:** `.claude/skills/ssi10-pr-review/SKILL.md`, `AGENTS.md`, `CLAUDE.md` (PR #41, commit `b599eb3`).
- **Verification:** Validated AI-USAGE block with ai-usage-check.mjs and monitored all CI checks on PR.
- **Reflection:** When using multiple AI tools in one team, maintain a single canonical source of rules and use thin pointer files per tool.

---

## Entry AI-008 — feat(seed): rich historical seed data for dashboard (#16) (2026-12-11)
- **Initial state:** Write historical seed data for dashboard (orders, bills, kitchen tickets, payments, reservations) in DbSeeder for issue #16. (PR #46 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-008`).
- **AI output:** SeedHistoricalDataAsync method with helpers in DbSeeder.cs, plus SQL queries checking timestamps, billing formula, code uniqueness, and KPI reconciliation.
- **Human evaluation:** Cross-checked API against SQL for dashboard and drilldown, manually calculated 3 bills, independently verified via SQL across 40 bills for timestamps, code uniqueness, reservation overlaps, and idempotency on second run. One initial item drilldown check failed due to PowerShell quoting leaving dishId empty and was discarded and re-run cleanly. Documented findings on timezone, 30-day window, and discount validity.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Data/DbSeeder.cs` (PR #46, commit `8467d90`).
- **Verification:** dotnet build Release 0 errors; ran API with AUTO_MIGRATE on temporary PostgreSQL 16; ran SQL queries; called dashboard and drilldown endpoints; re-ran to verify idempotency; git diff touched only DbSeeder.cs.
- **Reflection:** Timestamps must be anchored backward from payment time to preserve chronological order, and results must be checked with independent queries rather than assuming calling BillingCalculator is sufficient.

---

## Entry AI-009 — chore(agents): upgrade Claude Code PR review skill adapter and Bash runbook (2026-12-11)
- **Initial state:** Finalize ssi10-pr-review skill with parallel compatibility for Claude Code (Git Bash, allowed-tools frontmatter, argument routing) and Antigravity (PowerShell) using Single-Source architecture. (PR #43 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-009`).
- **AI output:** Upgraded adapter .claude/skills/ssi10-pr-review/SKILL.md (allowed-tools word-boundary, argument-hint, $ARGUMENTS, Bash heredoc rules) and added parallel Bash commands to .agents/skills/ssi10-pr-review/SKILL.md.
- **Human evaluation:** Verified actual Git Bash execution on Windows for Claude Code's Bash tool to avoid PowerShell here-string syntax errors, and restricted allowed-tools to read-only commands before approve or merge.
- **Decision:** **Accepted**
- **Implementation:** `.agents/skills/ssi10-pr-review/SKILL.md`, `.claude/skills/ssi10-pr-review/SKILL.md`, `AGENTS.md` (PR #43, commit `ec3396a`).
- **Verification:** Ran node .github/scripts/ai-usage-check.mjs confirming all 9 AI-USAGE fields valid and monitored 5 CI checks on GitHub Actions.
- **Reflection:** When sharing a canonical skill across multiple AI coding agents on Windows, separate shared domain rules from shell-specific syntax (PowerShell vs Git Bash) at the adapter layer.

---

## Entry AI-010 — feat(api): add GlobalExceptionMiddleware and Swagger Bearer auth (#15) (2026-12-11)
- **Initial state:** Build GlobalExceptionMiddleware standardizing HTTP JSON errors (400/401/403/404/409/500) and configure Swagger Bearer SecurityRequirement on .NET 10 / Swashbuckle 11. (PR #44 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-010`).
- **AI output:** GlobalExceptionMiddleware.cs handling exceptions + empty status codes (401/403/404), InvalidModelStateResponseFactory config, and OpenApiSecuritySchemeReference in Program.cs.
- **Human evaluation:** During live Production-mode testing without DB running, found initial draft mapped InvalidOperationException to 409, causing EF Core/Npgsql connection failures to return 409 instead of 500; updated to map only DbUpdateConcurrencyException and PostgresException class 23xxx to 409, while connection/system errors return 500 with detail=null.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Middleware/GlobalExceptionMiddleware.cs`, `backend/src/RestaurantService.Api/Program.cs` (PR #44, commit `6703f37`).
- **Verification:** Ran dotnet build -c Release (0 warnings, 0 errors), verified /swagger/v1/swagger.json includes global Bearer security, and sent HTTP requests verifying 400, 401, 403 (Cashier), 404, and 500 (Production detail=null).
- **Reflection:** Always test the API in Production mode against real DB failure scenarios to see how EF Core wraps exceptions before finalizing HTTP status mappings.

---

## Entry AI-011 — feat(tables,reservations): complete areas/tables CRUD and reservation lifecycle (#17) (2026-12-11)
- **Initial state:** Complete DiningAreas/RestaurantTables CRUD API and Reservations lifecycle (filter, pagination, update, check-in to open Order, cancel, no-show, StatusHistory) for Issue #17. (PR #45 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-011`).
- **AI output:** New DTO records in ApiDtos.cs (PagedResultDto, SaveDiningAreaRequest, SaveRestaurantTableRequest, UpdateTableStatusRequest, UpdateReservationRequest, ReservationActionRequest) and all endpoints in TablesController.cs and ReservationsController.cs.
- **Human evaluation:** Review caught 2 latent bugs before commit: (1) querying dates and Unspecified StartTime against Npgsql 10 timestamp with time zone throws ArgumentException, so added NormalizeUtc; (2) manually calling table.Reservations.Add after db.Reservations.Add on List<Reservation> duplicates items via EF Core relationship fixup, so removed duplicate add and used ChangeTracker.DetectChanges().
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/ReservationsController.cs`, `backend/src/RestaurantService.Api/Controllers/TablesController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #45, commit `a113e24`).
- **Verification:** Ran dotnet build -c Release with 0 warnings/0 errors, started API to verify OpenAPI schema for all new routes, and ran HTTP tests confirming RBAC 403 (Host/Cashier) and 400 validation (Capacity, DurationMinutes).
- **Reflection:** With Npgsql 10 and EF Core List<T> navigations, always normalize DateTime to UTC at the API boundary and let ChangeTracker manage one-to-many fixup to avoid duplicate entries in returned JSON.

---

## Entry AI-012 — Feat/i18 menu i18 hoan thien api menu crud sort fi (2026-12-11)
- **Initial state:** Complete Menu CRUD, sort/filter/pagination, and dish price history for Issue #18 (PR #47 by @Syo2511).
- **AI action:** GitHub Copilot (`PROMPT-012`).
- **AI output:** Added role-restricted CRUD and availability endpoints; added pagination, sorting, and price history; fixed Swagger Bearer security and price persistence on dish update.
- **Human evaluation:** Reviewed changes, built Release, and checked Swagger. Local testing confirmed old prices are closed out and new prices are persisted and reflected in CurrentPrice. Verified role-based APIs via Swagger per user confirmation.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/MenuController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #47, commit `1bab286`).
- **Verification:** dotnet build backend/RestaurantService.sln -c Release — succeeded, 0 errors, 2 NU1903 warnings. dotnet test backend/RestaurantService.sln -c Release — exit code 0; repository did not yet have a test project. Manual local API and Swagger testing.
- **Reflection:** Explicitly tracking new price entities in DbContext helps EF Core distinguish INSERT from UPDATE for price history.

---

## Entry AI-013 — feat(reports): filter by area and export report formats (#21) (2026-12-11)
- **Initial state:** Fix report filters and add CSV/JSON/XML export for Issue #21 (PR #49 by @Syo2511).
- **AI action:** GitHub Copilot (`PROMPT-013`).
- **AI output:** Added filtered paid order lines query and CSV, JSON, XML report export endpoint.
- **Human evaluation:** Reviewed diff, built Release, and called local API to check status, content type, content disposition, and JSON/XML format. Local DB had no paid bills in the tested date range, so line-level data was not yet reconciled.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/ReportsController.cs` (PR #49, commit `26a463b`).
- **Verification:** dotnet build backend/RestaurantService.sln -c Release — succeeded, 0 errors, 2 NU1903 warnings. Local API smoke test: dashboard/drilldown and 3 export formats; unsupported format returns 400.
- **Reflection:** Sharing a common query keeps date, area, and category filters consistent between drilldown and export.

---

## Entry AI-014 — Feat/i20 hoan thien api bills get list de (2026-12-11)
- **Initial state:** Used ChatGPT to draft and refine prompts. Used Codex to implement Issue #20, create isolated test data, inspect diff, and update PR draft. (PR #50 by @huuhung05).
- **AI action:** ChatGPT / Codex (`PROMPT-014`).
- **AI output:** Codex created endpoints and DTOs, added discount eligibility checks, fixed refresh to remove ineligible discounts and recalculate totals, preserved date boundaries in PostgreSQL queries, ran tests, and updated PR draft.
- **Human evaluation:** Branch owner confirmed claiming Issue #20 and defined scope. Build, HTTP, SQL, and diff checks in the draft were executed by the agent. Manual testing or independent human technical approval was not yet recorded.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/BillsController.cs`, `backend/src/RestaurantService.Api/Controllers/DiscountsController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #50, commit `c5feb32`).
- **Verification:** Agent built Release with SDK 10.0.405 at a122927 with 0 errors and 1 NU1903 warning. P1 passed 9/9, P2 passed 24/24 including OpenAPI, payment, and reopen flows passing 20/20. SQL confirmed three StatusHistory milestones, Voided revenue, and Completed revenue matching standard totals. Reused frontend, XML/XSD, and endpoint regression evidence from prior review. GitHub CI and Docker image build pending.
- **Reflection:** Discount eligibility must be validated on both apply and refresh paths, and API timestamp precision must align with PostgreSQL storage precision.

---

## Entry AI-015 — feat(orders,audit): complete POS order workflow and status history API (#19) (2026-12-11)
- **Initial state:** Complete Orders POS workflow API (GET list, update/delete Draft lines, patch OpenTable Reservation check-in and SendToKitchen) plus StatusHistory query API for Issue #19. (PR #48 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-015`).
- **AI output:** UpdateOrderLineRequest and StatusHistoryDto records in ApiDtos.cs, full upgrade of OrdersController.cs, and new StatusHistoryController.cs with LEFT JOIN Users and includeRelated option for Order.
- **Human evaluation:** Carefully aligned with BillsController.cs (Issue #20 in parallel) to keep edits strictly within 3 files without branch conflicts; added business edge checks on OpenTable (400 if Reservation belongs to another table, 409 if cancelled or linked to another Order, 409 if table Inactive) and populated missing ChangedByUserId in SendToKitchen.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/OrdersController.cs`, `backend/src/RestaurantService.Api/Controllers/StatusHistoryController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #48, commit `5495e31`).
- **Verification:** Ran dotnet build -c Release with 0 warnings/0 errors, started API to verify OpenAPI schema for 7 Orders and StatusHistory routes, and ran HTTP tests confirming 401, 403 (Cashier/KitchenStaff), and 400 (Quantity <= 0, empty payload).
- **Reflection:** When querying an audit log like StatusHistory without a navigation foreign key to Users, LEFT JOINing actor names and roles directly in the DTO lets the Frontend render clear audit logs without extra API calls.

---

## Entry AI-016 — feat(tables): add floor plan and reservations UI (#25) (2026-12-14)
- **Initial state:** Complete and verify floor plan and reservations UI for Issue #25. (PR #51 by @Syo2511).
- **AI action:** GitHub Copilot (`PROMPT-016`).
- **AI output:** Assisted with implementing TablesReservationsPage, related TypeScript types, and verifying reservation, conflict, and walk-in flows.
- **Human evaluation:** Verified API contracts and roles, ran build, tested against live API, and completed browser UI verification.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/TablesReservationsPage.tsx`, `frontend/src/types/index.ts` (PR #51, commit `9fccd0c`).
- **Verification:** "npm run build — succeeded; API health — Healthy; create reservation — HTTP 201; overlapping reservation — HTTP 409; adjacent slot — HTTP 201; walk-in within 90 minutes — HTTP 409; test reservations cancelled; UI verified in browser."
- **Reflection:** Testing both API and UI confirms the reservation flow works end-to-end with backend rules.

---

## Entry AI-017 — feat(dashboard): build Dashboard & Reports page (#30) (2026-12-14)
- **Initial state:** Build Screen 6 Dashboard & Reports (KPIs, Recharts charts, summary tables, drill-down, report export) for issue #30. (PR #52 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-017`).
- **AI output:** DashboardReportsPage.tsx (filters, KPIs, BarChart, PieChart, dish table, DrilldownModal, 3 export formats) and new types in types/index.ts.
- **Human evaluation:** Cross-checked every displayed metric against SQL and API (KPIs, category and dish totals, drilldown across all 8 dishes, area and category filters, invalid and empty date ranges, 3 export formats). Found backend aggregates peak hours in UTC so compensated on frontend, and noted on UI that category filter does not apply to KPIs. Initial test run failed because my test script returned DOM elements; fixed and re-ran. Screenshot during chart animation was mistaken for rendering bug; re-measured after animation completed.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/DashboardReportsPage.tsx`, `frontend/src/types/index.ts` (PR #52, commit `433d9c9`).
- **Verification:** npx tsc --noEmit and npm run build succeeded; ran API and Vite with local PostgreSQL 16; 32/32 automated checks passed on headless Edge and Brave; reconciled SQL and API for KPIs, category/dish totals, per-dish drilldown, area/category filters, and 3 export formats.
- **Reflection:** Dashboard figures are only trustworthy when independently reconciled against SQL and visually verified after chart animations settle.

---

## Entry AI-018 — feat(pos): build Table Ordering (POS) screen (#26) (2026-12-14)
- **Initial state:** Build Screen 2 Table Ordering (OrderPosPage) for issue #26. (PR #53 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-018`).
- **AI output:** OrderPosPage.tsx (table selector, searchable/filterable menu, Draft cart with quantity and notes, sent-to-kitchen groups, Send to Kitchen, Request Bill with confirmation) and new types in types/index.ts.
- **Human evaluation:** Read backend logic and found billing includes Draft lines, so blocked Request Bill while Draft lines remain; found Cashier can open screen but API blocks line edits, so added read-only mode. Tested 36 browser scenarios, verifying actual state via API after each action. First run had 8 failures due to my script (headless page lacked focus so blur did not fire onBlur, and innerText was uppercased by CSS); diagnosed with an isolated test, fixed script, and re-ran all checks on a fresh temporary DB instead of modifying the page.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/OrderPosPage.tsx`, `frontend/src/types/index.ts` (PR #53, commit `8a4a6dd`).
- **Verification:** npx tsc --noEmit and npm run build succeeded; ran API and Vite with temporary PostgreSQL 16; 36/36 automated checks passed on headless Brave for Waiter and Cashier roles, verified via GET /api/orders/{id}; temporary DB deleted, dev DB untouched.
- **Reflection:** In automated UI testing, isolate whether failures stem from the test script or the page before changing application code.

---

## Entry AI-019 — feat(kds): build Kitchen Display screen (#27) (2026-12-14)
- **Initial state:** Build Screen 3 Kitchen KDS (3-column Kanban, 8-second auto-refresh, role-based buttons, ticket cancellation with reason) for issue #27. (PR #54 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-019`).
- **AI output:** KitchenKdsPage.tsx (8-second polling, 3-column board, history tab, minute timer, role-based buttons, cancellation dialog requiring reason) and new KDS types in types/index.ts.
- **Human evaluation:** Compared backend state machine and permissions against issue spec; found backend is more permissive than issue, so enforced stricter UI rules. Tested 29 browser scenarios including polling for new tickets, stale-data actions (409), network loss, cancellation with reason, and verifying StatusHistory via API per action. Discovered duplicate kitchen ticket codes in backend during testing. Initial run failed due to my test script (wait helper did not ignore errors before element rendered); fixed script and re-ran on fresh temporary DB instead of modifying page.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/KitchenKdsPage.tsx`, `frontend/src/types/index.ts` (PR #54, commit `64af4b4`).
- **Verification:** npx tsc --noEmit and npm run build succeeded; ran API and Vite with temporary PostgreSQL 16; 29/29 automated checks passed on headless Brave across four roles, verified via GET /api/kitchen-tickets and GET /api/status-history; temporary DB deleted, dev DB untouched. Did not verify pausing polling when tab is hidden.
- **Reflection:** When UI permissions must match the API, read the API implementation to spot where it is broader than the spec and document the chosen behavior explicitly.

---

## Entry AI-020 — feat(billing): Billing and Cashier screen (#28) (2026-12-14)
- **Initial state:** Build Screen 4 Billing & Cashier (bill list and detail, discounts, payment, Paid lock, Authorised Reopen) for issue #28. (PR #55 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-020`).
- **AI output:** BillingPage.tsx (unbilled tables list, filterable bill list, detail and amount breakdown table, discounts, payment, Paid lock, Reopen dialog with reason, 403 message) and new Bill types in types/index.ts.
- **Human evaluation:** Compared backend permissions and behavior against issue spec; found Reopen does not reopen order and table, and 403 has no body, so omitted recalculate button for Reopened bills and generated custom 403 message. Tested 46 browser scenarios including exact BILL-XML-0001 reproduction (474,579.00), tendered amount check, Paid lock, Role-based Reopen, simulated 403, and SQL verification of table, order, and StatusHistory states. Early runs failed due to my test script (stale element waits, wrong seeded record query, short timeouts); fixed script and re-ran all checks instead of modifying page. After final run only tweaked a display detail without re-running suite.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/BillingPage.tsx`, `frontend/src/types/index.ts` (PR #55, commit `4365187`).
- **Verification:** npx tsc --noEmit and npm run build succeeded; ran API and Vite with temporary PostgreSQL 16; 46/46 automated checks passed on headless Brave across three roles, verified via SQL; temporary DB deleted, dev DB untouched. Did not re-run suite after changing zero-discount display to a dash.
- **Reflection:** When backend behavior differs from the issue description (Reopen not reopening the table, 403 returning no body), inspect the API code before building the UI and document decisions in the PR instead of guessing.

---

## Entry AI-021 — feat(menu,xml): Menu Management and XML/XSD Exchange screen (#29) (2026-12-14)
- **Initial state:** Build Screen 5 Menu Management (CRUD, pagination, sorting, price updates with history) and XML/XSD Exchange Center (export, import, error table, rollback proof) for issue #29. (PR #56 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-021`).
- **AI output:** MenuXmlPage.tsx (Menu tab with filters, sorting, pagination, add/edit/price-change dialog, availability toggle; XML tab with export, upload, Line/Column/Severity/Message error table, pre/post-import DB comparison table) and new types in types/index.ts.
- **Human evaluation:** Compared backend permissions and behavior against issue spec; found API lacks unavailable-item filter, Content-Disposition header is unreadable cross-origin, and axios serializes FormData as JSON unless Content-Type is overridden, so applied appropriate workarounds. Added pre/post-import database check table to prove 0 partial updates per DoD. Tested 56 browser scenarios including 3 sample XML files, duplicate imports, malformed XML, export-to-import roundtrip, price change preserving old order lines, and 3-role RBAC. Early runs failed due to my test script (non-existent table, wrong expected total, short timeouts); fixed script and re-ran all checks instead of modifying page.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/MenuXmlPage.tsx`, `frontend/src/types/index.ts` (PR #56, commit `e1ead3c`).
- **Verification:** npx tsc --noEmit and npm run build succeeded; ran API and Vite with temporary PostgreSQL 16; 56/56 automated checks passed on headless Brave across three roles, verified via API and SQL; temporary DB deleted, dev DB untouched.
- **Reflection:** When DoD requires proving a backend guarantee (atomic rollback without partial writes), have the UI compare DB counts before and after rather than relying solely on the API message, and account for pre-existing records.

---

## Entry AI-022 — test(qa): add xUnit test suite and Postman/Newman API collection (#31) (2026-12-15)
- **Initial state:** Build xUnit test suite for BillingCalculator, ReservationRuleValidator, XmlExchange and Postman/Newman E2E API test suite for Issue #31. (PR #59 by @Yii-de).
- **AI action:** Antigravity (`PROMPT-022`).
- **AI output:** Generated RestaurantService.Tests project with 35 test cases (BillingCalculatorTests, ReservationRuleValidatorTests, XmlExchangeTests), SSI10_API_Tests.postman_collection.json with 58 requests/82 assertions, and Postman_Newman_Test_Report.md.
- **Human evaluation:** Verified target framework must be net10.0 to match CI rather than local default net11.0, used SQLite in-memory relational connection to genuinely test XmlExchangeController's BeginTransactionAsync/RollbackAsync, and stripped all JWT tokens from the Newman report before committing.
- **Decision:** **Modified**
- **Implementation:** `backend/RestaurantService.sln`, `backend/tests/RestaurantService.Tests/BillingCalculatorTests.cs`, `backend/tests/RestaurantService.Tests/ReservationRuleValidatorTests.cs`, `backend/tests/RestaurantService.Tests/RestaurantService.Tests.csproj`, `backend/tests/RestaurantService.Tests/XmlExchangeTests.cs`, `docs/postman/Postman_Newman_Test_Report.md`, `docs/postman/SSI10_API_Tests.postman_collection.json` (PR #59, commit `d2d3b25`).
- **Verification:** Ran dotnet build/test Release passing 35/35 tests and ran npx newman run against Docker PostgreSQL 16 passing 58/58 requests (82/82 assertions, 0 failed).
- **Reflection:** Using SQLite in-memory enables accurate verification of EF Core transaction rollback behavior in unit tests without depending on an external PostgreSQL instance in CI.

---

## Entry AI-023 — chore(deploy): prepare Neon + Render + Vercel deployment (#22) (2026-12-15)
- **Initial state:** Prepare cloud deployment configuration and documentation (Neon, Render, Vercel/Cloudflare) for backend and frontend. (PR #60 by @trungdatrung).
- **AI action:** Claude Code (`PROMPT-023`).
- **AI output:** DeploymentConfig.cs (Postgres URI conversion, blocking default JWT secret in production), render.yaml, vercel.json, updated .env.example, docs/DEPLOYMENT.md, and README section.
- **Human evaluation:** Built Release and ran API in Production mode to confirm (a) clear crash message when custom secret is missing, (b) 200 health, 200 login, and correct CORS origin with custom secret and URI connection string pointing to local dev DB, (c) unknown origins receive no CORS headers; built frontend with dummy VITE_API_BASE_URL and verified URL in bundle. Kept startup block instead of warning because dev secret is public.
- **Decision:** **Modified**
- **Implementation:** `README.md`, `backend/src/RestaurantService.Api/Program.cs`, `backend/src/RestaurantService.Api/Services/DeploymentConfig.cs`, `docs/DEPLOYMENT.md`, `frontend/.env.example`, `frontend/vercel.json`, `render.yaml` (PR #60, commit `860567a`).
- **Verification:** dotnet build Release 0 errors; tested Production API as above; npm run build passed; vercel.json valid; DbSeeder idempotent so AUTO_MIGRATE is safe on restarts.
- **Reflection:** For deployment settings that cannot be tested on the cloud provider beforehand, clearly distinguish what was verified locally from what is only proven upon live deployment.

---

## Entry AI-024 — feat(ui): redesign frontend with Warm Soft UI (#57) (2026-12-15)
- **Initial state:** Redesign frontend UI to Warm Soft UI style (design tokens, shared components, 8 screens) without changing behavior. (PR #58 by @trungdatrung).
- **AI action:** Claude Code (`PROMPT-024`).
- **AI output:** Token set in index.css, components/ui primitives directory, new Layout, restyled 8 pages, chartColors.ts for Recharts, and minor fixes after manual testing.
- **Human evaluation:** Re-ran existing UI scripts on scratch DB (Billing 46/46, Menu & XML 56/56, POS 36/36, KDS 29/29), tested Dashboard with a dedicated script, checked role menus, hamburger menu, zero horizontal overflow at 1440/768/390 px, and manual Chrome interactions. Found muted text contrast below AA so adjusted color, and fixed Reopen dialog line wrapping and toast overlapping header.
- **Decision:** **Modified**
- **Implementation:** `.devcontainer/devcontainer.json`, `.devcontainer/start.sh`, `.gitattributes`, `frontend/index.html`, `frontend/package-lock.json`, `frontend/package.json`, `frontend/src/chartColors.ts`, `frontend/src/components/ConfirmModal.tsx` (+24 files) (PR #58, commit `0164c2a`).
- **Verification:** npx tsc --noEmit and npm run build passed; grep confirmed no remaining slate/amber or hex codes outside index.css and chartColors.ts; regression scripts and manual tests passed as noted.
- **Reflection:** For UI-only refactors, re-running existing behavioral test suites after updating class selectors is the fastest way to ensure zero logic regressions.

---

## Entry AI-025 — docs(deploy): add live deployment URLs to README (#22) (2026-12-15)
- **Initial state:** Add live deployment URLs (frontend, backend, Swagger, health) to README after deploying to Vercel and Render. (PR #61 by @trungdatrung).
- **AI action:** Claude Code (`PROMPT-025`).
- **AI output:** Updated Cloud Deployment section in README with URL table and Render free-tier spin-down note.
- **Human evaluation:** Verified each URL against live checks (health, swagger, login, CORS) and noticed previous README commit was lost because it was pushed after PR #60 merged, so opened a new PR.
- **Decision:** **Accepted**
- **Implementation:** `README.md` (PR #61, commit `3a7eeb4`).
- **Verification:** Directly called /api/health and /swagger on Render URL, tested login on Vercel URL in Chrome; diff touched only README.md.
- **Reflection:** Always check a PR's merge status before pushing additional commits to its branch to avoid losing changes.
