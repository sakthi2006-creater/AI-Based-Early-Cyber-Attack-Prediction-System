import { apiRequest } from "./client";

export interface DatasetReadiness {
  flow_count: number;
  batch_count: number;
  event_count: number;
  feature_schema_version: string;
  feature_columns: string[];
  protocols: Record<string, number>;
  missing_counts: Record<string, number>;
  labels_available: boolean;
  label_status: string;
  isolation_forest_ready: boolean;
  min_training_samples: number;
  notes: string[];
}

export interface MLModelVersion {
  model_id: string;
  run_id: string;
  algorithm: string;
  version: string;
  feature_schema_version: string;
  artifact_checksum: string;
  hyperparameters: Record<string, unknown>;
  evaluation: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
}

export interface TrainIsolationForestInput {
  n_estimators: number;
  contamination: number;
  max_features: number;
  random_state: number;
}

export function fetchMlDatasetReadiness() {
  return apiRequest<DatasetReadiness>("/ml/dataset/readiness");
}

export function fetchMlModels() {
  return apiRequest<MLModelVersion[]>("/ml/models");
}

export function trainIsolationForestModel(payload: TrainIsolationForestInput, csrfToken: string | null) {
  return apiRequest<MLModelVersion>("/ml/train/isolation-forest", {
    method: "POST",
    body: payload,
    csrfToken,
  });
}

export function activateMlModel(modelId: string, csrfToken: string | null) {
  return apiRequest<MLModelVersion>(`/ml/models/${encodeURIComponent(modelId)}/activate`, {
    method: "POST",
    csrfToken,
  });
}
