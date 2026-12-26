# CYBERSHIELD AI 2.0 — Offline Data Ingestion Architecture (Phase 11)

## Overview

Phase 11 implements a genuine, security-hardened **offline** network-data ingestion pipeline under `backend/app/ingestion/`, backed by PostgreSQL 17.10 via Alembic migration `0002_phase11_ingestion`.

No live packet capture, network sniffing, traffic replay, ML inference, or WebSocket streaming is implemented here (deferred to Phases 12–13).

## Supported Formats & Content-Based Detection

| Format | Detection | Supported Records | Notes |
|---|---|---|---|
| **CSV** (`csv`) | Header resolution / `.csv` | Network flow rows | Strict IPv4/IPv6, port, protocol, UTC timestamp, numeric validation; zero silent defaults. |
| **Zeek TSV / JSON** (`zeek`) | `#separator`/`#fields` or JSON keys | `conn.log` (flows), `dns.log` & `ssl.log` (events) | Handles `-` / `(empty)` unset fields and preserves `uid`. Unsupported log paths are skipped honestly. |
| **Suricata EVE JSON** (`suricata_eve`) | `"event_type"` JSON-lines | `flow`, `alert`, `dns`, `tls`, `http` | Preserves `flow_id` and `alert.signature_id`/`signature` without labeling alerts as confirmed attacks. |
| **PCAP / PCAPNG** (`pcap` / `pcapng`) | Binary magic bytes | Ethernet / Raw IP, IPv4/IPv6, TCP/UDP/ICMP metadata | Pure-Python `struct` parser; aggregates into flows; **packet payloads are never stored**. |

## Database Schema (`0002_phase11_ingestion`)

- `ingestion_batches`: Batch tracking (`batch_id`, `filename`, `file_format`, `file_size_bytes`, unique `sha256_checksum`, `uploaded_by`, `status`, `parser_version`, `total/accepted/rejected/skipped/warning_count`, bounded `errors_json`).
- `network_flows`: Canonical persisted flows linked via `batch_pk` (`flow_id`, `source_ip`, `dest_ip`, ports, `protocol`, UTC `timestamp`, optional duration/packets/bytes, `direction`, `source_format`, `provenance`).
- `imported_network_events`: Normalized non-flow events (`event_id`, `event_type`, `source_format`, UTC `timestamp`, optional IPs/ports/protocol, `rule_signature_id`, `rule_signature`, sanitized `metadata_json`).

## Deduplication & Safety Limits

- **Deduplication (Migration `0003_phase11_per_user_dedup`):** Per-uploader unique constraint `uq_ingestion_batch_owner_checksum` on `(uploaded_by, sha256_checksum)` in `ingestion_batches`. Same user re-uploading the identical file receives HTTP `409 DUPLICATE_UPLOAD` referencing their own `batch_id`. Different users uploading identical bytes ingest independently with zero cross-user existence inference. Non-admin users can list/view only their own batches; `ingestion:manage` (`super_admin`, `security_admin`) can view all batches.
- **Bounds:** `MAX_UPLOAD_SIZE_BYTES` (default 10 MB), `MAX_RECORDS_PER_BATCH = 5000`, `MAX_PCAP_PACKETS = 50000`, `MAX_ISSUES_RECORDED = 100`.
- **Security:** Requires authenticated cookie + `X-CSRF-Token` + `ingestion:submit` permission; rejects path traversal and unsupported extensions; never logs file contents; never stores raw payloads or user paths.

## API Endpoints (`/api/v1/ingestion`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `POST` | `/upload` | `ingestion:submit` | Upload, deduplicate, parse, and persist file |
| `GET` | `/summary` | `ingestion:read` | Persisted batch/flow/event counts |
| `GET` | `/batches` | `ingestion:read` | Paginated batch history |
| `GET` | `/batches/{batch_id}` | `ingestion:read` | Single batch detail + validation issues |
| `GET` | `/flows` | `ingestion:read` | Paginated flows filtered by `batch_id`, `protocol`, `ip` |
| `GET` | `/events` | `ingestion:read` | Paginated imported events filtered by `batch_id`, `event_type`, `ip` |

## Audit Events

- `ingestion.completed`
- `ingestion.completed_with_errors`
- `ingestion.failed`
- `ingestion.duplicate_detected`
