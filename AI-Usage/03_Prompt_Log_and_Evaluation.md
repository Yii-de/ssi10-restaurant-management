# Prompt Log & Output Evaluation

> Comprehensive record of key prompts across all development phases (Analysis, Database, Backend API, XML/XSD, Frontend, Reports, Testing, Deployment).

## PROMPT-001 (Phase: Requirements Analysis & Work Breakdown)
- **Prompt Summary:** Analyze the *SSI-10 Restaurant Ordering and Service Management System* topic based on the course requirements document, identify ambiguities, and create a 7-day work breakdown for a 4-person team (2 BE, 2 FE).
- **Output Summary:** Separated mandatory technical rubric items (10-point scale) from 6 ambiguous business areas in SSI-10; designed a 3-tier architecture (React SPA + ASP.NET Core Web API + PostgreSQL) and a detailed day-by-day backlog.
- **Human Evaluation:** Practical and realistic for a 1-week timeline; the team proactively chose low-risk options (8s polling for KDS instead of complex WebSockets on free cloud hosting).

## PROMPT-002 (Phase: Table & Reservation Time Rules)
- **Prompt Summary:** Design the 120-minute reservation conflict check and the 90-minute walk-in open-table block before upcoming reservations.
- **Output Summary:** Generated `ReservationRuleValidator` and `ReservationsController.CreateReservation`.
- **Human Evaluation:** Thoroughly verified `[Start, End)` boundary conditions and table capacity validation `PartySize <= Table.Capacity`.

## PROMPT-003 (Phase: Billing Formula & XSD Atomic Import)
- **Prompt Summary:** Write an XSD schema validating bills (`identifiers, quantities, prices, discounts, charges, tax, totals`) and an XML Import/Export API that forbids partial DB updates on failure.
- **Output Summary:** Generated `BillBatchExchange.xsd`, `XmlExchangeService.cs`, `BillingCalculator.cs`, and `XmlExchangeController.cs`.
- **Human Evaluation:** Manually verified every figure on `sample_valid_bills.xml` and confirmed `BeginTransactionAsync` + `RollbackAsync` when the second bill in a batch has a mismatched total.

## PROMPT-004 (Phase: Frontend — PR #34)
- **Prompt Summary:** Inspect repo per CONTRIBUTING, claim an appropriate ready issue, plan and implement #24, and run a code-review subagent.
- **Output Summary:** Code for routeAccess, RoleRoute, ForbiddenPage, 401 interceptor, getApiErrorMessage, Toast, ConfirmModal, LoadingSpinner, formatVnd; a reviewer subagent inspected the diff and gave 4 minor suggestions.
- **Human Evaluation:** Cross-checked new role matrix against old Layout matrix; tested in browser (403, standard 401, login 401, error message extraction). Reviewer flagged missing modal focus, redundant aria-live in Toast, duplicate key string in AuthContext, and LoginPage not using error helper; fixed all 4. Also caught that login 401 must not trigger redirect. (*Decision: Modified*)

## PROMPT-005 (Phase: Database — PR #35)
- **Prompt Summary:** Claim issue 14, analyze code, generate migration, switch to MigrateAsync, test on local PostgreSQL, and open PR per CONTRIBUTING workflow.
- **Output Summary:** dotnet ef command generating migration and snapshot, one-line change in Program.cs, guidance notes in README and CONTRIBUTING, and PostgreSQL schema verification queries.
- **Human Evaluation:** Verified 15 tables, 14 foreign keys, and indexes against model; ran on empty DB and re-ran second time; checked has-pending-model-changes. Reproduced 42P07 error on legacy DB created with EnsureCreated and documented it. One initial legacy-DB simulation failed due to overlapping DB cleanup commands, caught via logs and re-run cleanly. (*Decision: Accepted*)

