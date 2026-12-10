# AGENTS.md — SSI-10 Restaurant Ordering & Service System

Shared project guidelines for AI coding and review agents (Antigravity, Claude Code, GitHub Copilot, Cursor).

## 1. Tech Stack & Repository Layout

- **Backend (`backend/`):** ASP.NET Core (.NET 10), Entity Framework Core, PostgreSQL 16 (`RestaurantService.sln`, `backend/src/RestaurantService.Api/`).
- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS v4, Axios, React Router (`frontend/src/`).
- **XML Integration (`xml-samples/` & `backend/src/RestaurantService.Api/Schemas/`):** `BillBatchExchange.xsd` and sample XML payloads for batch bill import/export.
- **AI Governance (`AI-Usage/`):** Course-mandated AI usage registers (`01`–`04`). **Never edit `AI-Usage/*.md` manually on feature branches** — entries are appended automatically from PR descriptions on merge via `.github/workflows/ai-usage-sync.yml`.

## 2. Build & Verification Commands

- **Backend:**
  ```powershell
  dotnet build backend/RestaurantService.sln -c Release
  # Run unit/integration tests when test projects exist:
  dotnet test backend/RestaurantService.sln -c Release
  ```
- **Frontend:**
  ```powershell
  cd frontend
  npx tsc --noEmit
  npm run build
  ```
- **Database Migrations (when modifying entities or `AppDbContext`):**
  ```powershell
  cd backend/src/RestaurantService.Api
  dotnet ef migrations add <MigrationName>
  ```

## 3. Git, Issue & PR Workflow (`CONTRIBUTING.md`)

1. **WIP Limit = 1:** Claim one `ready` issue via `/claim` before coding. Branch format: `<type>/i<issue>-<short-slug>` (e.g., `feat/i18-menu-crud`). Commit format: `<type>(<scope>): <summary> (#<issue>)`.
2. **PR Description:** Must include `Closes #<issue>` (for issue tasks) and a valid `<!-- AI-USAGE-START ... AI-USAGE-END -->` block from `.github/PULL_REQUEST_TEMPLATE.md`.
3. **Zero Secrets:** Never place real passwords, DB connection strings with credentials, live JWT tokens, or API keys in code, commits, or the `AI-USAGE` block.

## 4. Non-Negotiable SSI-10 Domain Invariants

- **Money & Billing (`BillingCalculator.cs`):** Always use `decimal` (`HasPrecision(18, 2)`, `MidpointRounding.AwayFromZero`). Formula:
  - `SubTotal` (sum of non-`Cancelled` order lines) → `DiscountAmount` (capped at `MaxDiscountAmount` and `SubTotal`) → `TaxableBase = SubTotal - DiscountAmount` → `ServiceCharge = Round(TaxableBase * 5%, 2)` → `TaxAmount = Round((TaxableBase + ServiceCharge) * 8%, 2)` → `GrandTotal = TaxableBase + ServiceCharge + TaxAmount`.
- **Reservations (`ReservationRuleValidator.cs`):** Half-open intervals `[StartTime, EndTime)` (`newStart < existing.EndTime && newEnd > existing.StartTime`); adjacent slots (`18:00–20:00` and `20:00–22:00`) do not conflict; ignore `Cancelled`/`NoShow`. Block walk-in table opening if an active reservation (`Pending`/`Confirmed`) starts within **90 minutes**.
- **XML / XSD Parity & Atomicity (`XmlExchangeService.cs`):** `xml-samples/BillBatchExchange.xsd` and `backend/src/RestaurantService.Api/Schemas/BillBatchExchange.xsd` must stay identical. Batch XML import must validate against XSD and execute inside an explicit DB transaction (`BeginTransactionAsync` / `RollbackAsync`) with zero partial writes on failure.
- **Database Startup (`Program.cs`):** Use `db.Database.MigrateAsync()` when `AUTO_MIGRATE=true` (never `EnsureCreatedAsync()`).
- **6-Role RBAC:** Keep backend `[Authorize(Roles = "...")]` aligned with frontend `ROUTE_ACCESS` (`frontend/src/config/routeAccess.ts`) across `Administrator`, `RestaurantManager`, `Host`, `Waiter`, `KitchenStaff`, and `Cashier`.

## 5. Specialized Workspace Skills

- **PR Review & Merge:** `.agents/skills/ssi10-pr-review/SKILL.md` — full checklist and PowerShell/Bash `gh` runbook for reviewing, approving, and merging PRs safely (canonical file).
  - Claude Code loads it via the adapter wrapper `.claude/skills/ssi10-pr-review/SKILL.md` (`/ssi10-pr-review`); `CLAUDE.md` imports this file with `@AGENTS.md`. Always edit domain/process rules in the canonical files, not the wrappers.
