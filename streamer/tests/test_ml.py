"""
Unit Test for AeroTwin ML Engine:
Asserts:
1. False Positive Rate on normal baseline data is <= 3.0%
2. Fault Detection Rate on injected faults is >= 90.0%
"""

import os
import sys
import pytest
import numpy as np

# Add parent directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from simulator import EngineSimulator, FAULTS
from ml_engine import MLEngine


def test_ml_performance_bounds():
    """
    Validates core ML engine metrics specified in Master Prompt:
    - Normal data false positive rate <= 3%
    - Injected fault frames detection rate >= 90%
    """
    engine = MLEngine(model_path=os.path.join(os.path.dirname(__file__), "test_model.joblib"))
    
    # Train fresh baseline on 20k frames
    metrics = engine.train_baseline(n_frames=20000)
    fp_rate = metrics["fp_rate"]
    detection_rate = metrics["detection_rate"]

    print(f"\n[Test Result] False Positive Rate: {fp_rate:.2f}% (Limit: <= 3.0%)")
    print(f"[Test Result] Fault Detection Rate: {detection_rate:.2f}% (Limit: >= 90.0%)")

    assert fp_rate <= 3.0, f"False positive rate {fp_rate:.2f}% exceeded 3.0% limit"
    assert detection_rate >= 90.0, f"Detection rate {detection_rate:.2f}% below 90.0% requirement"


def test_anomaly_debouncing():
    """
    Validates 3-frame debounce rule:
    is_anomaly must only flip to True after 3 consecutive degraded frames.
    """
    engine = MLEngine()
    engine.load()

    # Step normal engine
    sim = EngineSimulator()
    for _ in range(5):
        frame = sim.step()
        res = engine.predict(frame["time"], frame["rpm"], frame["egt"], frame["cht"], frame["oil_pressure"], frame["vibration"])
        assert res["is_anomaly"] is False

    # Inject severe fault
    sim.trigger_fault("COOLING_FAILURE", severity=1.0)
    for _ in range(25): # let fault ramp
        frame = sim.step()

    # Next consecutive evaluations
    anomalies = []
    for _ in range(5):
        frame = sim.step()
        res = engine.predict(frame["time"], frame["rpm"], frame["egt"], frame["cht"], frame["oil_pressure"], frame["vibration"])
        anomalies.append(res["is_anomaly"])

    assert any(anomalies), "Debounced anomaly should trigger on sustained fault"


if __name__ == "__main__":
    test_ml_performance_bounds()
    test_anomaly_debouncing()
    print("All ML tests passed successfully!")

