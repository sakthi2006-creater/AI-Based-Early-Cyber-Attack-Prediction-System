# CYBERSHIELD AI — Existing Architecture (Phase 0 Baseline)

> **Captured:** 2026-12-21  
> **Scope:** Actual implemented architecture in `AI-Based-Early-Cyber-Attack-Prediction-System-main/`

---

## 1. High-Level Architecture

The existing system is a **single-page, client-only React + TypeScript application** bundled with Vite. There is no backend server, database, WebSocket connection, or Python ML runtime.

```text
+-------------------------------------------------------------------+
|                        Browser (SPA - Vite)                       |
|                                                                   |
|  src/App.tsx                                                      |
|   ├── QueryClientProvider (@tanstack/react-query, unused)         |
|   ├── TooltipProvider / Toaster / Sonner                          |
|   └── BrowserRouter                                               |
|        ├── "/"  ──▶ src/pages/Index.tsx (All state lives here)    |
|        └── "*"  ──▶ src/pages/NotFound.tsx                        |
+-------------------------------------------------------------------+
                                  │
                                  ▼
+-------------------------------------------------------------------+
|                 src/lib/cyberEngine.ts (Client-Only)              |
|  - generateNetworkLog()      (1500ms interval + 30 seed logs)     |
|  - isolationForestScore()    (rule heuristic + random noise)      |
|  - generateAlert()           (random attack type on non-Normal)   |
|  - computeMetrics()          (derived + random activeConnections) |
|  - generateTimeSeriesData()  (static random 24-pt dataset)        |
|  - generateProtocolData()    (static random 8-protocol dataset)   |
+-------------------------------------------------------------------+
```

---

## 2. Directory Structure

```text
AI-Based-Early-Cyber-Attack-Prediction-System-main/
├── public/
│   ├── favicon.ico
│   ├── placeholder.svg
│   └── robots.txt
├── src/
│   ├── components/
│   │   ├── ui/                  # 49 shadcn/ui + Radix primitives
│   │   ├── AlertsPanel.tsx      # Alert list + acknowledge action
│   │   ├── AnalysisHistory.tsx  # Collapsible history of manual/CSV runs
│   │   ├── AnomalyScoreChart.tsx# Recharts LineChart (last 30 scores)
│   │   ├── DataEntryPanel.tsx   # Manual entry & CSV upload/paste
│   │   ├── NavLink.tsx          # react-router-dom NavLink wrapper
│   │   ├── NetworkCharts.tsx    # TrafficChart (Area) + ProtocolChart (Bar)
│   │   ├── NetworkTable.tsx     # Recent 15 NetworkLog rows
│   │   ├── StatCard.tsx         # KPI card with neon variant
│   │   └── ThreatLevel.tsx      # Overall threat level card
│   ├── hooks/
│   │   ├── use-mobile.tsx
│   │   └── use-toast.ts
│   ├── lib/
│   │   ├── cyberEngine.ts       # Types, simulated generators, heuristic scorer
│   │   └── utils.ts             # clsx + tailwind-merge helper
│   ├── pages/
│   │   ├── Index.tsx            # Monolithic dashboard page & state store
│   │   └── NotFound.tsx         # 404 fallback page
│   ├── test/
│   │   ├── example.test.ts      # Placeholder passing test
│   │   └── setup.ts             # @testing-library/jest-dom setup
│   ├── App.tsx                  # Providers + BrowserRouter
│   ├── index.css                # Tailwind + neon blue/cyan CSS variables
│   └── main.tsx                 # ReactDOM root mount
├── index.html                   # Default "Lovable App" title & meta tags
├── package.json                 # Vite 5, React 18, TS 5.8, Tailwind 3.4, Recharts, Framer Motion
├── tailwind.config.ts           # Orbitron / Rajdhani / JetBrains Mono + neon palette
├── tsconfig*.json               # Relaxed TypeScript settings
├── vite.config.ts               # Port 8080, "@" alias, lovable-tagger in dev
└── vitest.config.ts             # jsdom test runner
```

---

## 3. State & Data Flow

All runtime state is local to `Index.tsx` via `useState` and `useEffect`:
- `logs` (capped at 200), `alerts` (capped at 50), `metrics`, and `anomalyTimeline` (capped at 30) update every 1500 ms when `isRunning` is `true`.
- `timeSeriesData` and `protocolData` are generated once on mount and never update.
- `DataEntryPanel` computes scores synchronously inside a `setTimeout` and passes `AnalysisRecord` up to `Index.tsx` (`analysisHistory`, capped at 50).
- Nothing is persisted to `localStorage`, IndexedDB, or a backend API; refreshing the page resets all data.
