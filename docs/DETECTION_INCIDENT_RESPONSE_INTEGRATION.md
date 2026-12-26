# CYBERSHIELD AI 2.0 — Detection, Incident & Response Integration (Phase 14)

## End-to-End Architecture

```mermaid
sequenceDiagram
    participant SRC as Offline Batch / Live Sensor
    participant ING as Ingestion & Telemetry (Ph 11/13)
    participant DET as Rules (Ph 5/13) & ML (Ph 12)
    participant COR as Correlation Service (Ph 14)
    participant DB as PostgreSQL 17.10
    participant WS as Telemetry WS Hub
    participant UI as RESPOND & TRACE UI

    SRC->>ING: CSV / Zeek / Suricata / WS Flow
    ING->>DB: Persist network_flows / imported_network_events
    ING->>DET: Evaluate rules + active Isolation Forest
    DET->>COR: Rule finding / ANOMALOUS / Suricata alert
    COR->>DB: Upsert security_alerts + alert_occurrences + audit_logs
    DB-->>WS: Commit succeeded
    WS-->>UI: Broadcast alert.created / alert.updated
    UI->>DB: Promote Alert -> Incident (row-locked, idempotent)
    UI->>DB: Attach Evidence, Playbook Session, Approval Request
    UI->>DB: Reviewer Approve/Reject (workflow only — zero network action)
```

## Database Migration (`0006_phase14_alert_correlation`)

- `security_alerts`: `alert_id` (unique), `dedup_key` (unique SHA-256), `correlation_group_id`, `source_kind` (`rule_based_baseline` | `ml_isolation_forest` | `suricata_eve`), `flow_id`, `event_id`, `prediction_id`, `rule_ids_json`, `title`, `description`, `severity`, `status` (`New` | `Acknowledged` | `In Progress` | `Resolved` | `False Positive` | `Promoted`), `source_ip`, `dest_ip`, `dest_port`, `protocol`, `occurrence_count`, `first_seen_at`, `last_seen_at`, `incident_pk` (nullable FK → `incidents.id`), `provenance`, `evidence_json`, `owner_id`, `created_at`, `updated_at`.
- `alert_occurrences`: Event-level idempotency ledger (`source_occurrence_key` unique SHA-256) guaranteeing retries, replays, and batch re-evaluations never double-count `occurrence_count`.
- `evidence_items.incident_pk`: Nullable FK → `incidents.id` preserving backward compatibility with standalone evidence.

## Deduplication, Idempotency & Correlation

- **Event-level idempotency (`source_occurrence_key`):** Canonical SHA-256 of `(source_kind, owner_id, source_event_id, flow_id, prediction_id, sorted(rule_ids))`.
- **Pattern deduplication (`dedup_key`):** Canonical SHA-256 of `(source_kind, owner_id, source_ip, dest_ip, dest_port, protocol, sorted(rule_ids), model_id, UTC hour bucket)`.
- **Correlation group (`correlation_group_id`):** `CORR-<12 hex>` of `(owner_id, source_ip, dest_ip, UTC hour bucket)`. Related alerts remain separate rows by `source_kind` (`RELATED SECURITY OBSERVATIONS`, never merged into one opaque score or claimed as a confirmed attack chain).

## REST API Endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/alerts` | `alerts:read` | Paginated alerts with `status`, `severity`, `source_kind`, `ip`, `correlation_group_id` filters |
| `GET` | `/api/v1/alerts/{alert_id}` | `alerts:read` | Single alert detail (owner/admin scoped) |
| `PATCH` | `/api/v1/alerts/{alert_id}` | `alerts:triage` | Update triage status + audit |
| `POST` | `/api/v1/alerts/{alert_id}/promote` | `incidents:write` | Row-locked idempotent Alert → Incident promotion + activity + audit |
| `POST` | `/api/v1/alerts/evaluate-batch/{batch_id}` | `alerts:triage` | Post-batch evaluation of Phase 11 flows/Suricata alerts |
| `GET` | `/api/v1/incidents/{incident_id}/dossier` | `incidents:read` | Unified dossier (alerts, flows, ML predictions, evidence, playbooks, approvals, audit timeline) |

## Governance & Safety Rules

- **Human-in-the-loop only:** `APPROVED` records a workflow decision only. Zero IP blocking, firewall modification, endpoint isolation, or automated response actions exist.
- **Self-approval prevention:** Requesters cannot approve/reject their own request (`403 SELF_APPROVAL_DENIED`, except `super_admin`).
- **Rejection rationale:** Rejections require non-empty `reviewer_notes` (`400 REASON_REQUIRED`).
- **WebSocket broadcasts:** `alert.created` and `alert.updated` are emitted over the existing Phase 13 `TelemetryConnectionManager` **only after** `db.commit()` succeeds.
- **Audit logging:** Append-only `audit_logs` entries emitted for `alert.created`, `alert.correlated`, `alert.triaged`, `alert.promoted`, `alert.batch_evaluated`, `incident.created`, `evidence.added`, `playbook.started`, `playbook.updated`, `approval.submitted`, `approval.approved`, and `approval.rejected`.

## Known Limitations

- `cybershield_ai` contains `0` labeled flows; supervised classifiers remain unavailable (`NO LABELED TRAINING DATA AVAILABLE`).
- `0` physical Zeek/Suricata sensors are connected in dev; end-to-end tests used synthetic QA fixtures on disposable `cybershield_ai_test`.
- WebSocket broadcast manager is process-local (multi-worker deployments require Redis pub/sub in Phase 17).
- Deferred to **Phase 15**: Real PostgreSQL-backed reports, timezone-aware analytics aggregations, and CSV/PDF exports.
