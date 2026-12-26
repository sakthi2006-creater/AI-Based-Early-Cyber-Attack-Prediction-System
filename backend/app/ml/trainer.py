from __future__ import annotations

import hashlib
import json
from pathlib import Path
import time
from typing import Any
import uuid

import joblib
import numpy as np
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppError
from app.db.base import utc_now
from app.db.models import IngestionBatch, MLModelVersion, MLTrainingRun, NetworkFlow
from app.ml.features import FEATURE_COLUMNS, FEATURE_SCHEMA_VERSION, extract_flow_features
from app.ml.isolation_forest import PureNumpyIsolationPipeline
from app.ml.schemas import TrainIsolationForestRequest
from app.services.audit_service import record_audit_event


def _resolve_artifact_dir(settings: Settings) -> Path:
    base = Path(__file__).resolve().parents[2]
    target = (base / settings.ml_artifact_dir).resolve()
    target.mkdir(parents=True, exist_ok=True)
    return target


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def safe_load_artifact(settings: Settings, artifact_filename: str, expected_checksum: str) -> Any:
    """Safely load a trusted joblib artifact after strict path containment & SHA-256 verification."""
    if "/" in artifact_filename or "\\" in artifact_filename or ".." in artifact_filename:
        raise AppError("INVALID_ARTIFACT_PATH", "Artifact filename contains invalid characters.", status_code=400)
    artifact_dir = _resolve_artifact_dir(settings)
    candidate = (artifact_dir / artifact_filename).resolve()
    if candidate.parent != artifact_dir:
        raise AppError("INVALID_ARTIFACT_PATH", "Artifact path escapes configured storage root.", status_code=403)
    if not candidate.exists():
        raise AppError("ARTIFACT_NOT_FOUND", "Serialized model artifact file is missing.", status_code=404)
    actual_checksum = _sha256_file(candidate)
    if actual_checksum != expected_checksum:
        raise AppError(
            "ARTIFACT_CHECKSUM_MISMATCH",
            "Model artifact checksum verification failed. Refusing to load untrusted artifact.",
            status_code=500,
        )
    return joblib.load(candidate)


def _create_isolation_forest_pipeline(params: TrainIsolationForestRequest) -> tuple[Any, str]:
    """Use scikit-learn IsolationForest when permitted by host OS, else pure-NumPy Liu-Ting-Zhou (2008)."""
    try:
        from sklearn.ensemble import IsolationForest
        from sklearn.impute import SimpleImputer
        from sklearn.pipeline import Pipeline
        from sklearn.preprocessing import StandardScaler

        pipeline = Pipeline([
            ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
            ("scaler", StandardScaler()),
            (
                "model",
                IsolationForest(
                    n_estimators=params.n_estimators,
                    contamination=params.contamination,
                    max_features=params.max_features,
                    random_state=params.random_state,
                ),
            ),
        ])
        return pipeline, "sklearn_isolation_forest"
    except ImportError:
        return (
            PureNumpyIsolationPipeline(
                n_estimators=params.n_estimators,
                contamination=params.contamination,
                max_features=params.max_features,
                random_state=params.random_state,
            ),
            "numpy_isolation_forest_liu2008",
        )


