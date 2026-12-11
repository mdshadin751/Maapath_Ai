"""Validate trained Model A (Maternal Risk) & Model B (Fetal Health) with CV, Confusion Matrix, ROC/PR Curves & F1."""

from __future__ import annotations

import json
from pathlib import Path
import sys
from typing import Any, Dict

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.calibration import calibration_curve
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.preprocessing import label_binarize

_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from ml.train_all import _resolve_maternal_csv  # noqa: E402


def _plot_confusion_matrix(ax: plt.Axes, cm: np.ndarray, labels: list[str], title: str) -> None:
    disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=labels)
    disp.plot(ax=ax, cmap="Blues", colorbar=False, values_format="d")
    ax.set_title(title, fontsize=11, fontweight="bold", pad=10)
    ax.tick_params(axis="x", labelsize=9)
    ax.tick_params(axis="y", labelsize=9)


def evaluate_model_a(data_dir: Path, artifacts_dir: Path, plot_dir: Path) -> Dict[str, Any]:
    bundle = joblib.load(artifacts_dir / "maternal_risk.joblib")
    csv_path = _resolve_maternal_csv(data_dir)
    df = pd.read_csv(csv_path)
    df = df.dropna(subset=["Risk Level"]).copy()
    df["Risk Level"] = df["Risk Level"].astype(str).str.strip()
    df = df[df["Risk Level"].isin(["High", "Low"])].drop_duplicates().reset_index(drop=True)

    feature_names = bundle["feature_names"]
    X = df[feature_names].apply(pd.to_numeric, errors="coerce")
    y = (df["Risk Level"] == "High").astype(int).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    X_train_imp = bundle["imputer"].transform(X_train)
    X_test_imp = bundle["imputer"].transform(X_test)

    p_xgb = bundle["xgb_calibrated"].predict_proba(X_test_imp)[:, 1]
    p_lgbm = bundle["lgbm_calibrated"].predict_proba(X_test_imp)[:, 1]
    p_ens = 0.5 * p_xgb + 0.5 * p_lgbm
    preds = (p_ens >= 0.5).astype(int)

    cm = confusion_matrix(y_test, preds)
    fpr, tpr, _ = roc_curve(y_test, p_ens)
    prec_curve, rec_curve, _ = precision_recall_curve(y_test, p_ens)
    prob_true, prob_pred = calibration_curve(y_test, p_ens, n_bins=8, strategy="uniform")

    # 5-fold CV on train split using shap_model clone config to check generalization
    from xgboost import XGBClassifier
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_accs, cv_f1s, cv_aucs = [], [], []
    for tr_idx, va_idx in skf.split(X_train_imp, y_train):
        clf = XGBClassifier(
            n_estimators=180,
            max_depth=4,
            learning_rate=0.06,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=42,
            n_jobs=2,
        )
        clf.fit(X_train_imp[tr_idx], y_train[tr_idx])
        pv = clf.predict_proba(X_train_imp[va_idx])[:, 1]
        cv_accs.append(accuracy_score(y_train[va_idx], (pv >= 0.5).astype(int)))
        cv_f1s.append(f1_score(y_train[va_idx], (pv >= 0.5).astype(int)))
        cv_aucs.append(roc_auc_score(y_train[va_idx], pv))

    shap_vals = bundle["shap_explainer"].shap_values(X_test_imp)
    if isinstance(shap_vals, list):
        shap_arr = np.asarray(shap_vals[-1])
    else:
        arr = np.asarray(shap_vals)
        shap_arr = arr[:, :, 1] if arr.ndim == 3 else arr
    mean_abs_shap = np.mean(np.abs(shap_arr), axis=0)
    shap_order = np.argsort(mean_abs_shap)[::-1]

    # Plot 2x2 grid for Model A
    fig, axes = plt.subplots(2, 2, figsize=(12, 9), dpi=180)
    fig.suptitle(
        f"Model A: Maternal Risk Ensemble Validation (n={len(y_test)} Held-Out Test, 1,169 Deduped Rows)",
        fontsize=13,
        fontweight="bold",
        y=0.98,
    )

    _plot_confusion_matrix(axes[0, 0], cm, ["Low Risk (0)", "High Risk (1)"], "Confusion Matrix (Test Set)")

    roc_auc = float(roc_auc_score(y_test, p_ens))
    axes[0, 1].plot(fpr, tpr, color="#0d9488", lw=2.2, label=f"Ensemble ROC-AUC = {roc_auc:.4f}")
    axes[0, 1].plot([0, 1], [0, 1], "k--", lw=1, alpha=0.5)
    axes[0, 1].set_xlabel("False Positive Rate")
    axes[0, 1].set_ylabel("True Positive Rate")
    axes[0, 1].set_title("ROC Curve (High vs Low Risk)", fontsize=11, fontweight="bold")
    axes[0, 1].legend(loc="lower right")
    axes[0, 1].grid(alpha=0.25)

    pr_auc = float(average_precision_score(y_test, p_ens))
    axes[1, 0].plot(rec_curve, prec_curve, color="#e11d48", lw=2.2, label=f"PR-AUC = {pr_auc:.4f}")
    axes[1, 0].plot(prob_pred, prob_true, "o-", color="#2563eb", lw=1.6, label="Calibration Curve")
    axes[1, 0].plot([0, 1], [0, 1], "k:", lw=1, alpha=0.5)
    axes[1, 0].set_xlabel("Recall / Mean Predicted Prob")
    axes[1, 0].set_ylabel("Precision / Fraction of Positives")
    axes[1, 0].set_title("Precision-Recall & Probability Calibration", fontsize=11, fontweight="bold")
    axes[1, 0].legend(loc="lower left", fontsize=8.5)
    axes[1, 0].grid(alpha=0.25)

    top_idx = shap_order[:8][::-1]
    axes[1, 1].barh(
        [feature_names[i] for i in top_idx],
        mean_abs_shap[top_idx],
        color="#0f766e",
        alpha=0.9,
    )
    axes[1, 1].set_xlabel("Mean |SHAP Value| (Impact on Log-Odds)")
    axes[1, 1].set_title("Top Global SHAP Feature Importance", fontsize=11, fontweight="bold")
    axes[1, 1].grid(axis="x", alpha=0.25)

    plt.tight_layout(rect=[0, 0, 1, 0.95])
    out_img = plot_dir / "model_a_maternal_validation.png"
    fig.savefig(out_img, bbox_inches="tight", pad_inches=0.25)
    plt.close(fig)

    report_dict = classification_report(
        y_test, preds, target_names=["Low Risk", "High Risk"], output_dict=True, digits=4
    )
    return {
        "dataset": csv_path.name,
        "total_rows_after_dedup": int(len(df)),
        "train_rows": int(len(y_train)),
        "test_rows": int(len(y_test)),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "precision": round(float(precision_score(y_test, preds)), 4),
        "recall": round(float(recall_score(y_test, preds)), 4),
        "f1": round(float(f1_score(y_test, preds)), 4),
        "roc_auc": round(roc_auc, 4),
        "pr_auc": round(pr_auc, 4),
        "brier_score": round(float(brier_score_loss(y_test, p_ens)), 4),
        "cv5_accuracy_mean": round(float(np.mean(cv_accs)), 4),
        "cv5_accuracy_std": round(float(np.std(cv_accs)), 4),
        "cv5_f1_mean": round(float(np.mean(cv_f1s)), 4),
        "cv5_roc_auc_mean": round(float(np.mean(cv_aucs)), 4),
        "confusion_matrix": cm.tolist(),
        "classification_report": report_dict,
        "plot_path": str(out_img),
    }


