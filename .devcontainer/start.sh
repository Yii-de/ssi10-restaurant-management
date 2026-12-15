#!/usr/bin/env bash
# Starts PostgreSQL (docker compose), the API on :5000 and the Vite dev server on :5173.
# The browser only talks to :5173: Vite proxies /api to the API, so no CORS or public port is needed.
set -euo pipefail
cd "$(dirname "$0")/.."
LOG=/tmp/ssi10
mkdir -p "$LOG"

docker compose up -d postgres
until docker exec ssi10-postgres pg_isready -U ssi_user -d restaurant_ssi10 >/dev/null 2>&1; do sleep 2; done

if ! curl -fs http://localhost:5000/api/health >/dev/null 2>&1; then
  ASPNETCORE_ENVIRONMENT=Development AUTO_MIGRATE=true ASPNETCORE_URLS=http://0.0.0.0:5000 \
    setsid nohup dotnet run --project backend/src/RestaurantService.Api -c Release --no-launch-profile \
    >"$LOG/api.log" 2>&1 < /dev/null &
fi

if ! curl -fs http://localhost:5173 >/dev/null 2>&1; then
  cd frontend
  VITE_API_BASE_URL=/api setsid nohup npm run dev -- --host 0.0.0.0 --port 5173 --strictPort \
    >"$LOG/web.log" 2>&1 < /dev/null &
fi

echo "SSI-10 is starting. Logs: $LOG/api.log and $LOG/web.log (the API needs about a minute to build the first time)."