## PROMPT-006 (Phase: DevOps & Tooling — PR #38)
- **Prompt Summary:** Analyze the conflict between PR 36 and PR 37 during parallel merges, propose improvements to the ai-usage-sync CI workflow, and create an SSI-10 PR review AI skill.
- **Output Summary:** Updated ai-usage-sync.yml with concurrency and cumulative docs/ai-usage-sync branch, normalized MERGE_DATE in ai-usage-sync.mjs, plus .agents/skills/ssi10-pr-review/SKILL.md and AGENTS.md.
- **Human Evaluation:** Cross-checked directly against Protect main (SSI-10) Ruleset, re-verified VAT formula on (TaxableBase + ServiceCharge) in BillingCalculator.cs and half-open intervals in ReservationRuleValidator.cs, and added git rebase --abort to prevent stuck rebase state on fallback. (*Decision: Modified*)

## PROMPT-007 (Phase: DevOps & Tooling — PR #41)
- **Prompt Summary:** Enable Claude Code to receive AGENTS.md and the PR review skill just like Antigravity.
- **Output Summary:** CLAUDE.md importing AGENTS.md, wrapper .claude/skills/ssi10-pr-review/SKILL.md pointing to canonical skill, and notes in AGENTS.md.
- **Human Evaluation:** Chose import and wrapper approach instead of duplicating content so the two rule sets never drift over time. (*Decision: Accepted*)

## PROMPT-008 (Phase: Database — PR #46)
- **Prompt Summary:** Read controllers and billing formula, design dataset structure, write an idempotent seeder using BillingCalculator, and verify with temporary DB, API, and SQL.
- **Output Summary:** SeedHistoricalDataAsync method with helpers in DbSeeder.cs, plus SQL queries checking timestamps, billing formula, code uniqueness, and KPI reconciliation.
- **Human Evaluation:** Cross-checked API against SQL for dashboard and drilldown, manually calculated 3 bills, independently verified via SQL across 40 bills for timestamps, code uniqueness, reservation overlaps, and idempotency on second run. One initial item drilldown check failed due to PowerShell quoting leaving dishId empty and was discarded and re-run cleanly. Documented findings on timezone, 30-day window, and discount validity. (*Decision: Modified*)

## PROMPT-009 (Phase: DevOps & Tooling — PR #43)
- **Prompt Summary:** Review and finalize the skill in .claude/skills based on .agents/skills so it runs cleanly on Claude Code without duplicating SSI-10 business logic.
- **Output Summary:** Upgraded adapter .claude/skills/ssi10-pr-review/SKILL.md (allowed-tools word-boundary, argument-hint, $ARGUMENTS, Bash heredoc rules) and added parallel Bash commands to .agents/skills/ssi10-pr-review/SKILL.md.
- **Human Evaluation:** Verified actual Git Bash execution on Windows for Claude Code's Bash tool to avoid PowerShell here-string syntax errors, and restricted allowed-tools to read-only commands before approve or merge. (*Decision: Accepted*)

## PROMPT-010 (Phase: Backend API — PR #44)
- **Prompt Summary:** Complete Issue #15 including GlobalExceptionMiddleware returning { statusCode, message, detail, traceId } without leaking stack traces in Production, adding AddSecurityRequirement for Swagger JWT, and testing with Cashier and RestaurantManager roles.
- **Output Summary:** GlobalExceptionMiddleware.cs handling exceptions + empty status codes (401/403/404), InvalidModelStateResponseFactory config, and OpenApiSecuritySchemeReference in Program.cs.
- **Human Evaluation:** During live Production-mode testing without DB running, found initial draft mapped InvalidOperationException to 409, causing EF Core/Npgsql connection failures to return 409 instead of 500; updated to map only DbUpdateConcurrencyException and PostgresException class 23xxx to 409, while connection/system errors return 500 with detail=null. (*Decision: Modified*)

