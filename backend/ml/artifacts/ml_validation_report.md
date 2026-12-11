# MaaPath AI — ML Model Validation Report (Curves, Confusion Matrix & F1)

Both production models were evaluated via [evaluate_models.py](../evaluate_models.py) on stratified 80/20 held-out test splits after exact row deduplication, alongside 5-fold Stratified Cross-Validation on the training split to verify generalization without data leakage.

---

## 1. Model A — Maternal Risk Ensemble (`maternal_risk.joblib`)

* **Dataset:** `data/Dataset - Updated.csv` (`1,169` rows after deduplication → `935` train / `234` held-out test)
* **Architecture:** Calibrated XGBoost + LightGBM Ensemble (5-fold sigmoid calibration) + `shap.TreeExplainer`

| Metric | Value |
|---|---|
| **Held-Out Test Accuracy** | **0.9915 (99.15%)** |
| **Test Precision (High Risk)** | **0.9895** |
| **Test Recall (High Risk)** | **0.9895** |
| **Test F1 Score (High Risk)** | **0.9895** |
| **Test ROC-AUC** | **0.9997** |
| **Test PR-AUC** | **0.9996** |
| **Brier Score (Calibration Loss)** | **0.0075** |
| **5-Fold CV Accuracy (Train Split)** | **0.9861 ± 0.0129** |
| **5-Fold CV F1 / ROC-AUC** | **0.9828** / **0.9985** |

### Per-Class Classification Report & Confusion Matrix (Test `n = 234`)

| Class | Precision | Recall | F1-Score | Support |
|---|---|---|---|---|
| **Low Risk (0)** | 0.9928 | 0.9928 | 0.9928 | 139 |
| **High Risk (1)** | 0.9895 | 0.9895 | 0.9895 | 95 |
| **Macro Avg** | 0.9911 | 0.9911 | 0.9911 | 234 |
| **Weighted Avg** | 0.9915 | 0.9915 | 0.9915 | 234 |

* **Confusion Matrix `[Low, High]`:** `[[138, 1], [1, 94]]` (138 TN, 1 FP, 1 FN, 94 TP)

![Model A Maternal Risk Validation Curves & Confusion Matrix](./model_a_maternal_validation.png)

---

## 2. Model B — Fetal Health CTG Ensemble (`fetal_health.joblib`)

* **Dataset:** `data/fetal_health.csv` (`2,113` rows after deduplication → `1,690` train / `423` held-out test)
* **Architecture:** Calibrated 3-class XGBoost + LightGBM Ensemble (`Normal`, `Suspect`, `Pathological`) + `shap.TreeExplainer`

| Metric | Value |
|---|---|
| **Held-Out Test Accuracy** | **0.9622 (96.22%)** |
| **Macro F1 Score** | **0.9365** |
| **Weighted F1 Score** | **0.9603** |
| **Macro OVR ROC-AUC** | **0.9912** |
| **5-Fold CV Accuracy (Train Split)** | **0.9426 ± 0.0085** |
| **5-Fold CV Macro F1** | **0.8936** |

### Per-Class Classification Report & Confusion Matrix (Test `n = 423`)

| Class | Precision | Recall | F1-Score | OVR ROC-AUC | Support |
|---|---|---|---|---|---|
| **Normal (0)** | 0.9592 | 0.9970 | 0.9777 | 0.9911 | 330 |
| **Suspect (1)** | 0.9565 | 0.7586 | 0.8462 | 0.9827 | 58 |
| **Pathological (2)** | 1.0000 | 0.9714 | 0.9855 | 0.9998 | 35 |
| **Macro Avg** | 0.9719 | 0.9090 | 0.9365 | 0.9912 | 423 |
| **Weighted Avg** | 0.9622 | 0.9622 | 0.9603 | — | 423 |

* **Confusion Matrix `[Normal, Suspect, Pathological]`:** `[[329, 1, 0], [14, 44, 0], [0, 1, 34]]` (zero Pathological cases misclassified as Normal)

![Model B Fetal Health Validation Curves & Confusion Matrix](./model_b_fetal_validation.png)

> Full raw JSON numbers are saved in [validation_report.json](./validation_report.json) and can be reproduced anytime with `.venv/bin/python backend/ml/evaluate_models.py`.
