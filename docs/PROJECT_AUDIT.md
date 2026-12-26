# CYBERSHIELD AI — Phase 0 Project Audit

> **Audit Date:** 2026-12-21  
> **Project:** AI-Based Early Cyber Attack Prediction System (`CYBERSHIELD AI 2.0` upgrade baseline)  
> **Inspected Local Root:** `d:\real project\AI-Based-Early-Cyber-Attack-Prediction-System-main\AI-Based-Early-Cyber-Attack-Prediction-System-main`  
> **GitHub Reference:** `https://github.com/sakthi2006-creater/AI-Based-Early-Cyber-Attack-Prediction-System` (`main` branch)

---

## 1. Repository & Workspace Baseline

- **Directory Layout:** The active workspace contains a nested project directory `AI-Based-Early-Cyber-Attack-Prediction-System-main/` housing `package.json`, `src/`, `public/`, and config files. The path `C:\Users\USER\Downloads\AI-Based-Early-Cyber-Attack-Prediction-System` does not exist on disk.
- **Git Status:** Neither the outer folder nor the inner project folder contains a `.git` directory (`git status` exits with `fatal: not a git repository`). The local copy appears to be a downloaded GitHub archive (`main`).
- **GitHub `main` Comparison:** Comparing the local file tree against the GitHub `main` branch tree via the GitHub Trees API shows an identical 76-file structure (`.gitignore`, `README.md`, `bun.lock`, `bun.lockb`, `package-lock.json`, `package.json`, `components.json`, `src/`, `public/`, config files). Note: `node_modules/` and `dist/` were generated locally during verification.
- **README vs. Reality Discrepancy:** [README.md](../README.md) describes `frontend/`, `backend/`, `models/`, `dataset/`, Express.js, Python/Scikit-learn, and PostgreSQL/SQLite. **None of those backend, ML, or database directories exist** in either the local workspace or the GitHub `main` branch. The actual application is a 100% client-side Vite + React + TypeScript SPA.

---

## 2. Existing Implemented Features

1. **Single-Page Dashboard (`src/pages/Index.tsx`):**
   - Sticky header with `CYBERSHIELD AI` branding, `PAUSE`/`RESUME` toggle, and live-style status indicator.
   - Four KPI cards (`StatCard`): Total Packets, Anomalies, Active Connections, Blocked IPs.
   - `ThreatLevel` card showing overall level (`Low`, `Medium`, `High`, `Critical`) and metric breakdown.
   - `AlertsPanel` displaying up to 20 recent alerts with one-click acknowledge (`Check` button) and active unacknowledged count.
   - `DataEntryPanel` supporting:
     - **Manual Entry** form (Source IP, Dest IP, Protocol, Port, Packet Size, Duration, Bytes In, Bytes Out) with `RUN ANOMALY DETECTION`.
     - **CSV / Batch** textarea and `.csv`/`.txt` file upload (`FileReader`) with header-based parsing.
   - `AnalysisHistory` collapsible list of up to 50 user-submitted manual/CSV analysis runs with summary counts.
   - `AnomalyScoreChart` (Recharts `LineChart` of last 30 scores with `0.35` and `0.65` threshold lines).
   - `TrafficChart` (Recharts `AreaChart`) and `ProtocolChart` (Recharts `BarChart`).
   - `NetworkTable` displaying the 15 most recent `NetworkLog` rows.
2. **Routing & UI Kit:**
   - `react-router-dom` with `/` (`Index`) and `*` (`NotFound`).
   - Full shadcn/ui + Radix UI component library in `src/components/ui/` (49 component files), plus `NavLink`, `use-mobile`, `use-toast`.

---

## 3. Simulated / Non-Genuine Features (Critical Findings)

Per **Rule 5 (No Fake Implementations)** and **Rule 9 (Genuine AI/ML Engineering)**, the following existing behaviors are **simulated** and must be replaced or explicitly labeled as `DEMO DATA` until backend/ML integration:

| Area | File & Symbol | Current Behavior | Issue |
|---|---|---|---|
| **ML Scoring** | `src/lib/cyberEngine.ts` (`isolationForestScore`) | Rule-based thresholds (`packetSize > 8000 \|\| < 20`, `duration < 0.01 \|\| > 300`, `bytesOut > bytesIn * 5`, suspicious ports) **plus `(Math.random() - 0.5) * 0.15` noise**. | Labeled "Isolation Forest ML Engine" in footer/comments, but is a non-deterministic heuristic with no trained model. |
| **Live Telemetry** | `src/pages/Index.tsx` + `generateNetworkLog()` | Seeds 30 random logs on mount and generates 1 random log every 1500 ms via `Math.random()`. | Presented as `MONITORING` / "Real-time Anomaly Detection" without a `DEMO DATA` indicator. |
| **Attack Classification** | `generateAlert()` | Picks randomly from `ATTACK_TYPES` (`Port Scan Detected`, `DDoS Pattern`, etc.) whenever `label !== "Normal"`. | Attack type is chosen at random, unrelated to packet features. |
| **KPI & Blocked IPs** | `computeMetrics()` & `Index.tsx` | `activeConnections` is `Math.floor(Math.random() * 500) + 100`; `blockedIPs` is `Math.floor(anomalies.length * 0.3)` with hardcoded `"Auto-blocked by AI"` trend; `"+12.5% from last hour"` and `"142 new this hour"` are hardcoded strings. | Fabricated metrics and false claim of automatic IP blocking. |
| **Time-Series & Protocol Charts** | `generateTimeSeriesData()`, `generateProtocolData()` | Generated once on mount with `Math.random()`, completely disconnected from `logs` and `analysisHistory`. | Charts do not reflect actual application data. |
| **Analysis Delay** | `DataEntryPanel.tsx` (`setTimeout` 800 ms / 1200 ms) | Artificial timeout before running client-side heuristic. | Simulates async API latency without a backend. |

