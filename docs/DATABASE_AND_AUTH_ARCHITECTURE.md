# CYBERSHIELD AI 2.0 — Database, Auth, RBAC & Audit Architecture (Phase 10)

## 1. PostgreSQL & Alembic Setup

- **ORM:** SQLAlchemy 2.0 declarative models (`backend/app/db/models.py`)
- **Migrations:** Alembic (`backend/alembic.ini`, `backend/alembic/versions/0001_phase10_initial_schema.py`)
- **Driver:** `psycopg` v3 (`postgresql+psycopg://user:password@127.0.0.1:5432/cybershield`)
- **Local PostgreSQL Detected:** `postgresql-x64-17` and `postgresql-x64-18` services are running on Windows (`C:\Program Files\PostgreSQL\{14,17,18}`). `DATABASE_URL` is intentionally not hardcoded in source code; copy `backend/.env.example` to `backend/.env` and set your PostgreSQL credentials.

### Windows Setup Commands (PowerShell)

```powershell
cd backend
Copy-Item .env.example .env
# Edit .env and set DATABASE_URL=postgresql+psycopg://<user>:<password>@127.0.0.1:5432/cybershield
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.cli.provision_admin
```

## 2. Entity Relationship Overview

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o{ USER_SESSIONS : owns
    USERS ||--o| USER_PREFERENCES : configures
    USERS ||--o{ INCIDENTS : creates
    INCIDENTS ||--o{ INCIDENT_ACTIVITIES : logs
    INCIDENTS ||--o{ ACTION_APPROVAL_REQUESTS : references
    USERS ||--o{ EVIDENCE_ITEMS : collects
    USERS ||--o{ ALERT_TRIAGE : updates
    USERS ||--o{ PLAYBOOK_SESSIONS : starts
    USERS ||--o{ AUDIT_LOGS : triggers
```

## 3. Authentication & Session Security

- **Password Hashing:** Argon2id (`argon2-cffi`). Plaintext passwords are never stored, logged, or returned.
- **Session Model:** Opaque 256-bit random session token delivered via `HttpOnly` cookie (`cs_session`, `SameSite=lax`, `Secure=true` enforced in production). Only the SHA-256 hash of the token is stored in `user_sessions`.
- **CSRF Protection:** State-changing cookie-authenticated requests (`POST`, `PUT`, `PATCH`, `DELETE`) require matching `X-CSRF-Token` header verified with `hmac.compare_digest`.
- **Rate Limiting:** Per-IP sliding-window limit on `/api/v1/auth/login` (`LOGIN_RATE_LIMIT_PER_MINUTE`).
- **First Admin Provisioning:** Explicit CLI (`python -m app.cli.provision_admin`) reading env vars or interactive `getpass`. No default production passwords or startup seeding.

## 4. RBAC Permission Matrix

| Permission | `super_admin` | `security_admin` | `security_analyst` | `read_only_analyst` |
|---|---|---|---|---|
| `users:manage` | Yes | No | No | No |
| `audit:read` | Yes | Yes | No | No |
| `approvals:review` | Yes | Yes | No | No |
| `approvals:submit` | Yes | Yes | Yes | No |
| `incidents:write` | Yes | Yes | Yes | No |
| `evidence:write` | Yes | Yes | Yes | No |
| `alerts:triage` | Yes | Yes | Yes | No |
| `playbooks:write` | Yes | Yes | Yes | No |
| `incidents/evidence/alerts/approvals/playbooks:read` | Yes | Yes | Yes | Yes |
| `preferences:write` | Yes | Yes | Yes | Yes |

## 5. Persistent Audit Logging

- Append-only `audit_logs` table populated via `record_audit_event()`.
- Sensitive keys (`password`, `token`, `csrf_token`, `secret`, `api_key`, `authorization`, `cookie`) are stripped automatically before JSON serialization.
- Only `GET /api/v1/audit` is exposed (requiring `audit:read`). No `PUT`, `PATCH`, or `DELETE` endpoints exist.
- Note: A direct PostgreSQL superuser could still alter rows; external WORM/SIEM shipping is recommended for tamper-proof compliance in production.

## 6. Deferred Work

- Phase 11: Network data ingestion parsers (CSV, Zeek, Suricata EVE JSON, offline PCAP).
- Phase 12: Genuine scikit-learn ML training & evaluation pipeline.
- Phase 13: Real-time authorized WebSocket telemetry.


## 7. Real PostgreSQL Verification Results (2026-12-25)

- **PostgreSQL Server:** `PostgreSQL 17.10 on x86_64-windows, compiled by msvc-19.44.35227, 64-bit` on `127.0.0.1:5432`
- **Dedicated Role:** `cybershield_app` (non-superuser owner)
- **Databases:** `cybershield_ai` (development) and `cybershield_ai_test` (disposable integration test database)
- **Alembic Revision:** `0001_phase10_initial` (verified `upgrade head` on both databases and `downgrade base` → `upgrade head` roundtrip on `cybershield_ai_test`)
- **Schema Verified:** All 11 application tables + `alembic_version` with expected primary keys, foreign keys, unique constraints, and indexes; 4 canonical roles seeded (`read_only_analyst`, `security_admin`, `security_analyst`, `super_admin`).
- **Administrator Provisioning:** Initial `super_admin` provisioned via `python -m app.cli.provision_admin` using non-echoing `getpass` input (1 user, 1 `user.provisioned` audit log row).
- **Integration Test Suite:** `backend/tests/test_postgres_integration.py` PASSED against live `cybershield_ai_test` covering transaction rollback, readiness honesty, Argon2id/HttpOnly session/CSRF/logout/revocation, RBAC across all 4 roles, incident/evidence/triage/playbook/approval/preference persistence, duplicate evidence `409`, and append-only audit logs with zero secret leakage.
- **Full Backend Pytest:** **17/17 passed** in `4.65s`.