def evaluate_model_b(data_dir: Path, artifacts_dir: Path, plot_dir: Path) -> Dict[str, Any]:
    bundle = joblib.load(artifacts_dir / "fetal_health.joblib")
    csv_path = data_dir / "fetal_health.csv"
    df = pd.read_csv(csv_path).drop_duplicates().reset_index(drop=True)
    feature_names = bundle["feature_names"]
    class_labels = bundle["class_labels"]

    X = df[feature_names].apply(pd.to_numeric, errors="coerce")
    y = (df["fetal_health"].astype(float).astype(int) - 1).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    X_train_imp = bundle["imputer"].transform(X_train)
    X_test_imp = bundle["imputer"].transform(X_test)

    p_ens = (
        0.5 * bundle["xgb_calibrated"].predict_proba(X_test_imp)
        + 0.5 * bundle["lgbm_calibrated"].predict_proba(X_test_imp)
    )
    preds = np.argmax(p_ens, axis=1)
    cm = confusion_matrix(y_test, preds)

    # 5-fold CV on train set
    from xgboost import XGBClassifier
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_accs, cv_macro_f1s = [], []
    for tr_idx, va_idx in skf.split(X_train_imp, y_train):
        clf = XGBClassifier(
            n_estimators=180,
            max_depth=5,
            learning_rate=0.06,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="mlogloss",
            random_state=42,
            n_jobs=2,
        )
        clf.fit(X_train_imp[tr_idx], y_train[tr_idx])
        pv = clf.predict(X_train_imp[va_idx])
        cv_accs.append(accuracy_score(y_train[va_idx], pv))
        cv_macro_f1s.append(f1_score(y_train[va_idx], pv, average="macro"))

    y_bin = label_binarize(y_test, classes=[0, 1, 2])
    colors = ["#0d9488", "#d97706", "#e11d48"]

    shap_vals = bundle["shap_explainer"].shap_values(X_test_imp)
    if isinstance(shap_vals, list):
        mean_abs_shap = np.mean([np.mean(np.abs(sv), axis=0) for sv in shap_vals], axis=0)
    else:
        arr = np.asarray(shap_vals)
        mean_abs_shap = np.mean(np.abs(arr), axis=(0, 2)) if arr.ndim == 3 else np.mean(np.abs(arr), axis=0)
    shap_order = np.argsort(mean_abs_shap)[::-1]

    fig, axes = plt.subplots(2, 2, figsize=(12, 9), dpi=180)
    fig.suptitle(
        f"Model B: Fetal Health (CTG) 3-Class Validation (n={len(y_test)} Held-Out Test, 2,113 Deduped Rows)",
        fontsize=13,
        fontweight="bold",
        y=0.98,
    )

    _plot_confusion_matrix(axes[0, 0], cm, class_labels, "Confusion Matrix (3-Class CTG)")

    ovr_aucs = {}
    for i, (label, color) in enumerate(zip(class_labels, colors)):
        fpr_i, tpr_i, _ = roc_curve(y_bin[:, i], p_ens[:, i])
        auc_i = float(roc_auc_score(y_bin[:, i], p_ens[:, i]))
        ovr_aucs[label] = round(auc_i, 4)
        axes[0, 1].plot(fpr_i, tpr_i, color=color, lw=2.0, label=f"{label} (AUC = {auc_i:.4f})")
    axes[0, 1].plot([0, 1], [0, 1], "k--", lw=1, alpha=0.5)
    axes[0, 1].set_xlabel("False Positive Rate")
    axes[0, 1].set_ylabel("True Positive Rate")
    axes[0, 1].set_title("One-vs-Rest ROC Curves", fontsize=11, fontweight="bold")
    axes[0, 1].legend(loc="lower right", fontsize=8.5)
    axes[0, 1].grid(alpha=0.25)

    for i, (label, color) in enumerate(zip(class_labels, colors)):
        prec_i, rec_i, _ = precision_recall_curve(y_bin[:, i], p_ens[:, i])
        ap_i = float(average_precision_score(y_bin[:, i], p_ens[:, i]))
        axes[1, 0].plot(rec_i, prec_i, color=color, lw=2.0, label=f"{label} (AP = {ap_i:.4f})")
    axes[1, 0].set_xlabel("Recall")
    axes[1, 0].set_ylabel("Precision")
    axes[1, 0].set_title("Per-Class Precision-Recall Curves", fontsize=11, fontweight="bold")
    axes[1, 0].legend(loc="lower left", fontsize=8.5)
    axes[1, 0].grid(alpha=0.25)

    top_idx = shap_order[:8][::-1]
    axes[1, 1].barh(
        [feature_names[i] for i in top_idx],
        mean_abs_shap[top_idx],
        color="#4338ca",
        alpha=0.9,
    )
    axes[1, 1].set_xlabel("Mean |SHAP Value| Across Classes")
    axes[1, 1].set_title("Top 8 Global SHAP Features (Fetal CTG)", fontsize=11, fontweight="bold")
    axes[1, 1].grid(axis="x", alpha=0.25)

    plt.tight_layout(rect=[0, 0, 1, 0.95])
    out_img = plot_dir / "model_b_fetal_validation.png"
    fig.savefig(out_img, bbox_inches="tight", pad_inches=0.25)
    plt.close(fig)

    macro_roc_auc = float(roc_auc_score(y_bin, p_ens, average="macro", multi_class="ovr"))
    report_dict = classification_report(
        y_test, preds, target_names=class_labels, output_dict=True, digits=4
    )
    return {
        "dataset": csv_path.name,
        "total_rows_after_dedup": int(len(df)),
        "train_rows": int(len(y_train)),
        "test_rows": int(len(y_test)),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "macro_f1": round(float(f1_score(y_test, preds, average="macro")), 4),
        "weighted_f1": round(float(f1_score(y_test, preds, average="weighted")), 4),
        "macro_roc_auc_ovr": round(macro_roc_auc, 4),
        "per_class_roc_auc": ovr_aucs,
        "cv5_accuracy_mean": round(float(np.mean(cv_accs)), 4),
        "cv5_accuracy_std": round(float(np.std(cv_accs)), 4),
        "cv5_macro_f1_mean": round(float(np.mean(cv_macro_f1s)), 4),
        "confusion_matrix": cm.tolist(),
        "classification_report": report_dict,
        "plot_path": str(out_img),
    }


