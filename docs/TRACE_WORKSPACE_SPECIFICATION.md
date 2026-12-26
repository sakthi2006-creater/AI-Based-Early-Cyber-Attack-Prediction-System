# CYBERSHIELD AI 2.0 — TRACE Workspace Specification

> **Phase:** Phase 6 – TRACE Workspace Implementation  
> **Routes:** `/trace/explorer`, `/trace/ip-investigation`, `/trace/timeline`, `/trace/evidence`

## 1. Workspaces
- **Traffic Explorer (`/trace/explorer`):** Searchable, filterable, sortable, paginated table over shared `NetworkSessionContext` flows with linked detections, topology host context, CSV export, `?ip=`/`?q=` query support, and one-click `Add to Evidence Center`.
- **IP Investigation (`/trace/ip-investigation`):** Validated IPv4 dossier reading local session flows/detections and topology host metadata (`?ip=` deep linking). Explicitly displays `INSUFFICIENT DATA` for geolocation, WHOIS, ASN, and reputation scores (never fabricated).
- **Attack Timeline (`/trace/timeline`):** Chronological view combining flows and rule-based detections using actual record timestamps (`DEMO TIMESTAMPS`), asc/desc toggle, severity/type/IP filters, detail panel, and links to IP Investigation / Traffic Explorer / Evidence Center.
- **Evidence Center (`/trace/evidence`):** Session-only evidence collection supporting flow/detection capture, editable analyst notes, removal, JSON & CSV exports, and links back to IP dossiers. Explicitly warns that browser memory is NOT persistent, tamper-proof, or legally admissible.

## 2. Cross-Workspace Flow
- `NetworkEntityDetails` (`WATCH`) & `DetectionDetailsPanel` (`DETECT`) pass `?ip=<address>` directly into `/trace/ip-investigation`.
- `TrafficExplorer` & `AttackTimeline` share `evidenceItems` with `EvidenceCenter` via `NetworkSessionContext`.
