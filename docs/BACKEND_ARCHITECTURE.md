# CYBERSHIELD AI 2.0 — Backend Architecture & API Integration (Phase 9)

## Overview

Phase 9 introduces a clean, modular FastAPI backend under `backend/app/` and a centralized typed frontend API client under `src/services/api/`.

No database persistence, authentication, packet capture, ML inference, or WebSocket streaming has been implemented prematurely — those remain honestly marked `not_connected` for Phases 10–13.

## Structure

```text
backend/
  app/
    main.py                     # App factory, middleware, lifespan, router mounting
    core/
      config.py                 # Pydantic Settings + production safety validators
      exceptions.py             # Uniform ApiErrorResponse JSON exception handlers
      logging.py                # Structured logger (no secret/body logging)
      security.py               # Security headers, rate limiter, upload metadata validator
    schemas/
      common.py                 # ApiErrorDetail, ApiErrorResponse
      health.py                 # ComponentStatus, HealthResponse, ReadinessResponse
      contracts.py              # Flow/Detection/Incident/IOC/Upload Pydantic v2 contracts
    services/
      health_service.py         # Honest health & readiness evaluation
    api/v1/
      router.py                 # Central /api/v1 router
      endpoints/
        health.py               # GET /health, GET /health/ready
        meta.py                 # GET /meta/contracts
        uploads.py              # POST /uploads/validate
  tests/
    test_api.py                 # Pytest suite (startup, config, CORS, errors, rate limit, uploads)
  requirements.txt
  .env.example
  README.md
```

## Implemented Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | FastAPI process health only (`status: "ok"`) |
| `GET` | `/api/v1/health/ready` | Honest dependency readiness (`platform_ready: false`) |
| `GET` | `/api/v1/meta/contracts` | API version, flags (`persistence_connected: false`, `auth_enabled: false`), roadmap |
| `POST` | `/api/v1/uploads/validate` | Safe upload metadata validation (no filesystem write) |

## Frontend API Client (`src/services/api/`)

- `config.ts` — Reads `VITE_API_BASE_URL` (default `http://localhost:8000/api/v1`).
- `errors.ts` — Typed `ApiClientError` (`NETWORK_ERROR`, `TIMEOUT`, `HTTP_ERROR`, `INVALID_JSON`).
- `client.ts` — Centralized `apiRequest<T>()` with timeout, cancellation, and strict JSON error handling.
- `health.ts` — `fetchBackendHealth()`, `fetchBackendReadiness()`, `fetchApiContractsMeta()`.
- Integrated into `MissionControlProvider` so `GlobalEventStrip` displays honest live reachability (`BACKEND: HEALTHY` only when FastAPI actually responds `status: "ok"`, otherwise `BACKEND: UNAVAILABLE`), while keeping `DEMO` and `TELEMETRY: NO SOURCE` explicit.
