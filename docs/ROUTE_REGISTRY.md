# CYBERSHIELD AI 2.0 — Route Registry

All routes are defined once in `src/app/navigation/registry.ts` and mounted via `React.lazy()` in `src/app/routes/AppRoutes.tsx`.

| Route | Zone | Workspace Name | Phase 2 Status | Scheduled Phase |
|---|---|---|---|---|
| `/` | — | Root Redirect | Redirects to `/watch/overview` | — |
| `/watch/overview` | WATCH | Command Overview | Active Demo (Phase 1 `Index` preserved) | Phase 3 (Redesign) |
| `/watch/live-network` | WATCH | Live Network | Foundation Placeholder | Phase 4 |
| `/watch/topology` | WATCH | Network Topology | Foundation Placeholder | Phase 4 |
| `/watch/traffic` | WATCH | Traffic Streams | Foundation Placeholder | Phase 4 |
| `/detect/overview` | DETECT | AI Threat Detection | Foundation Placeholder | Phase 5 |
| `/detect/anomalies` | DETECT | Anomaly Queue | Foundation Placeholder | Phase 5 |
| `/detect/classification` | DETECT | Attack Classification | Foundation Placeholder | Phase 5 |
| `/detect/ml-lab` | DETECT | ML Laboratory | Foundation Placeholder | Phase 5 |
| `/trace/explorer` | TRACE | Traffic Explorer | Foundation Placeholder | Phase 6 |
| `/trace/ip-investigation` | TRACE | IP Investigation | Foundation Placeholder | Phase 6 |
| `/trace/timeline` | TRACE | Attack Timeline | Foundation Placeholder | Phase 6 |
| `/trace/evidence` | TRACE | Evidence Center | Foundation Placeholder | Phase 6 |
| `/respond/incidents` | RESPOND | Incident Cases | Foundation Placeholder | Phase 7 |
| `/respond/playbooks` | RESPOND | Response Playbooks | Foundation Placeholder | Phase 7 |
| `/respond/approvals` | RESPOND | Action Approval | Foundation Placeholder | Phase 7 |
| `/respond/alerts` | RESPOND | Alert Center | Foundation Placeholder | Phase 7 |
| `/insights/intelligence` | INSIGHTS | Threat Intelligence | Foundation Placeholder | Phase 8 |
| `/insights/reports` | INSIGHTS | Security Reports | Foundation Placeholder | Phase 8 |
| `/insights/model-performance` | INSIGHTS | Model Performance | Foundation Placeholder | Phase 8 |
| `/insights/analytics` | INSIGHTS | Analytics | Foundation Placeholder | Phase 8 |
| `/administration` | ADM | User Management | Foundation Placeholder | Phase 8 / Phase 10 |
| `/administration/settings` | ADM | System Settings | Foundation Placeholder | Phase 8 |
| `/administration/audit-logs` | ADM | Audit Logs | Foundation Placeholder | Phase 8 / Phase 10 |
| `*` | — | Not Found | 404 Page (`src/pages/NotFound.tsx`) | — |
