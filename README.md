<div align="center">

<img src="docs/assets/readme/cybershield-hero.svg" alt="CYBERSHIELD AI 2.0 — 3D Isometric Cyber Defense Platform" width="100%" />

# CYBERSHIELD AI 2.0

**Enterprise-oriented AI-assisted Cyber Defense & Security Operations Platform**

[![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript-4E79FF?style=flat-square&logo=react&logoColor=white)](#08-technology-stack--tool-selection)
[![Backend](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python-55C6A1?style=flat-square&logo=fastapi&logoColor=white)](#08-technology-stack--tool-selection)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%2017-E8B45B?style=flat-square&logo=postgresql&logoColor=white)](#08-technology-stack--tool-selection)
[![Status](https://img.shields.io/badge/Status-Local%20QA%20Verified%20%7C%20Pre--Deploy-F05C6C?style=flat-square)](#16-known-limitations)

[Overview](#02-project-overview) · [Architecture](#06-system-architecture) · [Data Flow](#07-data-flow-architecture) · [Tech Stack](#08-technology-stack--tool-selection) · [Security](#10-security-architecture) · [Setup](#13-installation-and-setup) · [Testing](#15-testing-and-quality-assurance)

</div>

---

## 02. Project Overview

**CYBERSHIELD AI 2.0** is a full-stack **Network Threat Detection and Security Operations (SOC) Platform** engineered to help security analysts ingest network telemetry, screen suspicious flows using explainable rules and ML anomaly detection, correlate evidence into incident cases, review response actions through human-in-the-loop approvals, and generate timezone-aware security reports.

- **Who it is for:** Security analysts, SOC engineers, cybersecurity researchers, and defensive engineering teams.
- **Honest design principle:** The platform strictly separates **live WebSocket telemetry**, **PostgreSQL-persisted imports**, and **deterministic demo/session fixtures**. Untrained models never display fabricated accuracy scores, and approval workflows never execute unapproved network actions.

## 03. The Problem We Solve

| Operational Challenge | How CYBERSHIELD AI 2.0 Addresses It |
|---|---|
| Fragmented network telemetry | Unified ingestion parsers for CSV, Zeek, Suricata EVE, and offline PCAP/PCAPNG files |
| Opaque threat alerts | Deterministic rule-based baseline (`RB-PORT-001`, `RB-EGR-004`, `RB-SSH-006`, `RB-LAT-005`) with reason codes alongside an Isolation Forest pipeline |
| Disconnected investigation tools | Linked flows, alerts, IP relationship graph, chronological timeline, and evidence dossiers |
| Unsafe automated response | Guided human playbooks and explicit human-in-the-loop approval gates with append-only audit logs |
| Weak reporting & accountability | PostgreSQL-backed timezone-aware analytics with downloadable CSV/PDF reports and RBAC |

## 04. Key Features

> Features are labeled accurately based on repository verification.

### Implemented & Verified
- **Five-Zone Enterprise SOC UI (24 Registered Pages):** Responsive dark Midnight Navy command interface (`01 WATCH`, `02 DETECT`, `03 TRACE`, `04 RESPOND`, `05 INSIGHTS`, plus `Administration` and `Login`).
- **Network Ingestion & Normalization (`Phase 11`):** Offline parsing for CSV, Zeek, Suricata EVE, and PCAP/PCAPNG with validation and per-uploader SHA-256 deduplication in PostgreSQL.
- **Real-Time WebSocket Telemetry Hub (`Phase 13`):** Authenticated sensor registration (hashed tokens), heartbeats, duplicate suppression, sensor revocation, and centralized browser `TelemetryProvider`.
- **ML Engine Foundation (`Phase 12`):** Reproducible feature pipeline, dataset service, Isolation Forest training/inference API, and artifact registry (`joblib`).
- **Operational Pipeline (`Phase 14`):** End-to-end persistence connecting flows, detections, alerts, incidents, evidence, playbooks, approvals, and audit entries.
- **Security Reporting & Analytics (`Phase 15`):** Timezone-aware PostgreSQL aggregations with CSV and PDF report exporters.
- **Authentication, RBAC & Audit (`Phase 10 & 16`):** Argon2id hashing, HttpOnly session cookies, CSRF validation, backend-enforced RBAC, rate limiting, and append-only `audit_logs`.

### Not Yet Production-Deployed / Pending
- Physical Zeek/Suricata sensor deployment connected in production.
- Large verified, labeled dataset for supervised classification accuracy/F1 benchmarks.
- Production TLS/hosting deployment (`Phase 17`).

## 05. Platform Module Showcase

| Zone | Pages | Core Responsibilities |
|---|---|---|
| **01 WATCH** | Command Overview, Live Network, Network Topology, Traffic Streams | 2.5D interactive zone topology, global network visualization, flow streaming, offline CSV/Zeek/Suricata/PCAP upload |
| **02 DETECT** | AI Threat Detection, Anomaly Queue, Attack Classification, ML Laboratory | Rule-based baseline screening, triage queue, evidence matrix with donut inspector, ML schema & model registry |
| **03 TRACE** | Traffic Explorer, IP Investigation, Attack Timeline, Evidence Center | Forensic search/sort/export, SVG peer relationship graph, horizontal event ribbon, session & PostgreSQL evidence dossiers |
| **04 RESPOND** | Incident Cases, Response Playbooks, Action Approval, Alert Center | Case lifecycle management, human-guided checklists, approval-only workflow gates, detection-derived alert triage |
| **05 INSIGHTS** | Threat Intelligence, Security Reports, Model Performance, Analytics | Local IOC registry, CSV/JSON/PDF report studio, honest ML readiness metrics, asymmetric Recharts analytics |
| **ADMIN & AUTH** | User Profile, System Settings, Audit Logs, Login Portal | Local session preferences, read-only config status, append-only audit stream, orbital shield sign-in portal |

## 06. System Architecture

<p align="center">
  <img src="docs/assets/readme/cybershield-architecture.svg" alt="CYBERSHIELD AI 2.0 System Architecture" width="100%" />
</p>

- **Frontend (`src/`):** React 18 SPA served via Vite on `127.0.0.1:8080`, organized around centralized `AuthProvider`, `TelemetryProvider`, `MissionControlProvider`, and `NetworkSessionProvider`.
- **Backend (`backend/app/`):** FastAPI REST API (`/api/v1`) and WebSocket telemetry hub (`alerts`, `audit`, `auth`, `health`, `ingestion`, `meta`, `ml`, `operations`, `reports`, `telemetry`, `uploads`).
- **Persistence (`backend/alembic/`):** PostgreSQL 17 managed via SQLAlchemy 2.0 ORM and 6 Alembic migrations (`0001_phase10_initial_schema` → `0006_phase14_alert_correlation`).

## 07. Data Flow Architecture

<p align="center">
  <img src="docs/assets/readme/cybershield-dataflow.svg" alt="CYBERSHIELD AI 2.0 Data Flow Pipeline" width="100%" />
</p>

```mermaid
flowchart LR
  A["CSV / Zeek / Suricata / PCAP / WS Sensor"] --> B["Ingestion & Validation"]
  B --> C["Normalize & SHA-256 Dedup"]
  C --> D["PostgreSQL 17"]
  C --> E["Feature Extraction"]
  E --> F["Rule Baseline / Isolation Forest"]
  F --> G["Alerts & Correlation"]
  G --> H["TRACE Investigation"]
  H --> I["RESPOND Cases & Human Approval"]
  I --> J["Reports & Append-Only Audit Logs"]
```

## 08. Technology Stack & Tool Selection

<p align="center">
  <img src="docs/assets/readme/cybershield-tech-stack.svg" alt="CYBERSHIELD AI 2.0 Verified Technology Stack" width="100%" />
</p>

### Tool Selection Matrix

| Engineering Layer | Selected Tool | Purpose | Why It Is Used |
|---|---|---|---|
| **Frontend** | React 18, TypeScript 5.8, Vite 5 | Component-based SPA & bundler | Strong typing, fast HMR, optimized production chunking |
| **UI & Styling** | Tailwind CSS 3, shadcn/ui, Radix UI, Lucide | Accessible design system | Consistent dark SOC theme with WAI-ARIA primitives |
| **Visualization & Motion** | Recharts 2, Framer Motion 12 | Charts & controlled motion | Responsive SVG analytics with `prefers-reduced-motion` support |
| **Routing & Validation** | React Router 7, Zod 4 | Client routing & schema checks | Patched v7 routing and runtime input validation |
| **Backend API** | Python, FastAPI, Uvicorn | Async REST & WebSocket server | High-performance API with OpenAPI schema & Pydantic validation |
| **Config & Auth** | Pydantic v2, pydantic-settings, Argon2id | Settings & password hashing | Environment-driven strict validation and memory-hard hashing |
| **Database & ORM** | PostgreSQL 17, SQLAlchemy 2, Psycopg 3, Alembic | Persistence & migrations | Relational integrity, typed queries, reproducible schema revisions |
| **AI / ML** | scikit-learn, NumPy, Pandas, Joblib | Feature pipeline & Isolation Forest | Reproducible tabular anomaly modeling & artifact serialization |
| **Network Analysis** | Custom CSV, Zeek, Suricata EVE, PCAP/PCAPNG parsers | Offline ingestion | Format-aware validation, normalization & per-user deduplication |
| **QA & Tooling** | Vitest, Testing Library, Pytest, Playwright, ESLint, `tsc` | Testing & static verification | Unit, API, PostgreSQL integration & multi-viewport browser QA |

## 09. Detection and Investigation Workflow

1. **Ingest:** Analyst uploads a CSV/Zeek/Suricata/PCAP artifact (or connects an authorized WebSocket sensor).
2. **Screen:** Normalized flows pass through deterministic baseline rules and, when an eligible model artifact is active, the Isolation Forest inference service.
3. **Triage:** Flagged detections appear in **Anomaly Queue** and **Alert Center** with severity and explainable reason codes.
4. **Trace:** Analyst pivots seamlessly into **Traffic Explorer**, **IP Investigation** (observed peer graph), **Attack Timeline**, and **Evidence Center**.
5. **Respond:** Analyst promotes correlated alerts into **Incident Cases**, tracks a guided **Response Playbook**, and submits proposed actions to **Action Approval** (workflow record only).
6. **Report & Audit:** Results are aggregated in **Analytics / Security Reports** (CSV/PDF) and recorded in append-only **Audit Logs**.

## 10. Security Architecture

- **Password Hashing:** `argon2-cffi` (Argon2id) with zero embedded default credentials.
- **Session & CSRF Protection:** HttpOnly session cookies (`cs_session`) with server-side CSRF validation for mutations; `SESSION_COOKIE_SECURE=true` enforced when `APP_ENV=production`.
- **Server-Side RBAC:** Enforced across canonical roles (`super_admin`, `security_admin`, `security_analyst`, `viewer`).
- **Rate Limiting:** Per-client sliding 60-second windows for general API and login endpoints.
- **Per-User Deduplication:** Ingestion checksums scoped per uploader to prevent cross-user metadata disclosure.
- **Append-Only Audit Logging:** Automatic stripping of sensitive keys (`password`, `token`, `csrf_token`, `secret`, `api_key`, `authorization`, `cookie`).

## 11. Project Interface Preview

> Verified Playwright screenshots (`1536×1024` desktop and `390×844` mobile) were captured locally during QA across all 24 pages with **0 page errors** and **0 horizontal overflows**. They are currently excluded from Git via `.gitignore` (`ui_all_pages/`, `ui_pages/`, `ui_reference/`). Once curated into a tracked `docs/assets/screenshots/` directory, the gallery previews will be linked here.

## 12. Repository Directory Overview

```text
cybershield-ai-2/
├── src/                        # React 18 + TypeScript + Vite frontend
│   ├── app/                    # Routes & centralized context providers
│   ├── components/             # Layout shell, topology, traffic, detection, trace, respond, insights, auth, ui
│   ├── pages/                  # 24 registered pages across WATCH, DETECT, TRACE, RESPOND, INSIGHTS, ADMIN, AUTH
│   ├── services/               # Typed API clients, telemetry WS client, CSV parser, rule engine
│   └── test/                   # Vitest + Testing Library test suite (14 files)
├── backend/                    # FastAPI + SQLAlchemy + PostgreSQL 17 backend
│   ├── alembic/versions/       # 6 sequential schema migrations (0001–0006)
│   ├── app/api/v1/endpoints/   # 11 modular REST & WebSocket endpoint groups
│   ├── app/core/               # Config, auth, RBAC, security, exceptions, logging
│   ├── app/ingestion/          # CSV, Zeek, Suricata EVE, PCAP/PCAPNG parsers & registry
│   ├── app/ml/                 # Dataset service, features, Isolation Forest, trainer, inference
│   ├── app/reporting/          # Timezone-aware aggregation, CSV & PDF exporters
│   ├── app/telemetry/          # Bounded WebSocket manager, sensor auth, rule evaluator
│   └── tests/                  # Pytest suite (33 tests)
├── docs/                       # Architecture, audit, security, QA, performance & README SVG assets
├── .env.example                # Frontend environment variable template
├── backend/.env.example        # Backend environment variable template
├── package.json                # Root frontend manifest (cybershield-ai-2)
└── backend/requirements.txt    # Python backend dependencies
```

## 13. Installation and Setup

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.11+
- **PostgreSQL** 17 (optional for Demo Mode; required for persistence, auth, ingestion, and reporting)

### Frontend Setup
```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```
Serves on `http://127.0.0.1:8080` (localhost-only binding).

### Backend Setup & Migrations
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit backend/.env and set DATABASE_URL using your local PostgreSQL credentials
alembic upgrade head
python -m app.cli.provision_admin
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

## 14. Environment Variables

<details>
<summary><strong>Click to view verified environment variable reference</strong></summary>

| Variable | Scope | Purpose | Required |
|---|---|---|---|
| `VITE_API_BASE_URL` | Frontend | Base URL for FastAPI REST API (`http://localhost:8000/api/v1`) | Optional |
| `APP_ENV` | Backend | Environment mode (`development`, `test`, `production`) | Optional |
| `DEBUG` | Backend | Debug flag (must be `false` in production) | Optional |
| `ALLOWED_ORIGINS` | Backend | Comma-separated CORS origins (no `*` in production) | Yes (prod) |
| `DATABASE_URL` | Backend | PostgreSQL connection URL (`postgresql+psycopg://...`) | Yes (DB mode) |
| `RATE_LIMIT_REQUESTS_PER_MINUTE` | Backend | General API rate limit per client IP | Optional |
| `LOGIN_RATE_LIMIT_PER_MINUTE` | Backend | Login endpoint rate limit per client IP | Optional |
| `SESSION_COOKIE_NAME` | Backend | Session cookie name (`cs_session`) | Optional |
| `SESSION_TTL_MINUTES` | Backend | Session lifetime in minutes (`480`) | Optional |
| `SESSION_COOKIE_SECURE` | Backend | Secure cookie flag (must be `true` in production) | Yes (prod) |
| `SESSION_COOKIE_SAMESITE` | Backend | Cookie SameSite policy (`lax`, `strict`, `none`) | Optional |
| `MAX_UPLOAD_SIZE_BYTES` | Backend | Maximum upload size (`10485760` = 10 MB) | Optional |
| `ALLOWED_UPLOAD_EXTENSIONS` | Backend | Permitted extensions (`.csv,.json,.log,.pcap,.pcapng`) | Optional |

Never commit `.env` files, real credentials, or private packet captures.

</details>

## 15. Testing and Quality Assurance

Latest executed verification results:

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** (`0` errors) |
| ESLint | `npm run lint` | **PASS** (`0` errors; `7` pre-existing `react-refresh` warnings in `src/components/ui/`) |
| Frontend Unit/Integration | `npm test -- --run` | **PASS** (**14/14 files, 61/61 tests passed**) |
| Production Build | `npm run build` | **PASS** (`vite v5.4.21`) |
| Backend Compile Check | `python -m compileall -q app` | **PASS** (`0` errors) |
| Backend Pytest Suite | `pytest -q` | **PASS** (**33 passed, 25 deprecation warnings**) |
| Browser Responsive QA | Playwright (`19` upgraded routes × `7` viewports) | **PASS** (**`0` page errors, `0` overflows**) |

## 16. Known Limitations

- **ML Evaluation:** No verified, production-labeled dataset is bundled; supervised accuracy/F1 metrics are not claimed, and `Model Performance` displays `—` placeholders.
- **Historical Operational Metrics:** MTTD/MTTR values are unavailable without sufficient historical operational data.
- **Physical Sensors:** No physical Zeek or Suricata production sensors are attached in development.
- **Process-Local Components:** WebSocket connection manager and rate limiter are process-local in the current single-node architecture.
- **Action Approval Scope:** Approvals record human workflow decisions only and do not automatically execute firewall/isolation commands.
- **Deployment Status:** Configured for localhost development; TLS, reverse proxy, secret management, and container hardening belong to Phase 17.

## 17. Roadmap

- **Completed (Phases 0–16 + Full UI Modernization):** Design system, 5-zone Mission Control shell, all 24 SOC pages, FastAPI + PostgreSQL 17, Auth/RBAC/Audit, CSV/Zeek/Suricata/PCAP ingestion, ML engine foundation, authenticated WebSocket telemetry, operational correlation pipeline, timezone-aware CSV/PDF reporting, and security/QA remediation.
- **Planned (Phase 17+):** Production deployment & containerization, TLS hardening, distributed rate limiting/WebSocket pub-sub, external threat-intel feed connectors, and supervised ML training once labeled datasets are available.

## 18. Contributing

1. Fork the repository and create a feature branch.
2. Keep changes scoped and follow existing TypeScript/ESLint and FastAPI/Pytest conventions.
3. Run `npx tsc --noEmit`, `npm run lint`, `npm test -- --run`, and `pytest` before opening a Pull Request.
4. Never submit `.env` files, credentials, or real private network captures.

## 19. License

No `LICENSE` file is currently present in this repository. All rights reserved until a license is explicitly added by the project owner.

## 20. Author & Project Ownership

- **Created and owned by Sakthivel**
- **Role:** Full Stack Developer
- **GitHub:** [https://github.com/sakthi2006-creater](https://github.com/sakthi2006-creater)
- **Email:** [sakthivelrajkumar2@gmail.com](mailto:sakthivelrajkumar2@gmail.com)

---

<div align="center">
  <sub>Built for authorized defensive security monitoring, research, and education.</sub>
</div>
