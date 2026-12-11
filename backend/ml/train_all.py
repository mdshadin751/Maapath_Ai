"""Train calibrated XGBoost + LightGBM ensembles with SHAP explainers for Maternal & Fetal Risk."""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
from typing import Any, Dict

import joblib
from lightgbm import LGBMClassifier
import numpy as np
import pandas as pd
import shap
from sklearn.calibration import CalibratedClassifierCV
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.config import settings  # noqa: E402


def _resolve_maternal_csv(data_dir: Path) -> Path:
    for candidate in ("Dataset - Updated.csv", "high_risk_pregnancy.csv"):
        p = data_dir / candidate
        if p.exists():
            return p
    raise FileNotFoundError(f"Maternal risk CSV not found in {data_dir}")


def train_maternal_risk_model(data_dir: Path, artifacts_dir: Path) -> Dict[str, Any]:
    """Train Model A on high-risk pregnancy CSV (dedup, stratified split, Calibrated XGB+LGBM + SHAP)."""
    csv_path = _resolve_maternal_csv(data_dir)
    df = pd.read_csv(csv_path)

    # Clean & deduplicate
    df = df.dropna(subset=["Risk Level"]).copy()
    df["Risk Level"] = df["Risk Level"].astype(str).str.strip()
    df = df[df["Risk Level"].isin(["High", "Low"])].drop_duplicates().reset_index(drop=True)

    feature_names = [col for col in df.columns if col != "Risk Level"]
    X = df[feature_names].apply(pd.to_numeric, errors="coerce")
    y = (df["Risk Level"] == "High").astype(int).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    imputer = SimpleImputer(strategy="median")
    X_train_imp = imputer.fit_transform(X_train)
    X_test_imp = imputer.transform(X_test)
    medians = {
        col: float(val) for col, val in zip(feature_names, imputer.statistics_)
    }

    xgb_base = XGBClassifier(
        n_estimators=180,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        eval_metric="logloss",
        random_state=42,
        n_jobs=2,
    )
    lgbm_base = LGBMClassifier(
        n_estimators=180,
        max_depth=5,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        verbose=-1,
        n_jobs=2,
    )

    xgb_cal = CalibratedClassifierCV(xgb_base, method="sigmoid", cv=5)
    lgbm_cal = CalibratedClassifierCV(lgbm_base, method="sigmoid", cv=5)
    xgb_cal.fit(X_train_imp, y_train)
    lgbm_cal.fit(X_train_imp, y_train)

    # Standalone booster for fast TreeExplainer SHAP explanations
    shap_xgb = XGBClassifier(
        n_estimators=180,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        eval_metric="logloss",
        random_state=42,
        n_jobs=2,
    )
    shap_xgb.fit(X_train_imp, y_train)
    explainer = shap.TreeExplainer(shap_xgb)

    p_xgb = xgb_cal.predict_proba(X_test_imp)[:, 1]
    p_lgbm = lgbm_cal.predict_proba(X_test_imp)[:, 1]
    p_ens = 0.5 * p_xgb + 0.5 * p_lgbm
    preds = (p_ens >= 0.5).astype(int)

    metrics = {
        "dataset": csv_path.name,
        "rows_after_dedup": int(len(df)),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, p_ens)), 4),
        "f1": round(float(f1_score(y_test, preds)), 4),
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    out_path = artifacts_dir / "maternal_risk.joblib"
    bundle = {
        "model_type": "calibrated_xgb_lgbm_ensemble",
        "feature_names": feature_names,
        "medians": medians,
        "imputer": imputer,
        "xgb_calibrated": xgb_cal,
        "lgbm_calibrated": lgbm_cal,
        "shap_model": shap_xgb,
        "shap_explainer": explainer,
        "metrics": metrics,
    }
    joblib.dump(bundle, out_path)
    return metrics


def train_fetal_health_model(data_dir: Path, artifacts_dir: Path) -> Dict[str, Any]:
    """Train Model B on data/fetal_health.csv (dedup, stratified split, Calibrated XGB+LGBM + SHAP)."""
    csv_path = data_dir / "fetal_health.csv"
    if not csv_path.exists():
        raise FileNotFoundError(f"Fetal health CSV not found: {csv_path}")

    df = pd.read_csv(csv_path).drop_duplicates().reset_index(drop=True)
    feature_names = [col for col in df.columns if col != "fetal_health"]
    X = df[feature_names].apply(pd.to_numeric, errors="coerce")
    # 1.0 -> 0 (Normal), 2.0 -> 1 (Suspect), 3.0 -> 2 (Pathological)
    y = (df["fetal_health"].astype(float).astype(int) - 1).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    imputer = SimpleImputer(strategy="median")
    X_train_imp = imputer.fit_transform(X_train)
    X_test_imp = imputer.transform(X_test)
    medians = {
        col: float(val) for col, val in zip(feature_names, imputer.statistics_)
    }

    xgb_base = XGBClassifier(
        n_estimators=180,
        max_depth=5,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=2,
    )
    lgbm_base = LGBMClassifier(
        n_estimators=180,
        max_depth=6,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        verbose=-1,
        n_jobs=2,
    )

    xgb_cal = CalibratedClassifierCV(xgb_base, method="sigmoid", cv=5)
    lgbm_cal = CalibratedClassifierCV(lgbm_base, method="sigmoid", cv=5)
    xgb_cal.fit(X_train_imp, y_train)
    lgbm_cal.fit(X_train_imp, y_train)

    shap_xgb = XGBClassifier(
        n_estimators=180,
        max_depth=5,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=2,
    )
    shap_xgb.fit(X_train_imp, y_train)
    explainer = shap.TreeExplainer(shap_xgb)

    p_ens = 0.5 * xgb_cal.predict_proba(X_test_imp) + 0.5 * lgbm_cal.predict_proba(X_test_imp)
    preds = np.argmax(p_ens, axis=1)

    metrics = {
        "dataset": csv_path.name,
        "rows_after_dedup": int(len(df)),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "macro_f1": round(float(f1_score(y_test, preds, average="macro")), 4),
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    out_path = artifacts_dir / "fetal_health.joblib"
    bundle = {
        "model_type": "calibrated_xgb_lgbm_multiclass_ensemble",
        "class_labels": ["Normal", "Suspect", "Pathological"],
        "feature_names": feature_names,
        "medians": medians,
        "imputer": imputer,
        "xgb_calibrated": xgb_cal,
        "lgbm_calibrated": lgbm_cal,
        "shap_model": shap_xgb,
        "shap_explainer": explainer,
        "metrics": metrics,
    }
    joblib.dump(bundle, out_path)
    return metrics


def main() -> None:
    parser = argparse.ArgumentParser(description="Train MaaPath AI Maternal & Fetal Risk ML models.")
    parser.add_argument("--data-dir", default=settings.DATA_DIR)
    parser.add_argument("--artifacts-dir", default=settings.ML_ARTIFACTS_DIR)
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    artifacts_dir = Path(args.artifacts_dir)

    m_metrics = train_maternal_risk_model(data_dir, artifacts_dir)
    print("Model A (Maternal Risk) trained:", m_metrics)

    f_metrics = train_fetal_health_model(data_dir, artifacts_dir)
    print("Model B (Fetal Health) trained:", f_metrics)


if __name__ == "__main__":
    main()
