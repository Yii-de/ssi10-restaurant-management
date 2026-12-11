---
name: ssi10-pr-review
description: >-
  Review, validate, approve, and merge Pull Requests in the SSI-10 Restaurant
  Management repository. Activate this skill whenever the user asks to check,
  review, comment on, approve, or merge PRs, or to handle AI-Usage sync PRs.
---

# SSI-10 Pull Request Review & Merge Runbook

Follow this runbook whenever reviewing or merging Pull Requests in `Yii-de/ssi10-restaurant-management`.

---

## 1. Gather Context First (`gh` CLI)

1. List open PRs and check the active reviewer identity:
   ```powershell
   gh auth status
   gh pr list --json number,title,author,headRefName,baseRefName,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup
   ```
2. For each open PR `<N>`, inspect its metadata, linked Issue, commits, and full diff:
   ```powershell
   gh pr view <N> --json number,title,author,headRefName,body,files,commits,statusCheckRollup,reviews
   gh pr diff <N>
   ```
3. Extract `Closes #<I>` from the PR body and read the Issue's **Checklist kỹ thuật** and **Definition of Done (DoD)**:
   ```powershell
   gh issue view <I> --json number,title,body,labels,assignees
   ```

---

## 2. Process & Governance Checklist (`CONTRIBUTING.md`)

Verify every item before approving:

- **1 Issue = 1 Branch = 1 PR:**
  - Branch name follows `<type>/i<issue>-<short-slug>` (e.g., `feat/i18-menu-crud`, `fix/i21-report-area-filter`), except maintenance/CI PRs (`chore/...`, `docs/ai-usage-sync`).
  - Feature PR body starts with `Closes #<issue>`.
- **Strict `AI-Usage/` Immutability on Feature Branches:**
  - Feature PRs **MUST NOT** modify any file inside `AI-Usage/*.md` directly (only automated `docs/ai-usage-sync` PRs may touch `AI-Usage/`).
- **`AI-USAGE` Metadata & Secret Scan (`.github/scripts/ai-usage-check.mjs`):**
  - PR body contains a complete `<!-- AI-USAGE-START ... AI-USAGE-END -->` block.
  - When `used_ai: true`, all 9 fields (`ai_tool`, `phase`, `purpose`, `prompt_summary`, `ai_output`, `human_evaluation`, `decision`, `verification`, `reflection`) must be filled with real values (no `<...>` template placeholders), and `decision` must be one of `Accepted | Modified | Rejected | Learning only`.
  - Zero real passwords, DB connection URIs with credentials, live JWTs, or API keys anywhere in the diff or PR body.
- **Required CI Checks (Ruleset `Protect main (SSI-10)`):**
  - `Validate AI-Usage Block & Secret Scan`
  - `Backend (.NET 10 Build & Test)`
  - `Frontend (TS Check & Vite Build)`
  - `XML & XSD Contract Check`
  - `Backend Docker Build Check`

---

## 3. SSI-10 Domain & Architecture Invariants

Check all changed code against these non-negotiable project rules:

1. **Money & Canonical Billing Formula (`BillingCalculator.cs`, `AppDbContext.cs`):**
   - All monetary values MUST use `decimal` with EF Core `.HasPrecision(18, 2)` and `MidpointRounding.AwayFromZero` (never `float`/`double` for persistence or calculation).
   - Calculation order:
     - `SubTotal = Round(SUM(non-Cancelled OrderLines: Quantity * UnitPrice), 2)`
     - `DiscountAmount` capped at `MaxDiscountAmount` (if set) and `SubTotal`
     - `TaxableBase = SubTotal - DiscountAmount`
     - `ServiceCharge = Round(TaxableBase * 0.05m, 2)` (5%)
     - `TaxAmount = Round((TaxableBase + ServiceCharge) * 0.08m, 2)` (8% VAT on `TaxableBase + ServiceCharge`)
     - `GrandTotal = TaxableBase + ServiceCharge + TaxAmount`
2. **Reservation Overlap & Walk-in Lookahead (`ReservationRuleValidator.cs`):**
   - Time slots use half-open intervals `[StartTime, EndTime)`: `newStart < existing.EndTime && newEnd > existing.StartTime`. Back-to-back reservations (e.g., `18:00–20:00` and `20:00–22:00`) MUST NOT conflict.
   - Ignore `Cancelled` and `NoShow` reservations when checking conflicts.
   - Block walk-in table opening if a `Pending` or `Confirmed` reservation overlaps or starts within **90 minutes** (`nowUtc < r.EndTime && r.StartTime <= nowUtc.AddMinutes(90)`).
