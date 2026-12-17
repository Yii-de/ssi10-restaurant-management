# SSI-10: Restaurant Ordering and Service Management System

Capstone project for **Software Systems Integration** — Topic **SSI-10**.

## 1. Architecture & Tech Stack
- **Backend (`backend/`):** ASP.NET Core 10 Web API, Entity Framework Core, PostgreSQL (`Npgsql`), JWT Authentication & Role-Based Authorization (6 Roles), Swagger/OpenAPI, `XmlSchemaSet` XSD Validation, Docker.
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite + Tailwind CSS v4 + Axios + Recharts + Lucide Icons.
- **XML & XSD (`xml-samples/`):** `BillBatchExchange.xsd` with 1 valid XML sample (`sample_valid_bills.xml`) and 2 invalid XML samples (`sample_invalid_schema.xml`, `sample_invalid_business_rollback.xml`).
- **AI Governance (`AI-Usage/`):** Complete AI Tool Register, Progress Timeline, Prompt Log, 3 Modified/Rejected AI Cases with manual verification of a Bill and a Time Rule.
- **Specifications & Work Breakdown (`docs/`):**
  - `docs/Requirements_Analysis_and_Work_Breakdown.md`
  - `docs/SSI10_Phan_Tich_Yeu_Cau_Va_Phan_Chia_Cong_Viec.docx`

## Issue Claiming, WIP=1 & Automatic `AI-Usage` Logging
- Read the detailed workflow in **[CONTRIBUTING.md](./CONTRIBUTING.md)** and the pinned **`[GUIDE]`** issue on the **GitHub Issues** tab before coding.
- **Claiming an issue:** Pick an issue labeled `ready` and comment `/claim` for the bot to assign it (each member can have at most **1 `in-progress` issue**; once a PR with `Closes #N` is opened and labeled `in-review`, you may claim the next issue). If blocked for > 4h, comment `/unclaim` to release it.
- **Automatic AI logging:** When opening a PR, fill out the `AI-USAGE` block in the PR template (do not manually edit `AI-Usage/*.md` on feature branches to avoid conflicts). After CI passes and the PR is merged into `main`, GitHub Actions automatically appends entries to `01_AI_Tool_Register.md`, `02_AI_Progress_Timeline.md`, and `03_Prompt_Log_and_Evaluation.md`.

## 2. Local Quick Start

### Step 1: Start PostgreSQL with Docker
```powershell
docker compose up -d
```

### Step 2: Run the Backend API (Automatically applies EF Core Migrations & Seeds Demo Data)
```powershell
cd backend/src/RestaurantService.Api
$env:AUTO_MIGRATE="true"
dotnet run --urls "http://localhost:5000"
```
- Swagger UI: `http://localhost:5000/swagger`
- Health Check: `http://localhost:5000/api/health`
- When `AUTO_MIGRATE=true`, the API calls `MigrateAsync()` (applying migrations under `backend/src/RestaurantService.Api/Migrations/`) and then seeds demo data.
- **Legacy local DBs (created before migrations using `EnsureCreated`)** will throw `42P07: relation "..." already exists` because the `__EFMigrationsHistory` table is missing. Reset the old DB and restart: `docker compose down -v; docker compose up -d`.
- When modifying entities/`AppDbContext`, create a new migration (requires `dotnet tool install --global dotnet-ef`):
  ```powershell
  cd backend/src/RestaurantService.Api
  dotnet ef migrations add <MigrationName>
  ```

### Step 3: Run the Frontend React SPA
```powershell
cd frontend
Copy-Item .env.example .env -ErrorAction SilentlyContinue
npm install
npm run dev
```
- Open the Web App: `http://localhost:5173`

## 3. Demo Accounts for All 6 Roles (Shared Password: `Demo@123`)

| Role | Username | Password | Primary Screens |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `Demo@123` | Full system access, User Management & Audit Log |
| **RestaurantManager** | `manager` | `Demo@123` | Dashboard Reports, Menu, Approve cancelling preparing items, **Authorised Bill Reopen** |
| **Host** | `host` | `Demo@123` | Floor Plan, Create & Check-in Reservations (120-minute overlap validation) |
| **Waiter** | `waiter` | `Demo@123` | Open Tables (90-minute walk-in block), POS Ordering, Send to Kitchen, Mark `Served` |
| **KitchenStaff** | `kitchen` | `Demo@123` | Kitchen Display (KDS): `Queued -> Preparing -> Ready`, Toggle item availability |
| **Cashier** | `cashier` | `Demo@123` | Create Bills, Apply Discounts, Collect Payment & Close Table (`403` locked when `Paid`), XML Export/Import |

## 3b. Cloud Deployment
Backend (Render + Neon) and Frontend (Vercel): see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Sign in using the 6 demo accounts in Section 3. Render's free tier spins down when idle; the first request after inactivity may take around 50 seconds.

| Component | URL |
| :--- | :--- |
| Frontend (Vercel) | https://ssi10-restaurant-frontend.vercel.app |
| Backend API (Render) | https://ssi10-restaurant-api.onrender.com |
| Swagger | https://ssi10-restaurant-api.onrender.com/swagger |
| Health check | https://ssi10-restaurant-api.onrender.com/api/health |

## 4. 4-Member Team Allocation (7 Days)
- **BE1:** DB/Docker/Render deployment infrastructure, JWT Auth with 6 Roles, Dining Areas & Tables, Reservations (Time Rule), Menu CRUD.
- **BE2:** Order -> KitchenTicket -> StatusHistory workflow, Billing/Discount/Payment/Reopen, XML/XSD Import-Export, Dashboard Aggregation & Seed Data.
- **FE1:** React/Auth Guard scaffolding, Screen 1 (Tables & Reservations), Screen 2 (POS Ordering), Screen 3 (Kitchen Display KDS).
- **FE2:** Screen 4 (Cashier Billing & Reopen Modal), Screen 5 (Menu & XML Center), Screen 6 (Dashboard KPIs, Charts, Drill-down, Export), `AI-Usage` Governance & Documentation.