## PROMPT-011 (Phase: Backend API — PR #45)
- **Prompt Summary:** Claim and complete Issue #17 per SSI-10 spec including area/table CRUD (409 duplicate Code check, Manager/Admin RBAC), reservation filtering & pagination, and check-in/cancel/no-show endpoints recording StatusHistory.
- **Output Summary:** New DTO records in ApiDtos.cs (PagedResultDto, SaveDiningAreaRequest, SaveRestaurantTableRequest, UpdateTableStatusRequest, UpdateReservationRequest, ReservationActionRequest) and all endpoints in TablesController.cs and ReservationsController.cs.
- **Human Evaluation:** Review caught 2 latent bugs before commit: (1) querying dates and Unspecified StartTime against Npgsql 10 timestamp with time zone throws ArgumentException, so added NormalizeUtc; (2) manually calling table.Reservations.Add after db.Reservations.Add on List<Reservation> duplicates items via EF Core relationship fixup, so removed duplicate add and used ChangeTracker.DetectChanges(). (*Decision: Modified*)

## PROMPT-012 (Phase: Backend API — PR #47)
- **Prompt Summary:** Implement and test APIs for category management, menu items, pagination, sorting, price history, and Bearer auth in Swagger.
- **Output Summary:** Added role-restricted CRUD and availability endpoints; added pagination, sorting, and price history; fixed Swagger Bearer security and price persistence on dish update.
- **Human Evaluation:** Reviewed changes, built Release, and checked Swagger. Local testing confirmed old prices are closed out and new prices are persisted and reflected in CurrentPrice. Verified role-based APIs via Swagger per user confirmation. (*Decision: Modified*)

## PROMPT-013 (Phase: Backend API — PR #49)
- **Prompt Summary:** Share area/category filters across dashboard and drilldown reports; add multi-format export endpoint.
- **Output Summary:** Added filtered paid order lines query and CSV, JSON, XML report export endpoint.
- **Human Evaluation:** Reviewed diff, built Release, and called local API to check status, content type, content disposition, and JSON/XML format. Local DB had no paid bills in the tested date range, so line-level data was not yet reconciled. (*Decision: Modified*)

## PROMPT-014 (Phase: Backend API / Testing / PR review preparation — PR #50)
- **Prompt Summary:** Split work by endpoint, verify payment and reopen flows, reproduce and fix P1 discount check on refresh plus P2 date filter precision, and re-verify Definition of Done on HEAD.
- **Output Summary:** Codex created endpoints and DTOs, added discount eligibility checks, fixed refresh to remove ineligible discounts and recalculate totals, preserved date boundaries in PostgreSQL queries, ran tests, and updated PR draft.
- **Human Evaluation:** Branch owner confirmed claiming Issue #20 and defined scope. Build, HTTP, SQL, and diff checks in the draft were executed by the agent. Manual testing or independent human technical approval was not yet recorded. (*Decision: Modified*)