---

## 4. Incomplete & Missing Features

- **Design System Alignment:** `src/index.css` and `tailwind.config.ts` use a blue/cyan neon palette (`--primary: 195 100% 50%`, `Orbitron`, `Rajdhani`, `.glow-blue`, `.scanline`) and `index.html` still has `<title>Lovable App</title>` and Lovable OpenGraph metadata. This conflicts with the approved **CYBERSHIELD AI 2.0** palette (`#101A19`, `#1B2926`, `#A6D879`, `#60B9A5`, `#E5B45F`, `#E57870`, `#EEF3EC`).
- **Navigation & Workspaces:** Only `/` and `*` exist. The five-zone Mission Control shell (`WATCH`, `DETECT`, `TRACE`, `RESPOND`, `INSIGHTS`) and `/administration` are absent.
- **Backend, Auth & Persistence:** No FastAPI backend, no PostgreSQL/Alembic persistence (all state resets on page reload), no authentication/RBAC, no WebSocket streaming, no PCAP/Zeek/Suricata ingestion, no genuine ML training/evaluation pipeline, and no human-approved response workflow.

---

## 5. Reusable Components & Assets

- **`src/components/ui/*`:** 49 shadcn/ui + Radix primitives (accessible dialogs, tabs, tables, tooltips, command palette `cmdk`, dropdowns, forms, toast/sonner) — reusable after updating CSS variables in `src/index.css` and `tailwind.config.ts`.
- **`src/hooks/use-mobile.tsx`, `src/hooks/use-toast.ts`, `src/lib/utils.ts`:** Clean utility hooks and `cn()` helper.
- **Domain Types (`src/lib/cyberEngine.ts`):** `NetworkLog`, `Alert`, `AnalysisRecord`, `ThreatMetrics` provide a starting point for Phase 1–3 TypeScript domain contracts (to be extended with provenance, source mode, and explanation fields).

---

## 6. Technical Debt, Dependency & Security Concerns

1. **Broken Playwright Config:** `playwright.config.ts` imports `lovable-agent-playwright-config/config`, which is **not installed** in `package.json`. Running Playwright directly would fail until updated to `@playwright/test`.
2. **Relaxed TypeScript & ESLint:** `tsconfig.json` has `noImplicitAny: false`, `strictNullChecks: false`, `noUnusedLocals: false`, and `eslint.config.js` disables `@typescript-eslint/no-unused-vars`.
3. **Large Production Bundle:** `vite build` produces a single `882.12 kB` JS chunk (`> 500 kB` warning) due to eager loading of Recharts, Framer Motion, and UI primitives without route-based code splitting.
4. **Multiple Lockfiles:** Both `package-lock.json` and `bun.lock` / `bun.lockb` exist; standardize on `package-lock.json` (`npm`).
5. **Minimal Test Coverage:** Only `src/test/example.test.ts` (`expect(true).toBe(true)`) exists; zero unit/component/integration tests for `cyberEngine.ts` or UI components.
6. **CSV Input Handling:** `DataEntryPanel.tsx` splits CSV lines naively (`split(",")`), does not handle quoted fields, file size limits, or malformed numeric values (`NaN` propagation if non-numeric strings are parsed).
7. **External Font Dependency:** `src/index.css` loads Google Fonts (`Orbitron`, `Rajdhani`, `JetBrains Mono`) from `fonts.googleapis.com`.

---

## 7. Baseline Verification Results (2026-12-21)

| Check | Command | Exit Code | Result |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | `0` | Passed (under relaxed `tsconfig.json` settings) |
| ESLint | `npm run lint` | `0` | 0 errors, 7 `react-refresh/only-export-components` warnings in `src/components/ui/` |
| Unit Tests | `npm test` (`vitest run`) | `0` | 1 file, 1 test passed (`src/test/example.test.ts`) |
| Production Build | `npm run build` (`vite build`) | `0` | Built in 5.51s (`dist/assets/index-BCr7mS4y.js` 882.12 kB, chunk size warning) |
| Runtime Preview | `npm run dev` on `http://localhost:8080/` | N/A (daemon) | Rendered without console errors or failed requests |
