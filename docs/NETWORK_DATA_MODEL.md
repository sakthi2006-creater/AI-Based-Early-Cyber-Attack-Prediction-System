# CYBERSHIELD AI 2.0 — Network Data Model

> **Types:** `src/types/network.ts`  
> **Services:** `src/services/network/`

## 1. Core `NetworkFlowEvent` Schema
| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique flow identifier (`flw-*` demo, `csv-*` local import) |
| `timestamp` | `string` | Human-readable UTC timestamp |
| `epochMs` | `number` | Millisecond epoch for sorting & time-range filtering |
| `sourceIP`, `destIP` | `string` | Validated IPv4 addresses (RFC 1918 / RFC 5737 in demo data) |
| `sourcePort`, `destPort` | `number` | TCP/UDP port numbers (`sourcePort` optional) |
| `protocol` | `string` | Uppercase protocol label (`TCP`, `UDP`, `HTTPS`, `HTTP`, `DNS`, `SSH`) |
| `durationSec` | `number` | Connection duration in seconds (`>= 0`) |
| `bytesIn`, `bytesOut` | `number` | Transferred bytes (`>= 0`) |
| `direction` | `"inbound" \| "outbound" \| "internal"` | Flow direction |
| `severity` | `"normal" \| "low" \| "medium" \| "high" \| "critical"` | Indicator severity |
| `dataSource` | `"demo_fixture" \| "imported_csv" \| "api" \| "websocket"` | Explicit data provenance |

## 2. Service Separation
- `demoNetworkProvider.ts`: Deterministic, fixed-epoch fixture & pure summary/series calculators.
- `csvImportService.ts`: Strict client-side RFC-4180 CSV parser, validator, and exporter.
- `NetworkDataProvider` / `NetworkEventStreamProvider` interfaces: Typed contracts ready for future FastAPI/WebSocket providers (Phases 9–13).
