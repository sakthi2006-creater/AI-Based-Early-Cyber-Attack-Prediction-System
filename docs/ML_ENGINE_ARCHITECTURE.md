# CYBERSHIELD AI 2.0 — Genuine ML Engine Architecture (Phase 12)

## Environment & Libraries

- Python `3.14.3`
- `numpy 2.5.5`, `pandas 3.1.2`, `scikit-learn 1.10.0`, `joblib 1.6.0`

## Actual Dataset Inspection (`cybershield_ai`)

- `network_flows`: `0` rows
- `imported_network_events`: `0` rows
- `ingestion_batches`: `0` rows
- **Ground-Truth Labels:** None (`NO LABELED TRAINING DATA AVAILABLE`). Supervised classification intentionally remains unavailable until verified ground-truth labels exist.

## Feature Schema (`flow_v1`)

Ordered deterministic numeric vector (`backend/app/ml/features.py`) — excludes raw IPs, record IDs, batch IDs, and filenames:

`source_port`, `dest_port`, `duration_sec`, `bytes_in`, `bytes_out`, `packets_in`, `packets_out`, `total_bytes`, `total_packets`, `bytes_ratio`, `is_tcp`, `is_udp`, `is_icmp`

Missing optional numerics remain `NaN` and are imputed via `SimpleImputer(strategy="median", keep_empty_features=True)` inside the fitted scikit-learn `Pipeline`.

## Training & Artifact Security

- **Algorithm:** `sklearn.ensemble.IsolationForest` with `StandardScaler` inside a reproducible `Pipeline` (`random_state` persisted).
- **Evaluation:** Unsupervised statistics ONLY (`evaluated_flows`, `anomalous_predictions`, `normal_predictions`, `anomaly_rate`, `threshold=0.0`, score distribution). No fabricated accuracy/precision/recall/F1.
- **Storage:** Private directory `backend/ml_artifacts/` (gitignored, outside `dist/` and `public/`), verified by SHA-256 checksum & strict path containment before `joblib.load()`.

## Database Schema (`0004_phase12_ml_engine`)

- `ml_training_runs`
- `ml_models`
- `ml_predictions` (`UNIQUE(model_pk, flow_id)`)

## API Endpoints (`/api/v1/ml`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/dataset/readiness` | `ml:read` | Honest flow count, missingness & label status |
| `POST` | `/train/isolation-forest` | `ml:train` | Train genuine sklearn IsolationForest & save artifact |
| `POST` | `/train/supervised` | `ml:train` | Returns `400 NO_LABELED_TRAINING_DATA` honestly |
| `GET` | `/runs` | `ml:read` | List training runs |
| `GET` | `/models` | `ml:read` | List registered model versions |
| `POST` | `/models/{model_id}/activate` | `ml:model:activate` | Activate model version (`super_admin`, `security_admin`) |
| `POST` | `/predict` | `ml:inference` | Single flow anomaly prediction |
| `POST` | `/predict/batch` | `ml:inference` | Batch inference & persist `ml_predictions` |
