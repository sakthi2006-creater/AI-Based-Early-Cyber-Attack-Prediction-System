# CYBERSHIELD AI 2.0 — AI-Based Early Cyber Attack Prediction System

An enterprise-oriented **Network Threat Detection and Security Operations Platform** built with React 18, TypeScript, Tailwind CSS, FastAPI, PostgreSQL 17, WebSocket telemetry, and a reproducible scikit-learn ML foundation.

> **Status Notice:** Local development and QA verified through Phase 16 plus complete 24-page SOC UI modernization. Not yet deployed to production (`Phase 17` pending).

---

## 1. Problem Statement
Modern networks generate high-volume telemetry across diverse protocols. Analysts need a unified platform that ingests network records, performs explainable rule-based and ML-assisted anomaly screening, correlates evidence into incidents, enforces human-in-the-loop approval workflows, and maintains append-only server-side audit trails — without fabricating detections, metrics, or automated containment actions.

## 2. Core Features
- **Five-Zone Enterprise SOC Workspace (24 Pages):**
  - **01 WATCH:** Command Overview, Live Network, Network Topology (2.5D interactive zones), Traffic Streams.
  - **02 DETECT:** AI Threat Detection, Anomaly Queue, Attack Classification, ML Laboratory.
  - **03 TRACE:** Traffic Explorer, IP Investigation (with observed peer relationship graph), Attack Timeline, Evidence Center.
  - **04 RESPOND:** Incident Cases, Response Playbooks, Action Approval (human-in-the-loop workflow only), Alert Center.
  - **05 INSIGHTS:** Threat Intelligence (local IOCs), Security Reports (CSV/JSON/PDF), Model Performance, Analytics.
  - **Administration & Auth:** Session Profile, System Settings, Append-Only Audit Logs, Login Portal.
- **Offline Data Ingestion & Parsing (Phase 11):** CSV, Zeek, Suricata, and PCAP/PCAPNG parsing, validation, normalization, per-uploader SHA-256 deduplication, and PostgreSQL persistence.
- **ML Engine Foundation (Phase 12):** Reproducible training/inference API pipeline and model registry scaffold (clearly separated from the deterministic rule-based baseline screener).
- **Real-Time Telemetry Pipeline (Phase 13):** Authenticated WebSocket telemetry for registered sensors and browsers with heartbeat handling, duplicate suppression, and bounded connection management.
- **End-to-End Operational Pipeline (Phase 14):** `Event → Validation → Features → Rule / ML Detection → Alert → Incident → Investigation → Approved Response → Audit Log`.
- **PostgreSQL Reporting & Exports (Phase 15):** Timezone-aware aggregation and downloadable CSV/PDF reports.
- **Security & RBAC (Phase 10 & 16):** Argon2id password hashing, HttpOnly session cookies, CSRF validation, backend-enforced RBAC, rate limiting, and append-only audit logs.

## 3. Architecture Overview
```
AI-Based-Early-Cyber-Attack-Prediction-System-main/
├── src/                        # React 18 + TypeScript + Vite 5 + Tailwind + shadcn/ui + Recharts
│   ├── app/                    # Routes, Mission Control / Auth / Telemetry / NetworkSession providers
│   ├── components/             # Shell, overview, topology, traffic, detection, trace, respond, insights, auth, ui
│   ├── pages/                  # 24 registered pages across WATCH, DETECT, TRACE, RESPOND, INSIGHTS, ADMIN, AUTH
│   ├── services/               # API clients, telemetry client, CSV parsing, rule-based detection engine
│   └── test/                   # Vitest + Testing Library unit & integration tests (14 files, 61 tests)
├── backend/                    # FastAPI + SQLAlchemy + Alembic + PostgreSQL 17
│   ├── app/                    # API v1 endpoints, auth/RBAC, ingestion parsers, ML pipeline, telemetry WS, reporting
│   ├── alembic/                # Database migrations
│   ├── tests/                  # Pytest suite against isolated test database
│   └── requirements.txt        # Python dependencies
├── docs/                       # Audit, architecture, security, QA, performance & UI modernization reports
├── public/                     # Static assets & favicon
├── .env.example                # Frontend env template (placeholders only)
└── backend/.env.example        # Backend env template (placeholders only)
```