def train_isolation_forest(
    db: Session,
    *,
    params: TrainIsolationForestRequest,
    actor_id: str,
    actor_email: str,
    request_id: str | None,
    settings: Settings,
) -> tuple[MLTrainingRun, MLModelVersion]:
    """Train a genuine Isolation Forest pipeline on persisted PostgreSQL NetworkFlow rows."""
    stmt = select(NetworkFlow)
    if params.batch_id:
        batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == params.batch_id)).scalar_one_or_none()
        if batch is None:
            raise AppError("NOT_FOUND", f"Ingestion batch '{params.batch_id}' not found.", status_code=404)
        stmt = stmt.where(NetworkFlow.batch_pk == batch.id)

    flows = db.execute(stmt.limit(settings.ml_max_training_samples)).scalars().all()
    if len(flows) < settings.ml_min_training_samples:
        raise AppError(
            "INSUFFICIENT_DATA",
            (
                f"Need at least {settings.ml_min_training_samples} persisted network flows to train Isolation Forest "
                f"(found {len(flows)}). Ingest offline network data in WATCH first."
            ),
            status_code=400,
        )

    run_id = f"RUN-{utc_now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    hyperparams = {
        "n_estimators": params.n_estimators,
        "contamination": params.contamination,
        "max_features": params.max_features,
        "random_state": params.random_state,
    }
    run = MLTrainingRun(
        run_id=run_id,
        algorithm="isolation_forest",
        status="Training",
        feature_schema_version=FEATURE_SCHEMA_VERSION,
        hyperparameters_json=json.dumps(hyperparams),
        random_seed=params.random_state,
        train_sample_count=len(flows),
        batch_filter=params.batch_id,
        created_by=actor_id,
    )
    db.add(run)
    db.flush()

    start_time = time.perf_counter()
    try:
        X = np.array([extract_flow_features(f) for f in flows], dtype=np.float64)
        pipeline, engine_name = _create_isolation_forest_pipeline(params)
        pipeline.fit(X)
        scores = pipeline.decision_function(X)
        preds = pipeline.predict(X)
        duration_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

        anomalous_count = int(np.sum(preds == -1))
        evaluation = {
            "engine": engine_name,
            "evaluation_type": "unsupervised_anomaly_statistics",
            "note": "Unsupervised model — no ground-truth labels; accuracy/precision/recall/F1 are intentionally NOT computed.",
            "evaluated_flows": len(flows),
            "anomalous_predictions": anomalous_count,
            "normal_predictions": len(flows) - anomalous_count,
            "anomaly_rate": round(anomalous_count / len(flows), 4),
            "threshold": 0.0,
            "score_direction": "Lower decision_function values indicate stronger anomaly signal (< 0 = ANOMALOUS).",
            "score_min": round(float(np.min(scores)), 6),
            "score_max": round(float(np.max(scores)), 6),
            "score_mean": round(float(np.mean(scores)), 6),
            "score_p05": round(float(np.percentile(scores, 5)), 6),
            "score_p95": round(float(np.percentile(scores, 95)), 6),
            "training_duration_ms": duration_ms,
            "feature_columns": list(FEATURE_COLUMNS),
        }

        existing_count = int(
            db.execute(select(func.count(MLModelVersion.id)).where(MLModelVersion.algorithm == "isolation_forest")).scalar_one()
        )
        version = f"v{existing_count + 1}.0.0"
        model_id = f"MDL-IF-{existing_count + 1:03d}"
        artifact_filename = f"{model_id}_{run_id}.joblib"
        artifact_dir = _resolve_artifact_dir(settings)
        artifact_path = (artifact_dir / artifact_filename).resolve()
        joblib.dump(pipeline, artifact_path)
        checksum = _sha256_file(artifact_path)

        model = MLModelVersion(
            model_id=model_id,
            run_pk=run.id,
            algorithm="isolation_forest",
            version=version,
            feature_schema_version=FEATURE_SCHEMA_VERSION,
            artifact_filename=artifact_filename,
            artifact_checksum=checksum,
            hyperparameters_json=json.dumps({**hyperparams, "engine": engine_name}),
            evaluation_json=json.dumps(evaluation),
            is_active=False,
            created_by=actor_id,
        )
        db.add(model)

        run.status = "Completed"
        run.evaluation_json = json.dumps(evaluation)
        run.completed_at = utc_now()

        record_audit_event(
            db,
            action_type="ml.model_trained",
            entity_type="ml_model",
            entity_id=model.model_id,
            actor_id=actor_id,
            actor_email=actor_email,
            outcome="success",
            request_id=request_id,
            metadata={"algorithm": "isolation_forest", "engine": engine_name, "samples": len(flows), "version": version, "run_id": run_id},
        )
        db.flush()
        return run, model
    except Exception as exc:
        run.status = "Failed"
        run.failure_reason = str(exc)[:500]
        run.completed_at = utc_now()
        record_audit_event(
            db,
            action_type="ml.training_failed",
            entity_type="ml_training_run",
            entity_id=run_id,
            actor_id=actor_id,
            actor_email=actor_email,
            outcome="failure",
            request_id=request_id,
            metadata={"error": type(exc).__name__},
        )
        db.flush()
        raise
