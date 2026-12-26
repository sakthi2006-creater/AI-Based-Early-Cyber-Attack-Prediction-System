# CYBERSHIELD AI 2.0 — Real-Time WebSocket Telemetry Architecture (Phase 13)

## Overview

Phase 13 implements an authenticated, authorized real-time WebSocket telemetry hub under `backend/app/telemetry/` and a centralized frontend client under `src/services/telemetry/client.ts`.

No fake live traffic generators, promiscuous packet capture, or automated response actions are implemented.

## Database Migration (`0005_phase13_telemetry_sensors`)

- `telemetry_sensors`: `sensor_id` (unique), `name`, `source_type` (`zeek` | `suricata` | `collector`), `token_hash` (SHA-256 — plaintext never stored), `status` (`registered` | `connected` | `disconnected` | `revoked`), `allowed_event_types_json`, `last_seen_at`, `revoked_at`, `created_by`, `created_at`.

## WebSocket & REST Endpoints (`/api/v1/telemetry`)

| Method | Path | Auth / Permission | Purpose |
|---|---|---|---|
| `GET` | `/status` | `telemetry:read` | Honest status (`NO_SOURCE` vs `CONNECTED`, sensor count) |
| `GET` | `/sensors` | `telemetry:read` | List registered sensors (never exposes `token_hash`) |
| `POST` | `/sensors` | `telemetry:manage` | Register sensor; returns opaque token **once** |
| `POST` | `/sensors/{sensor_id}/revoke` | `telemetry:manage` | Revoke sensor & audit |
| `WS` | `/ws` | HttpOnly `cs_session` + Origin check + `telemetry:read` | Authenticated browser telemetry output |
| `WS` | `/sensors/ws` | `X-Sensor-ID` + `X-Sensor-Token` headers | Authenticated sensor telemetry ingestion |

## Security & Resilience Controls

- Sensor tokens are hashed with SHA-256, verified with `hmac.compare_digest`, passed only via headers (never query strings), and never logged or re-exposed after registration.
- Browser WebSockets validate permitted `Origin` against `settings.cors_origins`, require an active `cs_session` cookie, and check `telemetry:read`.
- Bounded process-local manager (`MAX_BROWSER_CONNECTIONS = 100`, `MAX_SENSOR_CONNECTIONS = 50`, `MAX_WS_MESSAGE_BYTES = 32768`, duplicate suppression window `100` recent IDs).
- Multi-worker production deployments require replacing the process-local manager with a shared pub/sub broker such as Redis.

## Event-to-UI Acceptance Closure

- **Rule-Based Baseline Evaluation (`backend/app/telemetry/rule_evaluator.py`):** Persisted `network.flow` events are evaluated deterministically against the documented Phase 5 rules (`RB-PORT-001`, `RB-PKT-002`, `RB-DUR-003`, `RB-EGR-004`, `RB-LAT-005`, `RB-SSH-006`). Findings are broadcast as `detection.rule` with `provenance: "rule_based_baseline"` and never auto-create incidents or block IPs. Missing optional fields are reported honestly as `INSUFFICIENT DATA`.
- **ML Inference Persistence:** When an active compatible Phase 12 model exists, `predict_single_flow()` results are persisted idempotently into `ml_predictions` (`(model_pk, flow_id)`) and broadcast as `ml.prediction`. When no active model exists, predictions are omitted and the UI displays `ML MODEL NOT AVAILABLE`.
- **Centralized Frontend Consumption (`TelemetryProvider` + `LiveTelemetryFeedPanel`):** Single authenticated browser WebSocket consumed across:
  - `/watch/overview` (`CommandOverviewPage.tsx`)
  - `/watch/live-network` (`LiveNetworkPage.tsx`)
  - `/watch/traffic` (`TrafficStreamsPage.tsx`)
  - `/detect/anomalies` (`AnomalyQueuePage.tsx`)
  - TRACE retrieval via `GET /api/v1/ingestion/flows?ip=...` in `/trace/ip-investigation?ip=<ip>` (`flow_id=TEL-<event_id>`, `provenance=live_sensor:<source_type>`).
- **Current Environment Honesty:** `0` physical Zeek/Suricata sensors are connected in `cybershield_ai`. End-to-end verification used an isolated disposable PostgreSQL database (`cybershield_ai_test`) and a clearly labeled `SYNTHETIC QA SENSOR` script, cleaned up after verification.