## 4. Technology Stack
- **Frontend:** React 18, TypeScript, Vite `5.4.21`, React Router `7.18.8`, Zod `4.6.7`, Tailwind CSS `3.4.17`, shadcn/ui, Recharts, Lucide React.
- **Backend:** Python, FastAPI, Uvicorn, SQLAlchemy, Alembic, Psycopg, Argon2id, WebSockets.
- **Database:** PostgreSQL 17 (`cybershield_ai` dev, `cybershield_ai_test` isolated test).
- **ML & Parsing:** scikit-learn, Pandas, NumPy, CSV/Zeek/Suricata/PCAP parsers.
- **QA:** Vitest, Testing Library, Playwright, Pytest, ESLint, TypeScript `tsc`.

## 5. Local Setup

### Prerequisites
- Node.js 18+ and npm
- Python 3.11+
- PostgreSQL 17 (optional for Demo Mode; required for persistent auth/ingestion/reporting)

### Frontend Setup
```bash
npm install
cp .env.example .env.local   # Configure VITE_API_BASE_URL if needed
npm run dev                  # Serves on http://127.0.0.1:8080 (localhost only)
```

### Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env         # Set DATABASE_URL with your local credentials
```

### PostgreSQL Setup & Migrations
```bash
cd backend
alembic upgrade head
python -m app.cli.provision_admin
```
Start the backend API:
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

## 6. Environment Configuration
Use `.env.example` (frontend) and `backend/.env.example` (backend) as templates. **Never commit `.env`, credentials, or database dumps.**
- Frontend: `VITE_API_BASE_URL=http://localhost:8000/api/v1`
- Backend: `DATABASE_URL`, `ALLOWED_ORIGINS`, `RATE_LIMIT_REQUESTS_PER_MINUTE`, `LOGIN_RATE_LIMIT_PER_MINUTE`, `SESSION_COOKIE_NAME`, `SESSION_TTL_MINUTES`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAMESITE`.

## 7. Testing & Verification
```bash
# Frontend
npx tsc --noEmit
npm run lint
npm test -- --run
npm run build

# Backend (uses isolated test database)
cd backend
python -m compileall app
pytest
```

## 8. Key Documentation
- [Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Development Log](docs/DEVELOPMENT_LOG.md)
- [Security Review](docs/SECURITY_REVIEW.md)
- [Final QA Report](docs/FINAL_QA_REPORT.md)
- [Performance Report](docs/PERFORMANCE_REPORT.md)
- [UI All Pages Checklist](docs/UI_ALL_PAGES_IMPLEMENTATION_CHECKLIST.md)
- [UI All Pages Redesign Report](docs/UI_ALL_PAGES_REDESIGN_REPORT.md)

## 9. Known Limitations & Honest Disclosures
- **Rule-Based Baseline vs Trained ML:** Without a trained and evaluated model artifact loaded in the backend, `DETECT` uses deterministic rule-based heuristics. `Model Performance` displays `—` placeholders and does not fabricate accuracy metrics.
- **No Physical Sensor Attached:** Telemetry UI honestly shows `Not connected — awaiting authorized WebSocket telemetry` until an authorized sensor connects.
- **Human-in-the-Loop Approvals Only:** `Action Approval` records workflow decisions only; it does **not** automatically modify firewalls, block IPs, or isolate endpoints.
- **External Threat Intel:** Third-party reputation, ASN, and geolocation feeds are not connected.
- **Not Production Deployed:** Localhost development configuration (`server.host: "127.0.0.1"`, `SESSION_COOKIE_SECURE=false` for local HTTP). Configure TLS, secure cookies, and secret management before any production deployment.

## 10. Security Notice & Responsible Usage
This platform is intended strictly for authorized defensive security monitoring, education, research, and testing on networks and data you own or have explicit permission to inspect. Do not embed secrets, commit `.env` files, or upload real private packet captures to public repositories.

## License
MIT License.
