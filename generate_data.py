"""
generate_data.py - synthetic MALE UAV piston-engine telemetry for AeroTwin.

Writes two files into --out (default ./data):
  baseline_normal.csv   normal-operation flights   -> TRAIN the Isolation Forest on this ONLY
  faults_validation.csv flights with injected faults (6 fault types) -> use ONLY to measure detection rate/delay

The EngineSim class is reusable: the live streamer calls sim.step(fault, severity)
every 500 ms, so training data and live data come from the same physics.

Usage:
  python generate_data.py                 # 20k baseline frames + fault set
  python generate_data.py --check         # also fit IF and print detection / false-positive rates
"""
import argparse
import os

import numpy as np
import pandas as pd

DT = 0.5  # seconds per frame (500 ms cycle)
FAULTS = ["COOLING_FAILURE", "OIL_PRESSURE_LOSS", "BEARING_WEAR", "FUEL_STARVATION", "SENSOR_DRIFT",
          "IGNITION_MISFIRE"]
RAMP_S = {"COOLING_FAILURE": 10, "OIL_PRESSURE_LOSS": 10, "BEARING_WEAR": 10,
          "FUEL_STARVATION": 10, "SENSOR_DRIFT": 120, "IGNITION_MISFIRE": 5}  # drift is slow by design


class EngineSim:
    """First-order thermal model with a climb/cruise/descent profile."""

    def __init__(self, seed=0, flight_frames=3600):
        self.rng = np.random.default_rng(seed)
        self.n = flight_frames
        self.i = 0
        # per-flight variability so the baseline is not one fixed pattern
        self.amb = self.rng.normal(0, 4)          # ambient/cooling offset (deg C)
        self.cht_bias = self.rng.normal(0, 2)
        self.egt_bias = self.rng.normal(0, 5)
        self.cht, self.egt, self.oil_t = 130.0 + self.amb, 720.0, 90.0
        self.rpm_noise = 0.0
        self.fault_t = 0.0   # seconds since the active fault started
        self.prev_fault = "NONE"

    def rpm_target(self):
        f = self.i / self.n
        if f < 0.10:                       # climb
            return 5200 + 400 * (1 - f / 0.10) * 0.8 + 100
        if f < 0.80:                       # cruise with slow drift
            return 5200 + 60 * np.sin(2 * np.pi * self.i * DT / 300)
        return 5200 - 500 * (f - 0.80) / 0.20   # descent

    def step(self, fault="NONE", severity=1.0):
        rng = self.rng
        if fault != self.prev_fault:
            self.fault_t, self.prev_fault = 0.0, fault
        ramp = 0.0
        if fault != "NONE":
            self.fault_t += DT
            ramp = min(self.fault_t / RAMP_S[fault], 1.0) * severity

        target = self.rpm_target()
        self.rpm_noise = 0.85 * self.rpm_noise + rng.normal(0, 25)   # AR(1) wander
        rpm = target + self.rpm_noise
        load = rpm / 5200.0

        cht_ss = 130 + 40 * (load - 1) + self.amb + self.cht_bias
        egt_ss = 720 + 90 * (load - 1) + self.egt_bias
        oil_t_ss = 90 + 20 * (load - 1) + 0.5 * self.amb
        oil_p_off = vib_off = egt_meas_bias = 0.0
        rpm_extra = 0.0

        if fault == "COOLING_FAILURE":
            cht_ss += 60 * ramp
            egt_ss += 40 * ramp
        elif fault == "OIL_PRESSURE_LOSS":
            oil_p_off -= 25 * ramp
            vib_off += 0.2 * ramp
        elif fault == "BEARING_WEAR":
            vib_off += 0.6 * ramp
            oil_p_off -= 3 * ramp
        elif fault == "FUEL_STARVATION":
            rpm_extra = 250 * ramp * np.sin(self.i * DT * 2.1) + rng.normal(0, 60 * ramp)
            if rng.random() < 0.15 * ramp:
                egt_ss += 80 * ramp
        elif fault == "SENSOR_DRIFT":
            egt_meas_bias = 50 * ramp
        elif fault == "IGNITION_MISFIRE":      # intermittent power loss: RPM dips, cooler EGT
            egt_ss -= 30 * ramp
            cht_ss -= 5 * ramp
            vib_off += 0.25 * ramp
            if rng.random() < 0.3:
                rpm_extra = -150 * ramp
            if rng.random() < 0.1 * ramp:
                egt_ss += 40

        rpm += rpm_extra
        # first-order lag (tau = 8 s for CHT/EGT, 30 s for oil)
        self.cht += (DT / 8.0) * (cht_ss - self.cht)
        self.egt += (DT / 8.0) * (egt_ss - self.egt)
        self.oil_t += (DT / 30.0) * (oil_t_ss - self.oil_t)

        oil_p = 50 + 8 * (load - 1) - 0.08 * (self.oil_t - 90) + oil_p_off + rng.normal(0, 0.8)
        vib = 0.3 + 0.0004 * abs(self.rpm_noise) + 0.05 * (load - 1) + vib_off + rng.normal(0, 0.012)

        self.i += 1
        return {
            "rpm": rpm + rng.normal(0, 8),
            "egt": self.egt + egt_meas_bias + rng.normal(0, 5),
            "cht": self.cht + rng.normal(0, 1.5),
            "oil_pressure": oil_p,
            "vibration": max(vib, 0.0),
            "active_fault": fault,
            "fault_severity": severity if fault != "NONE" else 0.0,
            "ramp": ramp,
        }


