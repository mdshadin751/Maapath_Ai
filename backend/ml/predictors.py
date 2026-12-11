"""ClinicalRiskService loading calibrated XGBoost+LightGBM ensembles and SHAP TreeExplainers."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np

from app.core.config import settings

_MATERNAL_LABELS_BN: Dict[str, str] = {
    "Age": "মায়ের বয়স",
    "Systolic BP": "সিস্টোলিক রক্তচাপ",
    "Diastolic": "ডায়াস্টোলিক রক্তচাপ",
    "BS": "রক্তের শর্করা (Blood Sugar)",
    "Body Temp": "শরীরের তাপমাত্রা",
    "BMI": "বডি মাস ইনডেক্স (BMI)",
    "Previous Complications": "পূর্ববর্তী গর্ভকালীন জটিলতা",
    "Preexisting Diabetes": "পূর্বের ডায়াবেটিস",
    "Gestational Diabetes": "গর্ভকালীন ডায়াবেটিস",
    "Mental Health": "মানসিক চাপ/স্বাস্থ্য",
    "Heart Rate": "হৃৎস্পন্দন (Heart Rate)",
}

_FETAL_LABELS_BN: Dict[str, str] = {
    "baseline value": "বেসলাইন ফিটাল হার্ট রেট",
    "accelerations": "হৃৎস্পন্দন বৃদ্ধি (Accelerations)",
    "fetal_movement": "ভ্রূণের নড়াচড়া",
    "uterine_contractions": "জরায়ুর সংকোচন",
    "light_decelerations": "হালকা ডিসেলারেশন",
    "severe_decelerations": "তীব্র ডিসেলারেশন",
    "prolongued_decelerations": "দীর্ঘস্থায়ী ডিসেলারেশন",
    "abnormal_short_term_variability": "স্বল্পমেয়াদী অস্বাভাবিক পরিবর্তনশীলতা",
    "mean_value_of_short_term_variability": "গড় স্বল্পমেয়াদী পরিবর্তনশীলতা",
    "percentage_of_time_with_abnormal_long_term_variability": "দীর্ঘমেয়াদী অস্বাভাবিক সময় (%)",
    "mean_value_of_long_term_variability": "গড় দীর্ঘমেয়াদী পরিবর্তনশীলতা",
}


class ClinicalRiskService:
    """Loads calibrated ML ensembles & SHAP TreeExplainers once and serves low-latency predictions."""

    def __init__(self, artifacts_dir: Optional[Path | str] = None) -> None:
        self.artifacts_dir = Path(artifacts_dir or settings.ML_ARTIFACTS_DIR)
        self.maternal_bundle: Optional[Dict[str, Any]] = None
        self.fetal_bundle: Optional[Dict[str, Any]] = None
        self.load_models()

    def load_models(self) -> None:
        """Load serialized joblib bundles if present on disk."""
        m_path = self.artifacts_dir / "maternal_risk.joblib"
        f_path = self.artifacts_dir / "fetal_health.joblib"
        if m_path.exists():
            self.maternal_bundle = joblib.load(m_path)
        if f_path.exists():
            self.fetal_bundle = joblib.load(f_path)

    def is_ready(self) -> bool:
        return self.maternal_bundle is not None and self.fetal_bundle is not None

    def predict_maternal_risk(
        self,
        features: Dict[str, Any],
        *,
        hemoglobin: Optional[float] = None,
        danger_signs: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Predict maternal risk level ('RED'|'YELLOW'|'GREEN'), probability, and top-3 SHAP reasons."""
        sys_bp = float(features.get("systolic_bp") or features.get("Systolic BP") or 118)
        dia_bp = float(features.get("diastolic_bp") or features.get("Diastolic") or 76)
        bs_val = features.get("blood_sugar") or features.get("BS")

        if self.maternal_bundle is None:
            prob = 0.84 if (sys_bp >= 140 or dia_bp >= 90 or danger_signs) else 0.18
            level = "RED" if prob >= 0.65 else "YELLOW" if prob >= 0.35 else "GREEN"
            return {
                "risk_level": level,
                "probability": round(prob, 4),
                "model_source": "clinical_rule_fallback",
                "shap_factors": [
                    {
                        "feature_en": f"Blood Pressure ({int(sys_bp)}/{int(dia_bp)} mmHg)",
                        "feature_bn": f"রক্তচাপ ({int(sys_bp)}/{int(dia_bp)} mmHg)",
                        "impact": 0.35 if sys_bp >= 140 else -0.15,
                        "direction": "risk_up" if sys_bp >= 140 else "risk_down",
                    }
                ],
            }

        bundle = self.maternal_bundle
        feature_names: List[str] = bundle["feature_names"]
        medians: Dict[str, float] = bundle["medians"]

        alias_map = {
            "Age": features.get("age", features.get("Age")),
            "Systolic BP": sys_bp,
            "Diastolic": dia_bp,
            "BS": bs_val,
            "Body Temp": features.get("body_temp", features.get("Body Temp")),
            "BMI": features.get("bmi", features.get("BMI")),
            "Previous Complications": features.get(
                "previous_complications", features.get("Previous Complications")
            ),
            "Preexisting Diabetes": features.get(
                "preexisting_diabetes", features.get("Preexisting Diabetes")
            ),
            "Gestational Diabetes": features.get(
                "gestational_diabetes", features.get("Gestational Diabetes")
            ),
            "Mental Health": features.get("mental_health", features.get("Mental Health")),
            "Heart Rate": features.get("heart_rate", features.get("Heart Rate")),
        }

        row_vals = [
            float(alias_map[col]) if alias_map.get(col) is not None else float(medians[col])
            for col in feature_names
        ]
        X_arr = np.array([row_vals], dtype=float)

        p_xgb = float(bundle["xgb_calibrated"].predict_proba(X_arr)[0, 1])
        p_lgbm = float(bundle["lgbm_calibrated"].predict_proba(X_arr)[0, 1])
        prob = 0.5 * p_xgb + 0.5 * p_lgbm

        # Compute SHAP contributions via TreeExplainer
        shap_raw = bundle["shap_explainer"].shap_values(X_arr)
        if isinstance(shap_raw, list):
            shap_vec = np.asarray(shap_raw[-1])[0]
        else:
            arr = np.asarray(shap_raw)
            shap_vec = arr[0, :, 1] if arr.ndim == 3 else arr[0]

        ranked_idx = sorted(
            range(len(feature_names)), key=lambda i: abs(float(shap_vec[i])), reverse=True
        )[:3]

        shap_factors: List[Dict[str, Any]] = []
        for idx in ranked_idx:
            fname = feature_names[idx]
            val = row_vals[idx]
            impact = round(float(shap_vec[idx]), 4)
            bn_name = _MATERNAL_LABELS_BN.get(fname, fname)
            formatted_val = int(val) if val == int(val) else round(val, 2)
            shap_factors.append(
                {
                    "feature_en": f"{fname}: {formatted_val}",
                    "feature_bn": f"{bn_name}: {formatted_val}",
                    "impact": impact,
                    "direction": "risk_up" if impact >= 0 else "risk_down",
                }
            )

        # Deterministic clinical safety floor alongside calibrated ML probability
        if danger_signs or sys_bp >= 140 or dia_bp >= 90 or (hemoglobin is not None and hemoglobin < 9.0):
            prob = max(prob, 0.82)
            risk_level = "RED"
        elif sys_bp >= 130 or dia_bp >= 85 or (hemoglobin is not None and hemoglobin < 10.5) or prob >= 0.40:
            risk_level = "RED" if prob >= 0.65 else "YELLOW"
        else:
            risk_level = "RED" if prob >= 0.65 else "YELLOW" if prob >= 0.35 else "GREEN"

        return {
            "risk_level": risk_level,
            "probability": round(float(prob), 4),
            "model_source": bundle["model_type"],
            "shap_factors": shap_factors,
        }

    def predict_fetal_health(self, ctg_features: Dict[str, Any]) -> Dict[str, Any]:
        """Predict fetal CTG health status (Normal/Suspect/Pathological) + top-3 SHAP explanations."""
        if self.fetal_bundle is None:
            return {
                "fetal_status": "Normal",
                "triage_level": "GREEN",
                "probabilities": {"Normal": 0.9, "Suspect": 0.08, "Pathological": 0.02},
                "model_source": "fallback",
                "shap_factors": [],
            }

        bundle = self.fetal_bundle
        feature_names: List[str] = bundle["feature_names"]
        medians: Dict[str, float] = bundle["medians"]
        class_labels: List[str] = bundle["class_labels"]

        row_vals = [
            float(ctg_features[col]) if ctg_features.get(col) is not None else float(medians[col])
            for col in feature_names
        ]
        X_arr = np.array([row_vals], dtype=float)

        p_ens = (
            0.5 * bundle["xgb_calibrated"].predict_proba(X_arr)[0]
            + 0.5 * bundle["lgbm_calibrated"].predict_proba(X_arr)[0]
        )
        pred_idx = int(np.argmax(p_ens))
        status_label = class_labels[pred_idx]
        triage_map = {"Normal": "GREEN", "Suspect": "YELLOW", "Pathological": "RED"}

        shap_raw = bundle["shap_explainer"].shap_values(X_arr)
        if isinstance(shap_raw, list):
            shap_vec = np.asarray(shap_raw[pred_idx])[0]
        else:
            arr = np.asarray(shap_raw)
            shap_vec = arr[0, :, pred_idx] if arr.ndim == 3 else arr[0]

        ranked_idx = sorted(
            range(len(feature_names)), key=lambda i: abs(float(shap_vec[i])), reverse=True
        )[:3]

        shap_factors: List[Dict[str, Any]] = []
        for idx in ranked_idx:
            fname = feature_names[idx]
            val = round(row_vals[idx], 3)
            impact = round(float(shap_vec[idx]), 4)
            bn_name = _FETAL_LABELS_BN.get(fname, fname.replace("_", " "))
            shap_factors.append(
                {
                    "feature_en": f"{fname}: {val}",
                    "feature_bn": f"{bn_name}: {val}",
                    "impact": impact,
                    "direction": "risk_up" if impact >= 0 else "risk_down",
                }
            )

        return {
            "fetal_status": status_label,
            "triage_level": triage_map.get(status_label, "GREEN"),
            "probabilities": {
                label: round(float(prob), 4)
                for label, prob in zip(class_labels, p_ens)
            },
            "model_source": bundle["model_type"],
            "shap_factors": shap_factors,
        }


_risk_service: Optional[ClinicalRiskService] = None


def get_risk_service() -> ClinicalRiskService:
    """Return singleton ClinicalRiskService instance."""
    global _risk_service
    if _risk_service is None:
        _risk_service = ClinicalRiskService()
    return _risk_service
