# CYBERSHIELD AI 2.0 — Security Review (Phase 16)

**Date:** 2026-12-25  
**Scope:** Evidence-based security audit of authentication, RBAC, API, ingestion, WebSockets, ML artifacts, exports, secrets, and dependencies.

---

## 1. Summary of Findings by Severity

| Severity | Count | Status | Summary |
|---|---|---|---|
| **Critical (App Code)** | 0 | — | No critical vulnerabilities found in CYBERSHIELD AI 2.0 application code. |
| **High (App Code)** | 0 | — | Prior cross-user dedup `409` leak (Ph 11) and missing CORS on `429` (Ph 14) remain fixed and regression-tested. |
| **Medium (Dependencies — Dev/Build)** | 4 critical / 18 high / 8 moderate `npm audit` entries | Open (Track for upgrade window) | Transitive/direct dev & build packages flagged by `npm audit` (see Section 5). Avoided blind major-version breaking upgrades in Phase 16. |
| **Low / Informational** | 3 | Documented | Single-worker WS/rate-limiter; app-layer append-only audit logs (not WORM); Starlette/Alembic deprecation warnings. |

## 2. Security Controls Inspected & Verified

- **Authentication & Sessions (`backend/app/core/auth.py`):** Argon2id password hashing (`argon2-cffi`), 256-bit opaque session tokens stored as SHA-256 hashes, `HttpOnly` + `SameSite=lax` cookie (`Secure=true` enforced in production), CSRF header (`X-CSRF-Token`) verified via `hmac.compare_digest` (automatic propagation fixed in Phase 14), session revocation on logout, login rate limiting.
- **RBAC (`backend/app/core/rbac.py`):** Enforced server-side across all 4 canonical roles (`super_admin`, `security_admin`, `security_analyst`, `read_only_analyst`). Tested `401` (unauthenticated) and `403` (unauthorized) across operations, ingestion, ML, telemetry, alerts, reports, and CSV/PDF exports. Self-approval denied (`403 SELF_APPROVAL_DENIED`, except `super_admin`).
- **API & Middleware (`backend/app/main.py`):** Parameterized SQLAlchemy queries (no raw string SQL interpolation), Pydantic v2 validation, uniform error envelopes (no stack traces), `CORSMiddleware` registered outermost so allowed-origin `429` responses retain CORS headers, security headers middleware.
- **File Ingestion (`backend/app/ingestion/`):** Bounded upload sizes, extension & content validation, pure-Python parsers (no shell execution), per-uploader deduplication (`UNIQUE(uploaded_by, sha256_checksum)`), no packet payloads stored.
- **WebSocket Telemetry (`backend/app/telemetry/`):** Sensor tokens hashed with SHA-256 & verified via `hmac.compare_digest` in headers only (never query strings), browser WS validates Origin + `cs_session` cookie + `telemetry:read`, bounded connection counts & message size (`32768` bytes), duplicate suppression window, sensor revocation terminates reconnects.
- **ML Artifacts (`backend/app/ml/`):** Strict path containment inside gitignored `backend/ml_artifacts/`, SHA-256 checksum verification before `joblib.load()`, explicit `ml:model:activate` admin permission.
- **Exports (`backend/app/reporting/`):** CSV formula-injection neutralization (`'` prefix for `=`, `+`, `-`, `@`, `\t`, `\r`; preserves numeric negatives), ReportLab HTML escaping for PDF paragraphs, safe filename sanitization, owner/admin scoping verified across User A, User B, and Admin.

## 3. Secret Scan Results

- Pattern scan across `backend/app/**/*.py`, `src/**/*.ts`, and `src/**/*.tsx` for AWS keys, private keys, API keys, GitHub tokens, and hardcoded database credentials: **`NO_HARDCODED_SECRETS_FOUND`**.
- `.env` files are excluded from source control and backups.

## 4. Audit Log Protection Boundary

- `audit_logs` is append-only at the application API layer (`GET /api/v1/audit` only; no `PUT`/`PATCH`/`DELETE` endpoints) and strips sensitive keys (`password`, `token`, `csrf_token`, `secret`, `api_key`, `authorization`, `cookie`).
- **Protection Boundary:** A direct PostgreSQL superuser could alter rows. Production compliance deployments should ship logs to external immutable WORM/SIEM storage (Phase 17+).

## 5. Dependency Audit (`npm audit`) & Safe Remediation (Phase 16 Closure)

### Before → After Safe Non-Breaking `npm audit fix` (NO `--force`)

| Scope | Before | After | Key Remediations |
|---|---|---|---|
| **Production (`--omit=dev`)** | `1` critical, `12` high, `2` moderate (`15` total) | **`0` critical, `0` high**, `3` moderate (`3` total) | Patched `cross-spawn` (critical), `react-router-dom@7.18.8` (`GHSA-x8j4-g9rr-8j87` / `CVE-2026-139998`), `zod@4.6.7` (`GHSA-mrhx-c7xc-m3w5` / `CVE-2023-54404`), `postcss`, `lodash`, `nanoid`, `picomatch`, `source-map-js`, `brace-expansion`, `@remix-run/router` |
| **Full (incl. dev/test)** | `4` critical, `18` high, `8` moderate (`30` total) | `3` critical, `2` high, `13` moderate (`18` total) | All remaining critical/high entries are **test-only** (`vitest`/`tinypool`, `jsdom`/`parse5`) |

### Remediated Production Advisories (Phase 16 Final Remediation)