## PROMPT-015 (Phase: Backend API — PR #48)
- **Prompt Summary:** Claim and implement Issue #19 including GET /api/orders filtered by status/tableId, PATCH/DELETE Draft lines, patching OpenTable to validate ReservationId + set CheckedIn, patching SendToKitchen to check Order.Status == Open, and creating GET /api/status-history.
- **Output Summary:** UpdateOrderLineRequest and StatusHistoryDto records in ApiDtos.cs, full upgrade of OrdersController.cs, and new StatusHistoryController.cs with LEFT JOIN Users and includeRelated option for Order.
- **Human Evaluation:** Carefully aligned with BillsController.cs (Issue #20 in parallel) to keep edits strictly within 3 files without branch conflicts; added business edge checks on OpenTable (400 if Reservation belongs to another table, 409 if cancelled or linked to another Order, 409 if table Inactive) and populated missing ChangedByUserId in SendToKitchen. (*Decision: Modified*)

## PROMPT-016 (Phase: Frontend / Testing — PR #51)
- **Prompt Summary:** Implement tables and reservations screen, including 120-minute booking form, reservation list and actions, walk-in flow, UI RBAC, and shared TypeScript types.
- **Output Summary:** Assisted with implementing TablesReservationsPage, related TypeScript types, and verifying reservation, conflict, and walk-in flows.
- **Human Evaluation:** Verified API contracts and roles, ran build, tested against live API, and completed browser UI verification. (*Decision: Modified*)

## PROMPT-017 (Phase: Frontend — PR #52)
- **Prompt Summary:** Read ReportsController and types, build React page using apiClient, Recharts, and existing shared components, then verify in real browser against seeded data.
- **Output Summary:** DashboardReportsPage.tsx (filters, KPIs, BarChart, PieChart, dish table, DrilldownModal, 3 export formats) and new types in types/index.ts.
- **Human Evaluation:** Cross-checked every displayed metric against SQL and API (KPIs, category and dish totals, drilldown across all 8 dishes, area and category filters, invalid and empty date ranges, 3 export formats). Found backend aggregates peak hours in UTC so compensated on frontend, and noted on UI that category filter does not apply to KPIs. Initial test run failed because my test script returned DOM elements; fixed and re-ran. Screenshot during chart animation was mistaken for rendering bug; re-measured after animation completed. (*Decision: Modified*)

## PROMPT-018 (Phase: Frontend — PR #53)
- **Prompt Summary:** Read OrdersController, BillsController, and types, build React page using apiClient and existing shared components, then verify in real browser against API and temporary PostgreSQL.
- **Output Summary:** OrderPosPage.tsx (table selector, searchable/filterable menu, Draft cart with quantity and notes, sent-to-kitchen groups, Send to Kitchen, Request Bill with confirmation) and new types in types/index.ts.
- **Human Evaluation:** Read backend logic and found billing includes Draft lines, so blocked Request Bill while Draft lines remain; found Cashier can open screen but API blocks line edits, so added read-only mode. Tested 36 browser scenarios, verifying actual state via API after each action. First run had 8 failures due to my script (headless page lacked focus so blur did not fire onBlur, and innerText was uppercased by CSS); diagnosed with an isolated test, fixed script, and re-ran all checks on a fresh temporary DB instead of modifying the page. (*Decision: Modified*)

## PROMPT-019 (Phase: Frontend — PR #54)
- **Prompt Summary:** Read KitchenTicketsController and state machine, build React page using apiClient and existing shared components, then verify in real browser against API and temporary PostgreSQL.
- **Output Summary:** KitchenKdsPage.tsx (8-second polling, 3-column board, history tab, minute timer, role-based buttons, cancellation dialog requiring reason) and new KDS types in types/index.ts.
- **Human Evaluation:** Compared backend state machine and permissions against issue spec; found backend is more permissive than issue, so enforced stricter UI rules. Tested 29 browser scenarios including polling for new tickets, stale-data actions (409), network loss, cancellation with reason, and verifying StatusHistory via API per action. Discovered duplicate kitchen ticket codes in backend during testing. Initial run failed due to my test script (wait helper did not ignore errors before element rendered); fixed script and re-ran on fresh temporary DB instead of modifying page. (*Decision: Modified*)

## PROMPT-020 (Phase: Frontend — PR #55)
- **Prompt Summary:** Read BillsController, DiscountsController, BillingCalculator, and BILL-XML-0001 sample, build React page using apiClient and existing shared components, then verify in real browser against API and temporary PostgreSQL.
- **Output Summary:** BillingPage.tsx (unbilled tables list, filterable bill list, detail and amount breakdown table, discounts, payment, Paid lock, Reopen dialog with reason, 403 message) and new Bill types in types/index.ts.
- **Human Evaluation:** Compared backend permissions and behavior against issue spec; found Reopen does not reopen order and table, and 403 has no body, so omitted recalculate button for Reopened bills and generated custom 403 message. Tested 46 browser scenarios including exact BILL-XML-0001 reproduction (474,579.00), tendered amount check, Paid lock, Role-based Reopen, simulated 403, and SQL verification of table, order, and StatusHistory states. Early runs failed due to my test script (stale element waits, wrong seeded record query, short timeouts); fixed script and re-ran all checks instead of modifying page. After final run only tweaked a display detail without re-running suite. (*Decision: Modified*)

## PROMPT-021 (Phase: Frontend — PR #56)
- **Prompt Summary:** Read MenuController, XmlExchangeController, XmlExchangeService, XSD, and three XML sample files, build React page using apiClient and existing shared components, then verify in real browser against API and temporary PostgreSQL.
- **Output Summary:** MenuXmlPage.tsx (Menu tab with filters, sorting, pagination, add/edit/price-change dialog, availability toggle; XML tab with export, upload, Line/Column/Severity/Message error table, pre/post-import DB comparison table) and new types in types/index.ts.
- **Human Evaluation:** Compared backend permissions and behavior against issue spec; found API lacks unavailable-item filter, Content-Disposition header is unreadable cross-origin, and axios serializes FormData as JSON unless Content-Type is overridden, so applied appropriate workarounds. Added pre/post-import database check table to prove 0 partial updates per DoD. Tested 56 browser scenarios including 3 sample XML files, duplicate imports, malformed XML, export-to-import roundtrip, price change preserving old order lines, and 3-role RBAC. Early runs failed due to my test script (non-existent table, wrong expected total, short timeouts); fixed script and re-ran all checks instead of modifying page. (*Decision: Modified*)

## PROMPT-022 (Phase: Testing — PR #59)
- **Prompt Summary:** Read existing Backend/XML codebase to write xUnit (.NET 10) unit tests verifying the BILL-XML-0001 formula, 5 boundary cases for 120m reservations + 90m walk-in, XSD validation + rollback across 3 XML samples, and export Postman Collection with actual Newman execution report.
- **Output Summary:** Generated RestaurantService.Tests project with 35 test cases (BillingCalculatorTests, ReservationRuleValidatorTests, XmlExchangeTests), SSI10_API_Tests.postman_collection.json with 58 requests/82 assertions, and Postman_Newman_Test_Report.md.
- **Human Evaluation:** Verified target framework must be net10.0 to match CI rather than local default net11.0, used SQLite in-memory relational connection to genuinely test XmlExchangeController's BeginTransactionAsync/RollbackAsync, and stripped all JWT tokens from the Newman report before committing. (*Decision: Modified*)

## PROMPT-023 (Phase: DevOps — PR #60)
- **Prompt Summary:** Prepare deployment setup after checking repo against capstone requirements: Render config, SPA fallback, CORS, environment variables, and docs without creating accounts or secrets.
- **Output Summary:** DeploymentConfig.cs (Postgres URI conversion, blocking default JWT secret in production), render.yaml, vercel.json, updated .env.example, docs/DEPLOYMENT.md, and README section.
- **Human Evaluation:** Built Release and ran API in Production mode to confirm (a) clear crash message when custom secret is missing, (b) 200 health, 200 login, and correct CORS origin with custom secret and URI connection string pointing to local dev DB, (c) unknown origins receive no CORS headers; built frontend with dummy VITE_API_BASE_URL and verified URL in bundle. Kept startup block instead of warning because dev secret is public. (*Decision: Modified*)

## PROMPT-024 (Phase: Frontend — PR #58)
- **Prompt Summary:** Restyle entire frontend to Warm Soft UI per spec (color/shadow/radius tokens, Plus Jakarta Sans font, sticky header, hamburger menu, each screen), preserving API, RBAC, backend, and XSD; add no customer features or alternative branding.
- **Output Summary:** Token set in index.css, components/ui primitives directory, new Layout, restyled 8 pages, chartColors.ts for Recharts, and minor fixes after manual testing.
- **Human Evaluation:** Re-ran existing UI scripts on scratch DB (Billing 46/46, Menu & XML 56/56, POS 36/36, KDS 29/29), tested Dashboard with a dedicated script, checked role menus, hamburger menu, zero horizontal overflow at 1440/768/390 px, and manual Chrome interactions. Found muted text contrast below AA so adjusted color, and fixed Reopen dialog line wrapping and toast overlapping header. (*Decision: Modified*)

## PROMPT-025 (Phase: Docs — PR #61)
- **Prompt Summary:** Open a PR adding deployment URLs to README after deployment is complete and CORS and UI login are verified.
- **Output Summary:** Updated Cloud Deployment section in README with URL table and Render free-tier spin-down note.
- **Human Evaluation:** Verified each URL against live checks (health, swagger, login, CORS) and noticed previous README commit was lost because it was pushed after PR #60 merged, so opened a new PR. (*Decision: Accepted*)
