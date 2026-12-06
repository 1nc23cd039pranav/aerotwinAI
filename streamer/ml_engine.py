"""
AeroTwin AI v2 — Machine Learning & Explainable AI (XAI) Digital Twin Engine
Features:
- Physics residuals vs RPM + Cross-sensor consistency (egt_x)
- Rolling state: rpm_std (10), egt_res_m (40), cht_res_m (40), vib_m (20), egt_x_m (60)
- Rule detectors R1 (RPM instability) & R2 (EGT cross-sensor inconsistency) at 99.9th percentile
- Health score: 60% IF + 40% residual z-penalty (capped at 65 while R1 or R2 is active)
- RUL trend extrapolation (0–500 h)
- Mission reliability R (CONTINUE / CAUTION / ABORT_RTB)
- Explainable AI (XAI): Feature attribution z_i^2 / sum(z_j^2) mapped into top 3 reasons + FMECA suggestion
"""

from __future__ import annotations
import os
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Tuple
from collections import deque
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression

MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")
MODEL_FILE = os.path.join(MODEL_DIR, "aerotwin_v2.joblib")
MISSION_REMAINING_DEFAULT = float(os.getenv("MISSION_REMAINING_H", "3.0"))

# Static FMECA Suggestion Map (matches /web/lib/fmeca.ts)
FMECA_SUGGESTION_MAP = {
    "Oil Pressure Drop": "Check for oil line leak, oil pump depressurization or filter bypass",
    "CHT Rise": "Throttle back to endurance RPM, increase airflow, check radiator core",
    "EGT Rise": "Check fuel mixture lean detonation and cooling air cowl flap",
    "EGT Drop": "Check ignition harness and spark plug firing circuit",
    "Vibration Rise": "Inspect propeller balance, gearbox damper and journal bearings",
    "RPM Instability": "Activate backup electric fuel pump and inspect fuel filter",
    "EGT Sensor Inconsistency": "Verify thermocouple lead continuity, ground shunt or calibration drift",
}


class CrossSensorPredictor:
    """Fitted baseline regressions for physics residuals and cross-sensor EGT."""
    def __init__(self):
        self.reg_cht = LinearRegression()
        self.reg_egt = LinearRegression()
        self.reg_oil = LinearRegression()
        self.reg_cross_egt = LinearRegression()

    def fit(self, rpm: np.ndarray, cht: np.ndarray, egt: np.ndarray, oil: np.ndarray):
        X_rpm = rpm.reshape(-1, 1)
        self.reg_cht.fit(X_rpm, cht)
        self.reg_egt.fit(X_rpm, egt)
        self.reg_oil.fit(X_rpm, oil)

        # Cross-sensor consistency: egt as function of (rpm, cht)
        X_cross = np.column_stack([rpm, cht])
        self.reg_cross_egt.fit(X_cross, egt)

    def predict_expected(self, rpm_val: float, cht_val: float) -> Tuple[float, float, float, float]:
        X_r = np.array([[rpm_val]])
        exp_cht = float(self.reg_cht.predict(X_r)[0])
        exp_egt = float(self.reg_egt.predict(X_r)[0])
        exp_oil = float(self.reg_oil.predict(X_r)[0])

        X_c = np.array([[rpm_val, cht_val]])
        exp_cross_egt = float(self.reg_cross_egt.predict(X_c)[0])
        return exp_cht, exp_egt, exp_oil, exp_cross_egt


