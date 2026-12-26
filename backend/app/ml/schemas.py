from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class DatasetReadinessResponse(BaseModel):
    flow_count: int
    batch_count: int
    event_count: int
    feature_schema_version: str
    feature_columns: list[str]
    protocols: dict[str, int]
    missing_counts: dict[str, int]
    labels_available: bool = False
    label_status: str = "NO LABELED TRAINING DATA AVAILABLE"
    isolation_forest_ready: bool
    min_training_samples: int
    notes: list[str]


class TrainIsolationForestRequest(BaseModel):
    n_estimators: int = Field(default=100, ge=20, le=500)
    contamination: float = Field(default=0.1, gt=0.0, le=0.5)
    max_features: float = Field(default=1.0, gt=0.1, le=1.0)
    random_state: int = Field(default=42, ge=0, le=2_147_483_647)
    batch_id: str | None = Field(default=None, max_length=64)


class TrainingRunResponse(BaseModel):
    run_id: str
    algorithm: str
    status: str
    feature_schema_version: str
    hyperparameters: dict[str, Any]
    random_seed: int
    train_sample_count: int
    validation_sample_count: int
    test_sample_count: int
    evaluation: dict[str, Any]
    batch_filter: str | None = None
    failure_reason: str | None = None
    started_at: datetime
    completed_at: datetime | None = None


class ModelVersionResponse(BaseModel):
    model_id: str
    run_id: str
    algorithm: str
    version: str
    feature_schema_version: str
    artifact_checksum: str
    hyperparameters: dict[str, Any]
    evaluation: dict[str, Any]
    is_active: bool
    created_at: datetime


class InferenceFlowInput(BaseModel):
    flow_id: str | None = Field(default=None, max_length=80)
    source_port: int | None = Field(default=None, ge=0, le=65535)
    dest_port: int | None = Field(default=None, ge=0, le=65535)
    protocol: str = Field(min_length=1, max_length=16)
    duration_sec: float | None = Field(default=None, ge=0)
    bytes_in: int | None = Field(default=None, ge=0)
    bytes_out: int | None = Field(default=None, ge=0)
    packets_in: int | None = Field(default=None, ge=0)
    packets_out: int | None = Field(default=None, ge=0)


class PredictResponse(BaseModel):
    prediction_id: str | None = None
    model_id: str
    model_version: str
    algorithm: str
    flow_id: str | None = None
    prediction_label: Literal["ANOMALOUS", "NORMAL"]
    raw_score: float
    threshold: float
    score_direction: str = "Lower decision_function values indicate stronger anomaly signal (negative = ANOMALOUS)."
    feature_schema_version: str
    provenance: str = "ml_isolation_forest"
    created_at: datetime


class BatchPredictRequest(BaseModel):
    batch_id: str | None = Field(default=None, max_length=64)
    limit: int = Field(default=100, ge=1, le=500)


class BatchPredictResponse(BaseModel):
    model_id: str
    model_version: str
    evaluated_count: int
    anomalous_count: int
    normal_count: int
    predictions: list[PredictResponse]
