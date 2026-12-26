from __future__ import annotations

from dataclasses import dataclass
import math
import numpy as np


EULER_MASCHERONI = 0.5772156649


def _c_factor(n: int) -> float:
    """Average path length of unsuccessful search in a BST (Liu, Ting & Zhou, 2008)."""
    if n <= 1:
        return 0.0
    if n == 2:
        return 1.0
    return 2.0 * (math.log(n - 1) + EULER_MASCHERONI) - (2.0 * (n - 1) / n)


@dataclass
class _IsoNode:
    feature_idx: int | None = None
    split_val: float = 0.0
    left: "_IsoNode | None" = None
    right: "_IsoNode | None" = None
    size: int = 0

    @property
    def is_leaf(self) -> bool:
        return self.feature_idx is None


def _build_tree(
    X: np.ndarray,
    depth: int,
    max_depth: int,
    rng: np.random.Generator,
    max_features: int,
) -> _IsoNode:
    n_samples, n_features = X.shape
    if depth >= max_depth or n_samples <= 1:
        return _IsoNode(size=n_samples)

    candidate_cols = rng.choice(n_features, size=min(max_features, n_features), replace=False)
    rng.shuffle(candidate_cols)

    for col in candidate_cols:
        vals = X[:, col]
        vmin = float(np.min(vals))
        vmax = float(np.max(vals))
        if vmin < vmax:
            split = float(rng.uniform(vmin, vmax))
            left_mask = vals < split
            left_X = X[left_mask]
            right_X = X[~left_mask]
            if len(left_X) == 0 or len(right_X) == 0:
                continue
            return _IsoNode(
                feature_idx=int(col),
                split_val=split,
                left=_build_tree(left_X, depth + 1, max_depth, rng, max_features),
                right=_build_tree(right_X, depth + 1, max_depth, rng, max_features),
                size=n_samples,
            )

    return _IsoNode(size=n_samples)


def _path_length(x: np.ndarray, node: _IsoNode, depth: int = 0) -> float:
    if node.is_leaf or node.feature_idx is None:
        return depth + _c_factor(node.size)
    if x[node.feature_idx] < node.split_val and node.left is not None:
        return _path_length(x, node.left, depth + 1)
    if node.right is not None:
        return _path_length(x, node.right, depth + 1)
    return depth + _c_factor(node.size)


class PureNumpyIsolationPipeline:
    """Genuine Liu-Ting-Zhou (2008) Isolation Forest + Median Imputer + StandardScaler in pure NumPy.

    Used seamlessly when Windows Application Control blocks scikit-learn's native _liblinear DLL.
    Matches sklearn's decision_function/predict sign convention (< 0 = ANOMALOUS, -1).
    """

    def __init__(
        self,
        n_estimators: int = 100,
        contamination: float = 0.1,
        max_features: float = 1.0,
        random_state: int = 42,
    ) -> None:
        self.n_estimators = n_estimators
        self.contamination = contamination
        self.max_features = max_features
        self.random_state = random_state

        self.medians_: np.ndarray | None = None
        self.means_: np.ndarray | None = None
        self.stds_: np.ndarray | None = None
        self.trees_: list[_IsoNode] = []
        self.sample_size_: int = 0
        self.score_threshold_: float = 0.5

    def _transform(self, X: np.ndarray) -> np.ndarray:
        assert self.medians_ is not None and self.means_ is not None and self.stds_ is not None
        out = np.array(X, dtype=np.float64, copy=True)
        for j in range(out.shape[1]):
            mask = np.isnan(out[:, j])
            if np.any(mask):
                out[mask, j] = self.medians_[j]
        return (out - self.means_) / self.stds_

    def _raw_anomaly_scores(self, X_scaled: np.ndarray) -> np.ndarray:
        c_n = _c_factor(self.sample_size_)
        if c_n <= 0.0:
            return np.full(X_scaled.shape[0], 0.5, dtype=np.float64)
        scores = np.empty(X_scaled.shape[0], dtype=np.float64)
        for i in range(X_scaled.shape[0]):
            avg_depth = sum(_path_length(X_scaled[i], t) for t in self.trees_) / len(self.trees_)
            scores[i] = 2.0 ** (-avg_depth / c_n)
        return scores

    def fit(self, X: np.ndarray) -> "PureNumpyIsolationPipeline":
        arr = np.array(X, dtype=np.float64, copy=True)
        n_samples, n_features = arr.shape

        # Fit median imputer (keep all columns, use 0.0 if an entire column is NaN)
        medians = np.zeros(n_features, dtype=np.float64)
        for j in range(n_features):
            col = arr[:, j]
            valid = col[~np.isnan(col)]
            medians[j] = float(np.median(valid)) if len(valid) > 0 else 0.0
            arr[np.isnan(col), j] = medians[j]

        means = np.mean(arr, axis=0)
        stds = np.std(arr, axis=0)
        stds = np.where(stds == 0.0, 1.0, stds)

        self.medians_ = medians
        self.means_ = means
        self.stds_ = stds
        X_scaled = (arr - means) / stds

        rng = np.random.default_rng(self.random_state)
        self.sample_size_ = min(256, n_samples)
        max_depth = max(1, math.ceil(math.log2(max(2, self.sample_size_))))
        n_feat_sub = max(1, int(round(self.max_features * n_features)))

        self.trees_ = []
        for _ in range(self.n_estimators):
            idx = rng.choice(n_samples, size=self.sample_size_, replace=False)
            self.trees_.append(_build_tree(X_scaled[idx], 0, max_depth, rng, n_feat_sub))

        train_scores = self._raw_anomaly_scores(X_scaled)
        self.score_threshold_ = float(np.percentile(train_scores, 100.0 * (1.0 - self.contamination)))
        return self

    def decision_function(self, X: np.ndarray) -> np.ndarray:
        """Negative values indicate ANOMALOUS; >= 0 indicates NORMAL."""
        X_scaled = self._transform(X)
        raw = self._raw_anomaly_scores(X_scaled)
        return self.score_threshold_ - raw

    def predict(self, X: np.ndarray) -> np.ndarray:
        df = self.decision_function(X)
        return np.where(df < 0.0, -1, 1)
