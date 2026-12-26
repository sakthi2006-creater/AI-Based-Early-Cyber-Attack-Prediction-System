# CYBERSHIELD AI 2.0 — ML Laboratory Specification

> **Route:** `/detect/ml-lab`  
> **Phase 5 Status:** Preparation foundation only — training not connected.

## 1. Current Capabilities (Phase 5)
- Local `.csv` upload (max `2 MB`) with column extraction, type inference (`numeric`, `string`, `mixed`), missing-value counts, sample previews, and interactive feature checkboxes.
- Planned model catalog: **Isolation Forest** (unsupervised), **Random Forest** (supervised), and **Gradient Boosting** (supervised).
- Honest `NOT YET TRAINED` evaluation grid (`Precision`, `Recall`, `F1-Score`, `Accuracy`, `Confusion Matrix`, `ROC-AUC`, `PR-AUC`).

## 2. Phase 12 Integration Plan
- Connect dataset upload to FastAPI backend (`/api/v1/ml/datasets`).
- Implement genuine scikit-learn pipelines (leakage prevention, reproducible seeds, class balancing, `joblib` versioned artifacts).
- Populate evaluation metrics strictly from completed validation runs.