3. **XML / XSD Contract & Atomic Batch Import (`XmlExchangeService.cs`):**
   - `xml-samples/BillBatchExchange.xsd` and `backend/src/RestaurantService.Api/Schemas/BillBatchExchange.xsd` MUST remain byte-for-byte identical.
   - XML batch import MUST validate against XSD first and wrap DB persistence in `BeginTransactionAsync()` + `RollbackAsync()` so any invalid bill rolls back the entire batch (zero partial writes).
4. **Database & EF Core Migrations:**
   - Any entity or `AppDbContext` schema change MUST include an EF Core migration generated via `dotnet ef migrations add <Name>` in `backend/src/RestaurantService.Api/Migrations/`.
   - Startup uses `db.Database.MigrateAsync()` when `AUTO_MIGRATE=true` (never `EnsureCreatedAsync()`).
5. **6-Role RBAC & Frontend Guards (`routeAccess.ts`, `client.ts`):**
   - Roles: `Administrator`, `RestaurantManager`, `Host`, `Waiter`, `KitchenStaff`, `Cashier`.
   - Backend `[Authorize(Roles = "...")]` attributes and frontend `ROUTE_ACCESS` (`frontend/src/config/routeAccess.ts`) must stay consistent.
   - Axios `401` interceptor in `frontend/src/api/client.ts` must skip `/auth/login` so invalid login credentials render form errors instead of triggering hard redirects.

---

## 4. Submitting Reviews & Merging Safely (PowerShell & Bash)

1. **Quote review bodies safely so backticks and markdown are never stripped or expanded:**
   - **Windows PowerShell (Antigravity / PowerShell terminal)** — use single-quoted here-strings (`@' ... '@`):
     ```powershell
     $reviewBody = @'
     LGTM! Đã đối chiếu đầy đủ checklist kỹ thuật của Issue #<I> và quy chuẩn SSI-10:
     - ...
     '@
     gh pr review <N> --approve --body "$reviewBody"
     ```
   - **Bash / Git Bash (Claude Code `Bash` tool / Linux / macOS)** — use single-quoted heredocs with `--body-file -`:
     ```bash
     gh pr review <N> --approve --body-file - <<'EOF'
     LGTM! Đã đối chiếu đầy đủ checklist kỹ thuật của Issue #<I> và quy chuẩn SSI-10:
     - ...
     EOF
     ```
   *(If the PR has blocking defects, use `--request-changes` instead of `--approve` and list exact `file:line` fixes required. Never attempt `--approve` or `--request-changes` if the logged-in `gh` account is also the PR author — use `--comment` and inform the user.)*

2. **Wait for Required Checks & Squash-Merge** (only merge when the user explicitly asks to merge):
   - **Windows PowerShell:**
     ```powershell
     gh pr checks <N> --watch --fail-fast
     if ($LASTEXITCODE -eq 0) { gh pr merge <N> --squash --delete-branch }
     git checkout main
     git pull --ff-only origin main
     ```
   - **Bash / Git Bash:**
     ```bash
     gh pr checks <N> --watch --fail-fast && gh pr merge <N> --squash --delete-branch
     git checkout main && git pull --ff-only origin main
     ```
   Never use `--admin` to bypass failing or missing checks unless explicitly instructed by the repository owner.

---

## 5. Handling `docs/ai-usage-sync` Automated PRs

When `AI_USAGE_SYNC_TOKEN` is not configured, `.github/workflows/ai-usage-sync.yml` accumulates `AI-00X` / `PROMPT-00X` entries onto a single PR from branch `docs/ai-usage-sync`:

1. Verify `AI-Usage/01_AI_Tool_Register.md`, `02_AI_Progress_Timeline.md`, and `03_Prompt_Log_and_Evaluation.md` have strictly sequential `AI-00X` / `PROMPT-00X` IDs with no duplicates, valid Markdown table escaping, and no secrets.
2. If `github-actions[bot]` opened/updated the PR with `GITHUB_TOKEN`, GitHub suppresses `pull_request` workflow triggers (`statusCheckRollup` is empty and `mergeStateStatus` is `BLOCKED`). To trigger the 5 required status checks cleanly without bypassing rulesets:
   ```powershell
   git fetch origin main docs/ai-usage-sync
   git checkout -B docs/ai-usage-sync origin/docs/ai-usage-sync
   git rebase origin/main
   git commit --amend --no-edit
   git push --force-with-lease origin docs/ai-usage-sync
   git checkout main
   ```
3. Submit approval using the shell-appropriate quoting from **Section 4** (PowerShell `@' ... '@` or Bash `--body-file - <<'EOF'`), wait for `gh pr checks <N> --watch --fail-fast`, squash-merge with `--delete-branch`, and `git pull --ff-only origin main`.
