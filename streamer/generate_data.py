"""
AeroTwin AI v2 — Data Generator
Generates:
1. data/baseline_normal.csv: 20,000 normal baseline frames across 10 simulated flights
2. data/faults_validation.csv: 6 faults x 3 severities (0.4, 0.7, 1.0) x 3 repeats
   with label = 1 once the fault is at least half developed (ramp >= 0.5)
"""

from __future__ import annotations
import os
import pandas as pd
from simulator import EngineSimulator, FAULTS

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")

def generate_baseline_normal(n_total_frames: int = 20000, n_flights: int = 10) -> pd.DataFrame:
    """Generates 20,000 normal baseline frames across 10 flights with varying ambient conditions."""
    frames_per_flight = n_total_frames // n_flights
    all_rows = []

    print(f"[DataGen] Generating {n_total_frames} normal baseline frames across {n_flights} flights...")
    for flight_id in range(1, n_flights + 1):
        sim = EngineSimulator()
        for step_i in range(frames_per_flight):
            f = sim.step()
            all_rows.append({
                "flight_id": flight_id,
                "step": step_i,
                "time": f["time"],
                "rpm": f["rpm"],
                "egt": f["egt"],
                "cht": f["cht"],
                "oil_pressure": f["oil_pressure"],
                "vibration": f["vibration"],
                "active_fault": "NONE",
                "fault_severity": 0.0,
                "label": 0,
            })

    df = pd.DataFrame(all_rows)
    os.makedirs(DATA_DIR, exist_ok=True)
    out_path = os.path.join(DATA_DIR, "baseline_normal.csv")
    df.to_csv(out_path, index=False)
    print(f"[DataGen] Saved baseline dataset: {out_path} ({len(df)} rows)")
    return df


def generate_faults_validation() -> pd.DataFrame:
    """
    Generates validation dataset:
    6 faults x 3 severities (0.4, 0.7, 1.0) x 3 repeats.
    Label = 1 once the fault is at least half developed (ramp factor >= 0.5).
    """
    severities = [0.4, 0.7, 1.0]
    repeats = 3
    all_rows = []

    print("[DataGen] Generating synthetic fault validation dataset...")
    for fault in FAULTS:
        for sev in severities:
            for rep in range(1, repeats + 1):
                sim = EngineSimulator()
                # Run 10 seconds of baseline first (20 frames)
                for step_i in range(20):
                    f = sim.step()
                    all_rows.append({
                        "fault_id": f"{fault}_sev{sev}_rep{rep}",
                        "active_fault": "NONE",
                        "injected_fault": fault,
                        "severity": sev,
                        "time": f["time"],
                        "rpm": f["rpm"],
                        "egt": f["egt"],
                        "cht": f["cht"],
                        "oil_pressure": f["oil_pressure"],
                        "vibration": f["vibration"],
                        "label": 0,
                    })

                # Inject fault
                sim.trigger_fault(fault, severity=sev)
                # Step through fault: run 160 frames (80s, covering 10s ramps and 120s sensor drift)
                for step_i in range(20, 180):
                    f = sim.step()
                    ramp = sim._get_ramp_factor()
                    label = 1 if ramp >= 0.5 else 0
                    all_rows.append({
                        "fault_id": f"{fault}_sev{sev}_rep{rep}",
                        "active_fault": fault,
                        "injected_fault": fault,
                        "severity": sev,
                        "time": f["time"],
                        "rpm": f["rpm"],
                        "egt": f["egt"],
                        "cht": f["cht"],
                        "oil_pressure": f["oil_pressure"],
                        "vibration": f["vibration"],
                        "label": label,
                    })

    df = pd.DataFrame(all_rows)
    os.makedirs(DATA_DIR, exist_ok=True)
    out_path = os.path.join(DATA_DIR, "faults_validation.csv")
    df.to_csv(out_path, index=False)
    print(f"[DataGen] Saved validation dataset: {out_path} ({len(df)} rows)")
    return df


def main():
    generate_baseline_normal()
    generate_faults_validation()
    print("[DataGen] All datasets generated successfully!")


if __name__ == "__main__":
    main()

