from __future__ import annotations

import uuid

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppError
from app.db.base import utc_now
from app.db.models import IngestionBatch, MLModelVersion, MLPrediction, NetworkFlow
from app.ml.features import FEATURE_SCHEMA_VERSION, extract_dict_features, extract_flow_features
from app.ml.schemas import BatchPredictResponse, InferenceFlowInput, PredictResponse
from app.ml.trainer import safe_load_artifact


def _get_active_model(db: Session, algorithm: str = "isolation_forest") -> MLModelVersion:
    model = db.execute(
        select(MLModelVersion)
        .where(MLModelVersion.algorithm == algorithm, MLModelVersion.is_active.is_(True))
        .order_by(MLModelVersion.created_at.desc())
    ).scalar_one_or_none()
    if model is None:
        raise AppError(
            "NO_ACTIVE_MODEL",
            f"No active '{algorithm}' model is currently activated. Train and activate a model in ML Laboratory first.",
            status_code=404,
        )
    if model.feature_schema_version != FEATURE_SCHEMA_VERSION:
        raise AppError(
            "SCHEMA_MISMATCH",
            f"Active model expects feature schema '{model.feature_schema_version}', but current runtime uses '{FEATURE_SCHEMA_VERSION}'.",
            status_code=409,
        )
    return model


def predict_single_flow(
    db: Session,
    payload: InferenceFlowInput,
    settings: Settings,
) -> PredictResponse:
    model = _get_active_model(db)
    pipeline = safe_load_artifact(settings, model.artifact_filename, model.artifact_checksum)
    vec = np.array([extract_dict_features(payload.model_dump())], dtype=np.float64)
    score = float(pipeline.decision_function(vec)[0])
    pred = int(pipeline.predict(vec)[0])
    label = "ANOMALOUS" if pred == -1 else "NORMAL"
    return PredictResponse(
        model_id=model.model_id,
        model_version=model.version,
        algorithm=model.algorithm,
        flow_id=payload.flow_id,
        prediction_label=label,  # type: ignore[arg-type]
        raw_score=round(score, 6),
        threshold=0.0,
        feature_schema_version=model.feature_schema_version,
        created_at=utc_now(),
    )


def run_batch_inference(
    db: Session,
    *,
    batch_id: str | None,
    limit: int,
    settings: Settings,
) -> BatchPredictResponse:
    model = _get_active_model(db)
    pipeline = safe_load_artifact(settings, model.artifact_filename, model.artifact_checksum)

    stmt = select(NetworkFlow)
    if batch_id:
        batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == batch_id)).scalar_one_or_none()
        if batch is None:
            raise AppError("NOT_FOUND", f"Ingestion batch '{batch_id}' not found.", status_code=404)
        stmt = stmt.where(NetworkFlow.batch_pk == batch.id)

    flows = db.execute(stmt.order_by(NetworkFlow.timestamp.desc()).limit(limit)).scalars().all()
    if not flows:
        return BatchPredictResponse(
            model_id=model.model_id,
            model_version=model.version,
            evaluated_count=0,
            anomalous_count=0,
            normal_count=0,
            predictions=[],
        )

    X = np.array([extract_flow_features(f) for f in flows], dtype=np.float64)
    scores = pipeline.decision_function(X)
    preds = pipeline.predict(X)

    results: list[PredictResponse] = []
    anomalous_count = 0
    for flow, raw_score, pred in zip(flows, scores, preds):
        label = "ANOMALOUS" if int(pred) == -1 else "NORMAL"
        if label == "ANOMALOUS":
            anomalous_count += 1

        existing = db.execute(
            select(MLPrediction).where(MLPrediction.model_pk == model.id, MLPrediction.flow_id == flow.flow_id)
        ).scalar_one_or_none()
        if existing is None:
            existing = MLPrediction(
                prediction_id=f"PRD-{uuid.uuid4().hex[:10].upper()}",
                model_pk=model.id,
                flow_id=flow.flow_id,
                prediction_label=label,
                raw_score=round(float(raw_score), 6),
                threshold=0.0,
                feature_schema_version=model.feature_schema_version,
                provenance="ml_isolation_forest",
            )
            db.add(existing)
            db.flush()

        results.append(
            PredictResponse(
                prediction_id=existing.prediction_id,
                model_id=model.model_id,
                model_version=model.version,
                algorithm=model.algorithm,
                flow_id=flow.flow_id,
                prediction_label=existing.prediction_label,  # type: ignore[arg-type]
                raw_score=existing.raw_score,
                threshold=existing.threshold,
                feature_schema_version=existing.feature_schema_version,
                created_at=existing.created_at,
            )
        )

    return BatchPredictResponse(
        model_id=model.model_id,
        model_version=model.version,
        evaluated_count=len(results),
        anomalous_count=anomalous_count,
        normal_count=len(results) - anomalous_count,
        predictions=results,
    )