def main() -> None:
    data_dir = Path(settings.DATA_DIR)
    artifacts_dir = Path(settings.ML_ARTIFACTS_DIR)
    plot_dir = Path(
        "/Users/shadin/.gemini/antigravity/brain/f8cadcdf-e967-4715-9717-3ca339964ad8"
    )
    plot_dir.mkdir(parents=True, exist_ok=True)

    res_a = evaluate_model_a(data_dir, artifacts_dir, plot_dir)
    res_b = evaluate_model_b(data_dir, artifacts_dir, plot_dir)

    summary = {"model_a_maternal_risk": res_a, "model_b_fetal_health": res_b}
    report_path = artifacts_dir / "validation_report.json"
    report_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print("=== MODEL A (Maternal Risk) ===")
    print(f"Test n={res_a['test_rows']} | Acc={res_a['accuracy']} | F1={res_a['f1']} | ROC-AUC={res_a['roc_auc']} | PR-AUC={res_a['pr_auc']} | Brier={res_a['brier_score']}")
    print(f"5-Fold CV Acc={res_a['cv5_accuracy_mean']} (+/- {res_a['cv5_accuracy_std']}) | CV F1={res_a['cv5_f1_mean']} | CV AUC={res_a['cv5_roc_auc_mean']}")
    print("Confusion Matrix [Low, High]:", res_a["confusion_matrix"])
    print("\n=== MODEL B (Fetal Health CTG) ===")
    print(f"Test n={res_b['test_rows']} | Acc={res_b['accuracy']} | Macro-F1={res_b['macro_f1']} | Weighted-F1={res_b['weighted_f1']} | Macro ROC-AUC={res_b['macro_roc_auc_ovr']}")
    print(f"5-Fold CV Acc={res_b['cv5_accuracy_mean']} (+/- {res_b['cv5_accuracy_std']}) | CV Macro-F1={res_b['cv5_macro_f1_mean']}")
    print("Confusion Matrix [Normal, Suspect, Pathological]:", res_b["confusion_matrix"])
    print("Per-class OVR ROC-AUC:", res_b["per_class_roc_auc"])
    print("Saved plots:", res_a["plot_path"], "|", res_b["plot_path"])


if __name__ == "__main__":
    main()