- **`react-router-dom@7.18.8` (`GHSA-x8j4-g9rr-8j87` / `CVE-2026-139998`, plus `GHSA-wrjc-x8rr-h8h6`, `GHSA-337j-9hxr-rhxg`, `GHSA-7m2v-44vx-v55w`):** **FIXED**. Upgraded cleanly from `^6.30.1` to `7.18.8`. Added regression test `src/test/routerSecurity.test.tsx` verifying crafted 2,500-char path with 500 trailing slashes completes in `57 ms`.
- **`zod@4.6.7` (`GHSA-mrhx-c7xc-m3w5` / `CVE-2023-54404`):** **FIXED**. Source scan confirmed zero `zod` / `z.array()` imports in `src/`; upgraded cleanly from `^3.25.76` to `4.6.7`.

### Remaining Advisories Requiring Breaking Major Upgrades (Build / Test Only — Not Shipped in Runtime)

| Package | Severity | Exposure | GHSAs | Mitigation / Plan |
|---|---|---|---|---|
| `glob` / `minimatch` / `sucrase` | Moderate | Build-time transitive (`tailwindcss`) | `GHSA-3g3m-2fjr-6pw4`, `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | Only `3` moderate entries remain in `npm audit --omit=dev`; not executed at browser runtime. |
### Exact Remaining Full-Tree Critical & High Advisories (All Dev / Build / Test Only — `0` Shipped in Production Runtime)

| Package & Version | Severity | Direct / Transitive & Path | Exposure | Exact GHSA IDs | Fix Available | Mitigation / Reason Accepted |
|---|---|---|---|---|---|---|
| `vite@5.4.21` | Critical | Direct (`devDependencies`) | Dev server / build tool (NOT shipped in `dist/`) | `GHSA-4w7w-66w2-5vf9`, `GHSA-v6wh-96g9-6wx3`, `GHSA-698v-4r3x-3vcv`, `GHSA-r825-w8mm-5pxw`, `GHSA-587h-7wmj-h5pm`, `GHSA-9jrq-w75r-8gcw`, `GHSA-rq7h-c2jc-7f22`, `GHSA-fx2h-pf6j-xcff`, `GHSA-p4f5-76q4-ffq7` | `vite@8.4.6` (major breaking) | Local dev server only; production serves static `dist/` behind ASGI/reverse proxy. |
| `vitest@3.2.7` | Critical | Direct (`devDependencies`) | Test runner only | `GHSA-82fw-gwwq-j7x9` | `vitest@5.1.2` (major breaking) | Never executes in build or production runtime. |
| `tinypool@1.1.1` | Critical | Transitive (`vitest@3.2.7 → tinypool@1.1.1`) | Test runner only | `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` | `vitest@5.1.2` (major breaking) | Never executes in build or production runtime. |
| `jsdom@20.0.3` | High | Direct (`devDependencies`) & via `vitest@3.2.7` | Test runner only | Via `parse5` (`GHSA-wp8c-jm64-5g84`) | `jsdom@29.1.1` (major breaking) | Never executes in build or production runtime. |
| `parse5@7.3.0` | High | Transitive (`jsdom@20.0.3 → parse5@7.3.0`) | Test runner only | `GHSA-wp8c-jm64-5g84` | `jsdom@29.1.1` (major breaking) | Never executes in build or production runtime. |

## 5b. Last Dependency Exposure Check (Phase 16 — `vite.config.ts` Hardened)

### 1. Vite `5.4.21` Dev-Server Exposure — **REAL FINDING FIXED**
- **Before:** `vite.config.ts` specified `server.host: "::"`, binding the Vite `5.4.21` dev server to **all network interfaces** (directly triggering network-exposure advisory `GHSA-p4f5-76q4-ffq7` and exposing Windows path advisories such as `GHSA-fx2h-pf6j-xcff` to LAN callers).
- **Fix Applied:** Changed `server.host` from `"::"` to **`"127.0.0.1"`** (loopback only).
- **CI Check:** No `.github/` workflow directory exists in the repository; Vite dev server does not run in CI.
- **Linux-only / Non-Windows advisories:** `GHSA-rq7h-c2jc-7f22` applies specifically to non-Windows path matching. On this Windows host (`Windows NT 10.0.26300.0`), binding to `127.0.0.1` eliminates LAN exposure for Windows advisories (`GHSA-fx2h-pf6j-xcff`, `GHSA-v6wh-96g9-6wx3`, `GHSA-698v-4r3x-3vcv`, `GHSA-587h-7wmj-h5pm`, `GHSA-p4f5-76q4-ffq7`). Production serves static `dist/` only — Vite does not run in production.

### 2. Three Production-Audit Moderate Findings (`glob`, `minimatch`, `sucrase`)
Exact dependency chain verified via `npm explain`:
```text
tailwindcss-animate@1.0.7  (dependencies)
  └── peer tailwindcss@3.4.17  (devDependencies)
        └── sucrase@3.35.0
              └── glob@10.5.0
                    └── minimatch@9.0.9
```
- **Why in `npm audit --omit=dev`:** `tailwindcss-animate` sits in `dependencies` and declares `tailwindcss` as a peer dependency.
- **Production Runtime Reachability:** **NOT reachable** at browser runtime or in the Python FastAPI backend. None of `glob`, `minimatch`, or `sucrase` are bundled into `dist/`.
- **Compatible Fix:** None without breaking `tailwindcss@3.x` major upgrade (v4). Accepted as build-time moderate residual risk.

## 6. Residual Risks

- Single-worker in-memory rate limiter and WebSocket connection manager do not share state across multiple worker processes (Phase 17: Redis recommended).
- `joblib` deserialization relies on checksum verification and restricted admin-only artifact directory access.
- Windows Application Control blocks `sklearn.svm._liblinear` DLL on this host; pure-NumPy Isolation Forest remains active and documented.