class MLEngine:
    """
    Production Digital Twin Engine v2 with Explainable AI (XAI) & Mission Support.
    """

    def __init__(self, model_path: str = MODEL_FILE, mission_h: float = MISSION_REMAINING_DEFAULT):
        self.model_path = model_path
        self.mission_h = mission_h

        # Trained estimators and scalers
        self.scaler: StandardScaler | None = None
        self.isolation_forest: IsolationForest | None = None
        self.cross_predictor: CrossSensorPredictor | None = None

        # Calibration thresholds from baseline
        self.baseline_if_p1: float = -0.15
        self.baseline_if_p99: float = 0.15
        self.r1_rpm_std_thresh: float = 45.0
        self.r2_egt_x_thresh: float = 12.0
        self.feature_means = np.zeros(14)
        self.feature_stds = np.ones(14)

        # Online session rolling buffers
        self.rpm_window: deque = deque(maxlen=10)
        self.egt_res_window: deque = deque(maxlen=40)
        self.cht_res_window: deque = deque(maxlen=40)
        self.vib_window: deque = deque(maxlen=20)
        self.egt_x_window: deque = deque(maxlen=60)

        # Online state tracking
        self.health_ema: float = 100.0
        self.rul_ema: float = 500.0
        self.raw_flag_counter: int = 0
        self.is_anomaly_latched: bool = False
        self.recent_health: deque = deque(maxlen=120) # 60 seconds
        self.recent_times: deque = deque(maxlen=120)
        self.recent_anomalies: deque = deque(maxlen=120)

    def reset_session_state(self):
        """Resets online rolling buffers for a new flight sortie."""
        self.rpm_window.clear()
        self.egt_res_window.clear()
        self.cht_res_window.clear()
        self.vib_window.clear()
        self.egt_x_window.clear()
        self.health_ema = 100.0
        self.rul_ema = 500.0
        self.raw_flag_counter = 0
        self.is_anomaly_latched = False
        self.recent_health.clear()
        self.recent_times.clear()
        self.recent_anomalies.clear()

    def extract_features(
        self, rpm: float, egt: float, cht: float, oil: float, vib: float
    ) -> Tuple[np.ndarray, Dict[str, float]]:
        """
        Extracts 14-dimensional feature vector:
        [rpm, egt, cht, oil, vib, egt_res, cht_res, oil_res, egt_x,
         rpm_std, egt_res_m, cht_res_m, vib_m, egt_x_m]
        """
        assert self.cross_predictor is not None
        exp_cht, exp_egt, exp_oil, exp_cross_egt = self.cross_predictor.predict_expected(rpm, cht)

        egt_res = egt - exp_egt
        cht_res = cht - exp_cht
        oil_res = oil - exp_oil
        egt_x = egt - exp_cross_egt

        # Update rolling windows
        self.rpm_window.append(rpm)
        self.egt_res_window.append(egt_res)
        self.cht_res_window.append(cht_res)
        self.vib_window.append(vib)
        self.egt_x_window.append(egt_x)

        # Compute rolling features
        if len(self.rpm_window) >= 2:
            rpm_diffs = np.diff(list(self.rpm_window))
            rpm_std = float(np.std(rpm_diffs))
        else:
            rpm_std = 0.0

        egt_res_m = float(np.mean(list(self.egt_res_window)))
        cht_res_m = float(np.mean(list(self.cht_res_window)))
        vib_m = float(np.mean(list(self.vib_window)))
        egt_x_m = float(np.mean(list(self.egt_x_window)))

        feat = np.array([
            rpm, egt, cht, oil, vib,
            egt_res, cht_res, oil_res, egt_x,
            rpm_std, egt_res_m, cht_res_m, vib_m, egt_x_m
        ], dtype=float)

        meta = {
            "egt_res": egt_res,
            "cht_res": cht_res,
            "oil_res": oil_res,
            "egt_x": egt_x,
            "rpm_std": rpm_std,
            "egt_res_m": egt_res_m,
            "cht_res_m": cht_res_m,
            "vib_m": vib_m,
            "egt_x_m": egt_x_m,
        }
        return feat, meta

    def train_baseline(self, baseline_df: pd.DataFrame | None = None, n_frames: int = 20000):
        """
        Trains LinearRegression, StandardScaler and IsolationForest (contamination=0.01) on baseline ONLY.
        Calibrates R1 and R2 99.9th percentile thresholds.
        """
        print(f"[ML Engine] Training on baseline dataset ({n_frames} frames)...")
        if baseline_df is None:
            from generate_data import generate_baseline_normal
            baseline_df = generate_baseline_normal(n_total_frames=n_frames)

        # 1. Fit cross-sensor regressions
        self.cross_predictor = CrossSensorPredictor()
        self.cross_predictor.fit(
            baseline_df["rpm"].values,
            baseline_df["cht"].values,
            baseline_df["egt"].values,
            baseline_df["oil_pressure"].values,
        )

        # 2. Extract feature matrix
        self.reset_session_state()
        feature_rows = []
        for _, r in baseline_df.iterrows():
            feat, _ = self.extract_features(
                r["rpm"], r["egt"], r["cht"], r["oil_pressure"], r["vibration"]
            )
            feature_rows.append(feat)

        X_base = np.array(feature_rows)

        # Feature distributions for XAI attribution z-scores
        self.feature_means = np.mean(X_base, axis=0)
        self.feature_stds = np.std(X_base, axis=0) + 1e-6

        # 3. Fit StandardScaler & IsolationForest
        self.scaler = StandardScaler()
        X_scaled = self.scaler.fit_transform(X_base)

        self.isolation_forest = IsolationForest(
            n_estimators=200,
            contamination=0.01,
            random_state=42,
            n_jobs=-1,
        )
        self.isolation_forest.fit(X_scaled)

        # 4. Calibration thresholds on baseline
        dec_scores = self.isolation_forest.decision_function(X_scaled)
        self.baseline_if_p1 = float(np.percentile(dec_scores, 1.0))
        self.baseline_if_p99 = float(np.percentile(dec_scores, 99.0))

        # Rule thresholds at 99.9th percentile of baseline
        # index 9 is rpm_std, index 13 is egt_x_m
        self.r1_rpm_std_thresh = float(np.percentile(X_base[:, 9], 99.9))
        self.r2_egt_x_thresh = float(np.percentile(np.abs(X_base[:, 13]), 99.9))

        print(f"[ML Engine] Calibration complete:")
        print(f"  R1 (RPM Instability Threshold): {self.r1_rpm_std_thresh:.2f}")
        print(f"  R2 (EGT Sensor Inconsistency Threshold): {self.r2_egt_x_thresh:.2f}")
        print(f"  IF Percentiles: p1={self.baseline_if_p1:.4f}, p99={self.baseline_if_p99:.4f}")

        self.save()

    def save(self):
        """Saves fitted model payload to disk."""
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        payload = {
            "scaler": self.scaler,
            "isolation_forest": self.isolation_forest,
            "cross_predictor": self.cross_predictor,
            "baseline_if_p1": self.baseline_if_p1,
            "baseline_if_p99": self.baseline_if_p99,
            "r1_rpm_std_thresh": self.r1_rpm_std_thresh,
            "r2_egt_x_thresh": self.r2_egt_x_thresh,
            "feature_means": self.feature_means,
            "feature_stds": self.feature_stds,
        }
        joblib.dump(payload, self.model_path)
        print(f"[ML Engine] Saved model to {self.model_path}")

    def load(self) -> bool:
        """Loads fitted model from disk if present."""
        if os.path.exists(self.model_path):
            try:
                payload = joblib.load(self.model_path)
                self.scaler = payload["scaler"]
                self.isolation_forest = payload["isolation_forest"]
                self.cross_predictor = payload["cross_predictor"]
                self.baseline_if_p1 = payload["baseline_if_p1"]
                self.baseline_if_p99 = payload["baseline_if_p99"]
                self.r1_rpm_std_thresh = payload["r1_rpm_std_thresh"]
                self.r2_egt_x_thresh = payload["r2_egt_x_thresh"]
                self.feature_means = payload["feature_means"]
                self.feature_stds = payload["feature_stds"]
                print(f"[ML Engine] Successfully loaded model from {self.model_path}")
                return True
            except Exception as e:
                print(f"[ML Engine] Load error: {e}")
        return False

    def compute_explainability(self, feat: np.ndarray, r1_active: bool, r2_active: bool) -> Tuple[List[Dict[str, Any]], str]:
        """
        Computes Explainable AI (XAI) feature attribution:
        contribution_i = z_i^2 / sum(z_j^2)
        Groups by sensor direction into reasons:
        'Oil Pressure Drop', 'CHT Rise', 'EGT Rise', 'EGT Drop', 'Vibration Rise',
        'RPM Instability' (R1), 'EGT Sensor Inconsistency' (R2).
        Returns top 3 as [{reason, pct}] summing to 100%, and mapped suggestion.
        """
        # z-scores vs baseline
        z = np.abs(feat - self.feature_means) / self.feature_stds
        z_sq = z ** 2

        # Reason categories
        # feat indices: 0:rpm, 1:egt, 2:cht, 3:oil, 4:vib, 5:egt_res, 6:cht_res, 7:oil_res, 8:egt_x
        # 9:rpm_std, 10:egt_res_m, 11:cht_res_m, 12:vib_m, 13:egt_x_m
        weights = {}

        # Oil Pressure Drop
        if feat[3] < self.feature_means[3]:
            weights["Oil Pressure Drop"] = z_sq[3] + z_sq[7]

        # CHT Rise
        if feat[2] > self.feature_means[2]:
            weights["CHT Rise"] = z_sq[2] + z_sq[6] + z_sq[11]

        # EGT Rise vs Drop
        if feat[1] > self.feature_means[1]:
            weights["EGT Rise"] = z_sq[1] + z_sq[5] + z_sq[10]
        else:
            weights["EGT Drop"] = z_sq[1] + z_sq[5] + z_sq[10]

        # Vibration Rise
        if feat[4] > self.feature_means[4]:
            weights["Vibration Rise"] = z_sq[4] + z_sq[12]

        # R1: RPM Instability
        if r1_active or feat[9] > self.feature_means[9]:
            weights["RPM Instability"] = z_sq[0] + (z_sq[9] * 2.0)

        # R2: EGT Sensor Inconsistency
        if r2_active or abs(feat[13]) > self.feature_means[13]:
            weights["EGT Sensor Inconsistency"] = (z_sq[8] + z_sq[13]) * 2.0

        if not weights:
            weights["Nominal Operation"] = 1.0

        total_weight = sum(weights.values()) + 1e-6
        sorted_reasons = sorted(weights.items(), key=lambda x: x[1], reverse=True)[:3]

        # Normalize top 3 to sum to 100%
        top_sum = sum(w for _, w in sorted_reasons) + 1e-6
        top_reasons = [
            {"reason": reason, "pct": round(float((w / top_sum) * 100.0), 1)}
            for reason, w in sorted_reasons
        ]

        top_reason = top_reasons[0]["reason"]
        suggestion = FMECA_SUGGESTION_MAP.get(
            top_reason, "Perform flight telemetric cross-check and log observation"
        )
        return top_reasons, suggestion

    def score(self, frame: Dict[str, Any]) -> Dict[str, Any]:
        """
        Public inference interface scoring a single 500ms frame:
        Returns: {health, rul, reliability, mission_status, is_anomaly, top_reasons, suggestion}
        """
        if self.isolation_forest is None or self.scaler is None:
            if not self.load():
                self.train_baseline()

        current_time = float(frame.get("time", 0.0))
        rpm = float(frame["rpm"])
        egt = float(frame["egt"])
        cht = float(frame["cht"])
        oil = float(frame["oil_pressure"])
        vib = float(frame["vibration"])

        # 1. Feature extraction
        feat, meta = self.extract_features(rpm, egt, cht, oil, vib)
        feat_scaled = self.scaler.transform(feat.reshape(1, -1))

        # 2. Isolation Forest score
        dec_func = float(self.isolation_forest.decision_function(feat_scaled)[0])
        pred_label = int(self.isolation_forest.predict(feat_scaled)[0])
        is_if_outlier = pred_label == -1

        # 3. Rule detectors (99.9th percentile)
        r1_rpm_instability = bool(meta["rpm_std"] > self.r1_rpm_std_thresh)
        r2_egt_inconsistency = bool(abs(meta["egt_x_m"]) > self.r2_egt_x_thresh)

        # Raw flag = IF outlier OR R1 OR R2
        raw_flag = is_if_outlier or r1_rpm_instability or r2_egt_inconsistency

        # Debounce: is_anomaly = raw flag true for 3 consecutive frames
        if raw_flag:
            self.raw_flag_counter = min(3, self.raw_flag_counter + 1)
        else:
            self.raw_flag_counter = max(0, self.raw_flag_counter - 1)

        is_anomaly = bool(self.raw_flag_counter >= 3)
        self.recent_anomalies.append(1 if is_anomaly else 0)

        # 4. Health Score (60% IF + 40% Residual component)
        norm_if = np.clip(
            (dec_func - self.baseline_if_p1) / max(1e-4, (self.baseline_if_p99 - self.baseline_if_p1)),
            0.0,
            1.0
        ) * 100.0

        # Residual component: 100 - clipped max z-score of (egt_res, cht_res, oil_res, vib_m)
        z_egt_res = abs(meta["egt_res"]) / max(0.5, self.feature_stds[5])
        z_cht_res = abs(meta["cht_res"]) / max(0.5, self.feature_stds[6])
        z_oil_res = abs(meta["oil_res"]) / max(0.2, self.feature_stds[7])
        z_vib_m = abs(meta["vib_m"] - self.feature_means[12]) / max(0.005, self.feature_stds[12])

        max_z = max(z_egt_res, z_cht_res, z_oil_res, z_vib_m)
        res_comp = max(0.0, 100.0 - (max_z * 22.0))

        raw_health = (0.60 * norm_if) + (0.40 * res_comp)

        # Cap health at 65 while R1 or R2 is active
        if r1_rpm_instability or r2_egt_inconsistency:
            raw_health = min(65.0, raw_health)

        # EMA smoothing (alpha = 0.3)
        self.health_ema = (0.30 * raw_health) + (0.70 * self.health_ema)
        health_score = round(float(np.clip(self.health_ema, 0.0, 100.0)), 1)

        # 5. RUL (hours) trend extrapolation
        self.recent_health.append(health_score)
        self.recent_times.append(current_time)
        rul_hours = self._compute_rul(health_score)

        # 6. Mission Reliability Score & Status
        # R = 100 * (0.5*health/100 + 0.3*rul_margin + 0.2*stability)
        rul_margin = min(1.0, rul_hours / max(1.0, (10.0 * self.mission_h)))
        stability = 1.0 - (sum(self.recent_anomalies) / max(1, len(self.recent_anomalies)))
        raw_reliability = 100.0 * ((0.50 * (health_score / 100.0)) + (0.30 * rul_margin) + (0.20 * stability))

        if is_anomaly or frame.get("active_fault", "NONE") != "NONE":
            raw_reliability = min(60.0, raw_reliability)

        reliability_score = round(float(np.clip(raw_reliability, 0.0, 100.0)), 1)

        # Status: R >= 70 CONTINUE; 40-69 CAUTION; below 40 ABORT_RTB
        if reliability_score >= 70.0:
            mission_status = "CONTINUE"
        elif reliability_score >= 40.0:
            mission_status = "CAUTION"
        else:
            mission_status = "ABORT_RTB"

        # 7. Explainable AI (XAI) Attribution & FMECA Suggestion
        top_reasons, suggestion = self.compute_explainability(feat, r1_rpm_instability, r2_egt_inconsistency)

        return {
            "health_score": health_score,
            "rul_hours": rul_hours,
            "reliability_score": reliability_score,
            "mission_status": mission_status,
            "is_anomaly": is_anomaly,
            "top_reasons": top_reasons,
            "suggestion": suggestion,
            "r1_active": r1_rpm_instability,
            "r2_active": r2_egt_inconsistency,
            "raw_flag": raw_flag,
        }

    def _compute_rul(self, current_health: float) -> float:
        """Fits linear trend to last 60s, extrapolates to health=20%."""
        if len(self.recent_health) < 10:
            base = (current_health / 100.0) * 500.0
            self.rul_ema = base
            return round(base, 1)

        times = np.array(self.recent_times) - self.recent_times[0]
        healths = np.array(self.recent_health)

        n = len(times)
        sum_x = float(np.sum(times))
        sum_y = float(np.sum(healths))
        sum_xx = float(np.sum(times * times))
        sum_xy = float(np.sum(times * healths))
        denom = (n * sum_xx) - (sum_x * sum_x)
        slope = ((n * sum_xy) - (sum_x * sum_y)) / denom if abs(denom) > 1e-9 else 0.0
        if slope < -0.05:
            delta_sec = (20.0 - current_health) / slope
            est_rul = max(0.0, min(500.0, (delta_sec / 60.0) * 0.5))
        else:
            est_rul = max(0.0, min(500.0, ((current_health - 20.0) / 80.0) * 500.0))

        self.rul_ema = (0.10 * est_rul) + (0.90 * self.rul_ema)
        return round(float(np.clip(self.rul_ema, 0.0, 500.0)), 1)
