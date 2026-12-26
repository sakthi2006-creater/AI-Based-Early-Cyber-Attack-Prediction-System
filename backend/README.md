# CYBERSHIELD AI 2.0 — FastAPI Backend (Phase 9)

Modular Python FastAPI backend foundation providing versioned API routing, Pydantic v2 contract schemas, environment-driven configuration, CORS restrictions, baseline security headers, in-memory rate limiting, upload metadata validation, and honest health/readiness reporting.

## Windows Setup (PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

## Start Backend (Development)

```powershell
.\.venv\Scripts\uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- **API Base URL:** `http://localhost:8000/api/v1`
- **Health Check:** `http://localhost:8000/api/v1/health`
- **Readiness Check:** `http://localhost:8000/api/v1/health/ready`
- **OpenAPI Docs:** `http://localhost:8000/docs`

## Run Backend Tests

```powershell
.\.venv\Scripts\pytest -v
```

## Implemented Scope vs. Deferred Phases

- **Implemented (Phase 9):** App factory, config validation, logging, security headers, CORS, rate limiting, uniform JSON errors, `/api/v1/health`, `/api/v1/health/ready`, `/api/v1/meta/contracts`, `/api/v1/uploads/validate`.
- **Not Yet Connected:** PostgreSQL persistence & authentication/RBAC (Phase 10), ingestion parsers (Phase 11), trained ML models (Phase 12), WebSocket telemetry (Phase 13).