def make_flight(flight_id, seed, frames, fault="NONE", severity=1.0, fault_start=1200):
    sim = EngineSim(seed=seed, flight_frames=frames)
    rows = []
    for k in range(frames):
        active = fault if (fault != "NONE" and k >= fault_start) else "NONE"
        r = sim.step(active, severity)
        r.update(flight_id=flight_id, frame=k)
        rows.append(r)
    df = pd.DataFrame(rows)
    df["label"] = (df["ramp"] >= 0.5 * df["fault_severity"].clip(lower=1e-9)) & (df["fault_severity"] > 0)
    df["label"] = df["label"].astype(int)  # 1 once the fault is at least half developed
    return df


def build_baseline(total_frames=20000, flight_frames=2000, seed=1):
    n = int(np.ceil(total_frames / flight_frames))
    return pd.concat([make_flight(f"N{j:03d}", seed + j, flight_frames) for j in range(n)], ignore_index=True)


def build_faults(seed=1000, flight_frames=1800, reps=3, severities=(0.4, 0.7, 1.0)):
    parts, j = [], 0
    for fault in FAULTS:
        for sev in severities:
            for _ in range(reps):
                parts.append(make_flight(f"F{j:03d}", seed + j, flight_frames, fault, sev, fault_start=600))
                j += 1
    return pd.concat(parts, ignore_index=True)


def quick_check(base, faults):
    """Sanity check only: the real ML engine lives in ml_engine.py."""
    from sklearn.ensemble import IsolationForest
    from sklearn.linear_model import LinearRegression
    from sklearn.preprocessing import StandardScaler

    cols = ["rpm", "egt", "cht", "oil_pressure", "vibration"]
    reg = {c: LinearRegression().fit(base[["rpm"]], base[c]) for c in ["egt", "cht", "oil_pressure"]}

    def feats(d):
        x = d[cols].copy()
        for c, m in reg.items():
            x[c + "_res"] = d[c] - m.predict(d[["rpm"]])
        return x

    sc = StandardScaler().fit(feats(base))
    model = IsolationForest(n_estimators=200, contamination=0.01, random_state=0).fit(sc.transform(feats(base)))
    pred = lambda d: model.predict(sc.transform(feats(d))) == -1

    fp = pred(base).mean()
    f = faults.copy()
    f["flag"] = pred(f)
    on = f[f["label"] == 1]
    print(f"False-positive rate on normal frames: {fp:.1%}")
    print(f"Detection rate (frames where fault >= half developed): {on['flag'].mean():.1%}")
    print(on.groupby("active_fault")["flag"].mean().round(3).to_string())


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data")
    ap.add_argument("--baseline-frames", type=int, default=20000)
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    base = build_baseline(a.baseline_frames)
    faults = build_faults()
    base.to_csv(os.path.join(a.out, "baseline_normal.csv"), index=False)
    faults.to_csv(os.path.join(a.out, "faults_validation.csv"), index=False)
    print(f"baseline: {len(base):,} frames | faults: {len(faults):,} frames "
          f"({faults['flight_id'].nunique()} flights)")
    print(base[["rpm", "egt", "cht", "oil_pressure", "vibration"]].describe().loc[["mean", "std", "min", "max"]].round(2))
    if a.check:
        quick_check(base, faults)
