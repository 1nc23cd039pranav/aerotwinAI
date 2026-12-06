"""
AeroTwin AI v2 — QA Benchmark & Verification Suite
Tests:
1. False positive rate on baseline_normal.csv after 3-frame debounce (limit: <= 1.0%)
2. Frame-level detection on faults_validation.csv (severity >= 0.7):
   - COOLING_FAILURE >= 95%
   - FUEL_STARVATION >= 95%
   - SENSOR_DRIFT >= 95%
   - IGNITION_MISFIRE >= 95%
   - OIL_PRESSURE_LOSS >= 75%
   - BEARING_WEAR >= 75%
3. Detection latency at severity 1.0:
   - <= 10.0s for all faults except SENSOR_DRIFT (<= 60.0s)
4. Explainable AI Top Reason accuracy matching injected fault.
Prints formatted results table.
"""

from __future__ import annotations
import os
import sys
import pandas as pd
import numpy as np

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from simulator import EngineSimulator, FAULTS
from ml_engine import MLEngine, MODEL_FILE
from generate_data import generate_baseline_normal, generate_faults_validation, DATA_DIR


def run_qa_benchmark():
    print("=" * 80)
    print("      AEROTWIN AI v2 — RIGOROUS QA BENCHMARK & EVALUATION SUITE")
    print("=" * 80)

    # 1. Generate data if missing
    base_csv = os.path.join(DATA_DIR, "baseline_normal.csv")
    val_csv = os.path.join(DATA_DIR, "faults_validation.csv")

    if not os.path.exists(base_csv):
        generate_baseline_normal(n_total_frames=20000)
    if not os.path.exists(val_csv):
        generate_faults_validation()

    df_base = pd.read_csv(base_csv)
    df_val = pd.read_csv(val_csv)

    # 2. Initialize Model (Load pre-trained aerotwin_v2.joblib if available)
    engine = MLEngine(model_path=MODEL_FILE)
    if not engine.load():
        print("[QA] Training fresh baseline model...")
        engine.train_baseline(baseline_df=df_base)
    else:
        print("[QA] Loaded pre-trained baseline model:", MODEL_FILE)

    # --------------------------------------------------------------------------
    # Benchmark 1: False Positive Rate on Normal Baseline
    # --------------------------------------------------------------------------
    print("\n[Benchmark 1] Evaluating False Positive Rate on 20,000 Baseline Frames...", flush=True)
    engine.reset_session_state()
    debounced_anomalies = 0
    raw_flags = 0

    base_records = df_base[["time", "rpm", "egt", "cht", "oil_pressure", "vibration"]].to_dict("records")
    for row in base_records:
        res = engine.score({
            "time": row["time"],
            "rpm": row["rpm"],
            "egt": row["egt"],
            "cht": row["cht"],
            "oil_pressure": row["oil_pressure"],
            "vibration": row["vibration"],
            "active_fault": "NONE",
        })
        if res["is_anomaly"]:
            debounced_anomalies += 1
        if res["raw_flag"]:
            raw_flags += 1

    fp_rate = (debounced_anomalies / len(df_base)) * 100.0
    print(f"  Raw Anomaly Flags: {raw_flags}/{len(df_base)} ({(raw_flags/len(df_base))*100:.2f}%)", flush=True)
    print(f"  Debounced False Positives (3-frame): {debounced_anomalies}/{len(df_base)} ({fp_rate:.2f}%)", flush=True)
    assert fp_rate <= 1.0, f"False positive rate {fp_rate:.2f}% exceeded 1.0% limit"

    # --------------------------------------------------------------------------
    # Benchmark 2: Frame-Level Detection Rate (Severity >= 0.7, label=1)
    # --------------------------------------------------------------------------
    print("\n[Benchmark 2] Frame-Level Detection Rate on Validation Fault Sets...", flush=True)
    val_high = df_val[(df_val["severity"] >= 0.7) & (df_val["label"] == 1)]
    grouped = val_high.groupby("injected_fault")

    results_table = []
    thresholds = {
        "COOLING_FAILURE": 95.0,
        "FUEL_STARVATION": 95.0,
        "SENSOR_DRIFT": 95.0,
        "IGNITION_MISFIRE": 95.0,
        "OIL_PRESSURE_LOSS": 75.0,
        "BEARING_WEAR": 75.0,
    }

    for fault, group in grouped:
        engine.reset_session_state()
        detected_frames = 0
        total_frames = len(group)
        group_records = group[["time", "rpm", "egt", "cht", "oil_pressure", "vibration"]].to_dict("records")

        for r in group_records:
            res = engine.score({
                "time": r["time"],
                "rpm": r["rpm"],
                "egt": r["egt"],
                "cht": r["cht"],
                "oil_pressure": r["oil_pressure"],
                "vibration": r["vibration"],
                "active_fault": fault,
            })
            if res["is_anomaly"] or res["raw_flag"]:
                detected_frames += 1

        rate = (detected_frames / max(1, total_frames)) * 100.0
        req = thresholds.get(fault, 75.0)
        status = "PASS" if rate >= req else "FAIL"

        results_table.append({
            "Fault": fault,
            "Frames": total_frames,
            "Detected": detected_frames,
            "Rate (%)": f"{rate:.1f}%",
            "Req (%)": f">={req:.0f}%",
            "Status": status,
        })

    # Print Table
    df_res = pd.DataFrame(results_table)
    print("\n" + df_res.to_string(index=False))

    for item in results_table:
        fault_name = item["Fault"]
        req_val = thresholds.get(fault_name, 75.0)
        rate_val = float(item["Rate (%)"].replace("%", ""))
        assert rate_val >= req_val, f"Fault {fault_name} detection {rate_val}% below required {req_val}%"

    # --------------------------------------------------------------------------
    # Benchmark 3: Detection Latency at Severity 1.0 (Limit: <= 10s, SENSOR_DRIFT <= 60s)
    # --------------------------------------------------------------------------
    print("\n[Benchmark 3] Evaluating Anomaly Detection Latency (Severity 1.0)...")
    latency_table = []

    for fault in FAULTS:
        sim = EngineSimulator()
        engine.reset_session_state()

        # Step 20 baseline frames
        for _ in range(20):
            sim.step()

        # Inject fault
        sim.trigger_fault(fault, severity=1.0)
        t_inject = sim.time
        detected = False
        t_detect = None

        # Step up to 150 frames (75s)
        for _ in range(150):
            f = sim.step()
            res = engine.score(f)
            if res["is_anomaly"] and not detected:
                detected = True
                t_detect = sim.time - t_inject
                break

        limit = 60.0 if fault == "SENSOR_DRIFT" else 10.0
        status = "PASS" if (detected and t_detect <= limit) else "FAIL"
        latency_str = f"{t_detect:.2f}s" if t_detect is not None else "TIMEOUT"

        latency_table.append({
            "Fault": fault,
            "Latency (s)": latency_str,
            "Limit (s)": f"<={limit:.0f}s",
            "Status": status,
        })

    df_lat = pd.DataFrame(latency_table)
    print("\n" + df_lat.to_string(index=False))

    for lat_item in latency_table:
        assert lat_item["Status"] == "PASS", f"Latency test failed for {lat_item['Fault']}"

    # --------------------------------------------------------------------------
    # Benchmark 4: Explainable AI (XAI) Attribution Accuracy
    # --------------------------------------------------------------------------
    print("\n[Benchmark 4] Evaluating Explainable AI (XAI) Top Reason Matching...")
    expected_reasons = {
        "COOLING_FAILURE": ["CHT Rise", "EGT Rise"],
        "OIL_PRESSURE_LOSS": ["Oil Pressure Drop"],
        "BEARING_WEAR": ["Vibration Rise"],
        "FUEL_STARVATION": ["RPM Instability", "EGT Rise"],
        "SENSOR_DRIFT": ["EGT Sensor Inconsistency", "EGT Rise"],
        "IGNITION_MISFIRE": ["RPM Instability", "Vibration Rise"],
    }

    for fault, valid_reasons in expected_reasons.items():
        sim = EngineSimulator()
        engine.reset_session_state()
        for _ in range(20):
            sim.step()
        sim.trigger_fault(fault, severity=1.0)
        # Advance into fault
        for _ in range(40):
            sim.step()
        # Evaluate frame
        f = sim.step()
        res = engine.score(f)
        top_reason = res["top_reasons"][0]["reason"]
        matched = top_reason in valid_reasons
        print(f"  {fault:20s} -> Top Reason: '{top_reason}' ({res['top_reasons'][0]['pct']}%) | Match: {'PASS' if matched else 'FAIL'}")
        assert matched, f"XAI Reason '{top_reason}' for {fault} did not match expected {valid_reasons}"

    print("\n" + "=" * 80)
    print("  >>> ALL AEROTWIN AI v2 QA BENCHMARKS PASSED RIGOROUSLY! <<<")
    print("=" * 80)


if __name__ == "__main__":
    run_qa_benchmark()
