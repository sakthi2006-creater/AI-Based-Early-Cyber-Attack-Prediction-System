# CYBERSHIELD AI 2.0 — Performance & Reliability Report (Phase 16)

**Date:** 2026-12-25  
**Methodology:** Controlled single-process benchmark via FastAPI `TestClient` against live disposable PostgreSQL `17.10` (`cybershield_ai_test`). Warm-up calls executed before latency sampling.

---

## 1. Test Environment

- **OS:** `Microsoft Windows NT 10.0.26300.0` (Windows 11)
- **CPU:** `AMD Ryzen 7 7435HS` (8 cores / 16 logical threads)
- **RAM:** `15.8 GB`
- **Database:** PostgreSQL `17.10` on `127.0.0.1:5432`
- **Dataset:** 200 synthetic CSV network flows (50 matching high-risk rule conditions, 150 benign), yielding 25 created + 25 correlated `security_alerts`.

## 2. Measured Results

| Operation | Samples | p50 (ms) | p95 (ms) | p99 (ms) | Throughput / Size |
|---|---:|---:|---:|---:|---|
| `GET /api/v1/health` (5 warm-up) | 30 | **4.20** | **5.11** | **5.44** | Mean: `4.30 ms` |
| `POST /api/v1/ingestion/upload` (200 CSV flows) | 1 | **83.39** | — | — | **2,398.5 flows/sec** |
| `POST /api/v1/alerts/evaluate-batch` (200 flows) | 1 | **185.07** | — | — | 25 created, 25 correlated |
| `GET /api/v1/analytics/overview?timezone=Asia/Kolkata` | 20 | **13.84** | **18.21** | **32.86** | — |
| `GET /api/v1/analytics/trends?timezone=Asia/Kolkata&granularity=day` | 20 | **13.90** | **19.30** | **30.77** | — |
| `POST /api/v1/reports/export/csv` | 10 | **13.46** | **15.56** | — | `3,094 bytes` |
| `POST /api/v1/reports/export/pdf` | 10 | **52.37** | **80.83** | — | `7,562 bytes` |
| Concurrent `GET /api/v1/health` (`8` workers) | 40 | **33.24** | **41.35** | **43.75** | **`223.0 req/sec` (`0` errors)** |
| Pure-NumPy Isolation Forest inference (50 flows) | 10 | **8.17** | **9.71** | — | 50 estimators, 13 features |

### Evidence Status for Additional Dimensions
- **Concurrent API requests:** **MEASURED** (above — `40/40` `200 OK`, `0` errors).
- **ML inference latency:** **MEASURED** (above — `PureNumpyIsolationPipeline`, 50 flows).
- **WebSocket message delivery latency:** **NOT MEASURED** (functional delivery verified in Phase 13/14 E2E; sub-ms timing benchmark deferred).
- **CPU / RSS memory under sustained load:** **NOT MEASURED** (single-host dev benchmark only).

## 3. Observations & Bottlenecks

1. **ReportLab PDF Generation (`52.37 ms` p50 / `80.83 ms` p95):** Highest per-request latency among tested endpoints, still well under 100 ms for small reports. Large reports are bounded at `200` rendered PDF rows to protect memory and response times.
2. **Batch Alert Evaluation (`185.07 ms` for 200 flows):** Executes per-flow nested savepoints (`IntegrityError`-safe) and audit writes. Scales linearly for small/medium batches; high-volume ingestion (>5,000 rows) would benefit from bulk insert/upsert optimizations in a future phase.
3. **Analytics Queries (`~14 ms` p50):** Currently load up to `2000` bounded rows into Python for timezone-aware bucketing. At enterprise scale (millions of rows), migrate bucketing to PostgreSQL `date_trunc(..., timestamp AT TIME ZONE :tz)` with covering indexes.

## 4. Limitations

- These benchmarks reflect a single-host local development environment with 200 synthetic flows — **not** multi-node production load testing or concurrent stress testing under thousands of users.
- Production deployment architecture (Docker, Gunicorn/Uvicorn workers, Redis pub/sub, backup/retention) is deferred to **Phase 17**.
