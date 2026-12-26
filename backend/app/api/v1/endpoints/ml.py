from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_permission
from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.db.models import MLModelVersion, MLTrainingRun
from app.db.session import get_db
from app.ml.dataset_service import inspect_dataset_readiness
from app.ml.inference_service import predict_single_flow, run_batch_inference
from app.ml.schemas import (
    BatchPredictRequest,
    BatchPredictResponse,
    DatasetReadinessResponse,
    InferenceFlowInput,
    ModelVersionResponse,
    PredictResponse,
    TrainIsolationForestRequest,
    TrainingRunResponse,
)
from app.ml.trainer import train_isolation_forest
from app.services.audit_service import record_audit_event

router = APIRouter(prefix="/ml", tags=["Machine Learning"])


def _run_to_response(r: MLTrainingRun) -> TrainingRunResponse:
    return TrainingRunResponse(
        run_id=r.run_id,
        algorithm=r.algorithm,
        status=r.status,
        feature_schema_version=r.feature_schema_version,
        hyperparameters=json.loads(r.hyperparameters_json or "{}"),
        random_seed=r.random_seed,
        train_sample_count=r.train_sample_count,
        validation_sample_count=r.validation_sample_count,
        test_sample_count=r.test_sample_count,
        evaluation=json.loads(r.evaluation_json or "{}"),
        batch_filter=r.batch_filter,
        failure_reason=r.failure_reason,
        started_at=r.started_at,
        completed_at=r.completed_at,
    )


def _model_to_response(m: MLModelVersion, run_id: str) -> ModelVersionResponse:
    return ModelVersionResponse(
        model_id=m.model_id,
        run_id=run_id,
        algorithm=m.algorithm,
        version=m.version,
        feature_schema_version=m.feature_schema_version,
        artifact_checksum=m.artifact_checksum,
        hyperparameters=json.loads(m.hyperparameters_json or "{}"),
        evaluation=json.loads(m.evaluation_json or "{}"),
        is_active=m.is_active,
        created_at=m.created_at,
    )


@router.get("/dataset/readiness", response_model=DatasetReadinessResponse, summary="Inspect PostgreSQL dataset readiness")
def get_dataset_readiness(
    _auth: AuthContext = Depends(require_permission("ml:read")),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> DatasetReadinessResponse:
    return inspect_dataset_readiness(db, settings)


@router.post("/train/isolation-forest", response_model=ModelVersionResponse, status_code=201, summary="Train real sklearn Isolation Forest")
def train_if_endpoint(
    payload: TrainIsolationForestRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("ml:train")),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ModelVersionResponse:
    run, model = train_isolation_forest(
        db,
        params=payload,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        request_id=getattr(request.state, "request_id", None),
        settings=settings,
    )
    return _model_to_response(model, run.run_id)


@router.post("/train/supervised", summary="Supervised classifier endpoint (honest label check)")
def train_supervised_unavailable(
    _auth: AuthContext = Depends(require_permission("ml:train")),
) -> None:
    raise AppError(
        "NO_LABELED_TRAINING_DATA",
        "NO LABELED TRAINING DATA AVAILABLE: supervised model training requires verified ground-truth attack labels. Suricata alerts and rule-engine scores are not ground truth.",
        status_code=400,
    )


@router.get("/runs", response_model=list[TrainingRunResponse], summary="List ML training runs")
def list_training_runs(
    _auth: AuthContext = Depends(require_permission("ml:read")),
    db: Session = Depends(get_db),
) -> list[TrainingRunResponse]:
    rows = db.execute(select(MLTrainingRun).order_by(MLTrainingRun.started_at.desc()).limit(50)).scalars().all()
    return [_run_to_response(r) for r in rows]


@router.get("/models", response_model=list[ModelVersionResponse], summary="List registered ML model versions")
def list_models(
    _auth: AuthContext = Depends(require_permission("ml:read")),
    db: Session = Depends(get_db),
) -> list[ModelVersionResponse]:
    rows = db.execute(select(MLModelVersion).order_by(MLModelVersion.created_at.desc())).scalars().all()
    run_map = {
        r.id: r.run_id
        for r in db.execute(select(MLTrainingRun.id, MLTrainingRun.run_id)).all()
    }
    return [_model_to_response(m, run_map.get(m.run_pk, "unknown")) for m in rows]


@router.post("/models/{model_id}/activate", response_model=ModelVersionResponse, summary="Activate a registered model version")
def activate_model(
    model_id: str,
    request: Request,
    auth: AuthContext = Depends(require_permission("ml:model:activate")),
    db: Session = Depends(get_db),
) -> ModelVersionResponse:
    target = db.execute(select(MLModelVersion).where(MLModelVersion.model_id == model_id)).scalar_one_or_none()
    if target is None:
        raise AppError("NOT_FOUND", "Model version not found.", status_code=404)
    others = db.execute(
        select(MLModelVersion).where(MLModelVersion.algorithm == target.algorithm, MLModelVersion.is_active.is_(True))
    ).scalars().all()
    for other in others:
        other.is_active = False
    target.is_active = True

    record_audit_event(
        db,
        action_type="ml.model_activated",
        entity_type="ml_model",
        entity_id=target.model_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"algorithm": target.algorithm, "version": target.version},
    )
    run = db.execute(select(MLTrainingRun).where(MLTrainingRun.id == target.run_pk)).scalar_one()
    return _model_to_response(target, run.run_id)


@router.post("/predict", response_model=PredictResponse, summary="Run real Isolation Forest inference on a single flow")
def predict_endpoint(
    payload: InferenceFlowInput,
    _auth: AuthContext = Depends(require_permission("ml:inference")),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PredictResponse:
    return predict_single_flow(db, payload, settings)


@router.post("/predict/batch", response_model=BatchPredictResponse, summary="Run batch inference on persisted PostgreSQL flows")
def predict_batch_endpoint(
    payload: BatchPredictRequest,
    _auth: AuthContext = Depends(require_permission("ml:inference")),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> BatchPredictResponse:
    return run_batch_inference(db, batch_id=payload.batch_id, limit=payload.limit, settings=settings)
