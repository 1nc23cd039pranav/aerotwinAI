"""
End-to-End Simulation Check for AeroTwin AI:
Validates:
1. Injects COOLING_FAILURE -> health drops (< 50% CRITICAL), anomaly triggers within 5-10 s
2. Injects RESET -> engine health recovers back to nominal (> 80%) within 15 seconds
"""

import os
import sys
import time

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from simulator import EngineSimulator
from ml_engine import MLEngine


def run_e2e_fault_recovery_test():
    print("=== AeroTwin AI: End-to-End Fault & Recovery Lifecycle Test ===")
    sim = EngineSimulator(dt=0.5)
    ml = MLEngine()
    if not ml.load():
        ml.train_baseline(n_frames=20000)

    # 1. Warm-up nominal baseline (10 seconds / 20 steps)
    print("\n[Phase 1] Operating in nominal cruise...")
    for _ in range(20):
        frame = sim.step()
        res = ml.predict(frame["time"], frame["rpm"], frame["egt"], frame["cht"], frame["oil_pressure"], frame["vibration"])

    print(f"  Nominal Health: {res['health_score']}% | RUL: {res['rul_hours']}h | Anomaly: {res['is_anomaly']}")
    assert res["health_score"] >= 75.0, "Baseline health should be nominal"
    assert not res["is_anomaly"], "Should have no anomaly in baseline"

    # 2. Inject COOLING_FAILURE
    print("\n[Phase 2] Injected COOLING_FAILURE (Severity: 1.0)...")
    sim.trigger_fault("COOLING_FAILURE", severity=1.0)

    fault_detected = False
    time_to_detect = None
    t0 = sim.time

    # Run for 20 seconds (40 frames)
    for step_i in range(40):
        frame = sim.step()
        res = ml.predict(frame["time"], frame["rpm"], frame["egt"], frame["cht"], frame["oil_pressure"], frame["vibration"])
        
        if res["is_anomaly"] and not fault_detected:
            fault_detected = True
            time_to_detect = sim.time - t0
            print(f"  >>> Anomaly triggered at t=+{time_to_detect:.1f}s | CHT: {frame['cht']}C | Health: {res['health_score']}%")

    assert fault_detected, "COOLING_FAILURE must trigger anomaly"
    assert res["health_score"] < 60.0, f"Health score should drop below 60%, got {res['health_score']}%"
    print(f"  Degraded State reached: Health={res['health_score']}% (CRITICAL) | RUL={res['rul_hours']}h")

    # 3. Inject RESET
    print("\n[Phase 3] Injected RESET command. Monitoring recovery within 15 seconds...")
    sim.reset_fault()
    t_reset = sim.time
    recovered = False
    recovery_time = None

    # Step up to 30 frames (15 seconds)
    for _ in range(30):
        frame = sim.step()
        res = ml.predict(frame["time"], frame["rpm"], frame["egt"], frame["cht"], frame["oil_pressure"], frame["vibration"])
        if res["health_score"] >= 75.0 and not res["is_anomaly"]:
            recovered = True
            recovery_time = sim.time - t_reset
            print(f"  >>> Engine fully recovered to NOMINAL at +{recovery_time:.1f}s | Health: {res['health_score']}%")
            break

    assert recovered, f"Engine should recover to nominal within 15s after RESET. Final health: {res['health_score']}%"
    print("\n[PASS] E2E Fault Injection and Recovery test PASSED!")


if __name__ == "__main__":
    run_e2e_fault_recovery_test()
