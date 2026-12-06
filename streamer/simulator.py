"""
AeroTwin AI v2 — Thermodynamic Physics Simulator
Real-time Digital Twin for MALE UAV Piston Engines.

Implements coupled first-order thermal lag dynamics (tau=8s, oil temp 30s),
RPM-load coupling, slow flight profiles, per-flight ambient/sensor offsets,
and the full 6-fault catalog including IGNITION_MISFIRE (Spark Plug Misfire).
"""

from __future__ import annotations
import math
import random
from typing import Dict, Any, Tuple

FAULTS = [
    "COOLING_FAILURE",
    "OIL_PRESSURE_LOSS",
    "BEARING_WEAR",
    "FUEL_STARVATION",
    "SENSOR_DRIFT",
    "IGNITION_MISFIRE",
]

class EngineSimulator:
    """
    Thermodynamic state simulator for Rotax / MALE UAV-class piston engines.
    Cycle time: dt = 0.5 seconds (500 ms).
    """

    def __init__(self, dt: float = 0.5, tau_thermal: float = 8.0, tau_oil: float = 30.0):
        self.dt = dt
        self.tau = tau_thermal
        self.tau_oil = tau_oil
        self.time = 0.0

        # Per-flight random ambient and calibration sensor offsets
        self.ambient_temp_offset = random.gauss(0.0, 3.0) # +/- 3 C ambient
        self.sensor_cht_offset = random.gauss(0.0, 1.0)
        self.sensor_egt_offset = random.gauss(0.0, 2.5)

        # Thermal states (state variables for first-order lag)
        self.egt_state = 720.0 + self.sensor_egt_offset
        self.cht_state = 130.0 + self.sensor_cht_offset
        self.oil_temp_state = 90.0 + self.ambient_temp_offset

        # Active fault state
        self.active_fault = "NONE"
        self.fault_severity = 0.0
        self.fault_start_time = 0.0
        self.drift_accumulator = 0.0

    def trigger_fault(self, fault_name: str, severity: float = 1.0) -> None:
        """Injects or updates the active fault mode."""
        fault_upper = fault_name.upper().replace("TRIGGER_", "")
        if fault_upper in FAULTS:
            self.active_fault = fault_upper
            self.fault_severity = max(0.05, min(1.0, float(severity)))
            self.fault_start_time = self.time
            self.drift_accumulator = 0.0
        elif fault_upper == "RESET" or fault_upper == "NONE":
            self.reset_fault()

    def reset_fault(self) -> None:
        """Restores engine to nominal baseline."""
        self.active_fault = "NONE"
        self.fault_severity = 0.0
        self.fault_start_time = 0.0
        self.drift_accumulator = 0.0

    def _get_ramp_factor(self) -> float:
        """Returns 0.0 -> 1.0 ramp factor according to fault-specific duration."""
        if self.active_fault == "NONE":
            return 0.0
        elapsed = self.time - self.fault_start_time
        if elapsed <= 0:
            return 0.0

        durations = {
            "COOLING_FAILURE": 10.0,
            "OIL_PRESSURE_LOSS": 10.0,
            "BEARING_WEAR": 10.0,
            "FUEL_STARVATION": 10.0,
            "SENSOR_DRIFT": 120.0, # 120s slow ramp as specified in prompt v2
            "IGNITION_MISFIRE": 5.0, # 5s ramp
        }
        ramp_dur = durations.get(self.active_fault, 10.0)
        return min(1.0, elapsed / ramp_dur)

    def _get_flight_profile_rpm_delta(self) -> float:
        """Slow flight profile (climb, cruise, descent) so baseline is not flat."""
        wave1 = 140.0 * math.sin(2.0 * math.pi * self.time / 320.0)
        wave2 = 60.0 * math.sin(2.0 * math.pi * self.time / 110.0)
        return wave1 + wave2

    def step(self, fault_override: str | None = None, severity_override: float | None = None) -> Dict[str, Any]:
        """
        Executes one 500 ms physics step. Supports direct step(fault, severity) interface.
        """
        if fault_override is not None:
            if fault_override != self.active_fault:
                self.trigger_fault(fault_override, severity_override or 1.0)
            elif severity_override is not None:
                self.fault_severity = severity_override

        self.time += self.dt
        ramp = self._get_ramp_factor() * self.fault_severity

        # --- 1. Base RPM & Flight Profile ---
        profile_delta = self._get_flight_profile_rpm_delta()
        base_target_rpm = 5200.0 + profile_delta
        rpm_noise = random.gauss(0.0, 25.0)

        rpm_fault_delta = 0.0
        if self.active_fault == "FUEL_STARVATION":
            # RPM oscillation
            osc = math.sin(self.time * 4.0) * 300.0 + random.gauss(0.0, 140.0)
            rpm_fault_delta = -ramp * (260.0 + abs(osc))

        elif self.active_fault == "IGNITION_MISFIRE":
            # Intermittent RPM dips (-150 RPM in about 30% of frames)
            if random.random() < 0.30:
                rpm_fault_delta = -ramp * random.uniform(120.0, 180.0)

        actual_rpm = max(3000.0, min(6200.0, base_target_rpm + rpm_noise + rpm_fault_delta))
        rpm_dev = actual_rpm - 5200.0

        # --- 2. Coupled EGT and CHT with First-Order Lag (tau=8s) ---
        target_egt = 720.0 + (rpm_dev / 80.0) * 10.0 + self.sensor_egt_offset
        target_cht = 130.0 + (rpm_dev / 80.0) * 3.5 + self.sensor_cht_offset

        egt_fault_offset = 0.0
        cht_fault_offset = 0.0

        if self.active_fault == "COOLING_FAILURE":
            # CHT +60, EGT +40
            cht_fault_offset = ramp * 60.0
            egt_fault_offset = ramp * 40.0

        elif self.active_fault == "FUEL_STARVATION":
            # Occasional EGT +80 spikes
            spike = 80.0 if random.random() < 0.35 else 20.0
            egt_fault_offset = ramp * (30.0 + spike)

        elif self.active_fault == "SENSOR_DRIFT":
            # Slow EGT measurement bias up to +50 C (120 s ramp)
            egt_fault_offset = ramp * 50.0

        elif self.active_fault == "IGNITION_MISFIRE":
            # EGT -30 C with occasional unburnt fuel exhaust spikes, CHT -5 C
            misfire_spike = 60.0 if random.random() < 0.15 else 0.0
            egt_fault_offset = -ramp * 30.0 + (ramp * misfire_spike)
            cht_fault_offset = -ramp * 5.0

        # Euler step for thermal states
        alpha_t = self.dt / max(1.0, self.tau)
        self.egt_state += alpha_t * (target_egt - self.egt_state)
        self.cht_state += alpha_t * (target_cht - self.cht_state)

        # Oil temp thermal lag (tau = 30 s)
        target_oil_temp = 90.0 + 0.35 * (self.cht_state - 130.0) + self.ambient_temp_offset
        alpha_oil = self.dt / max(1.0, self.tau_oil)
        self.oil_temp_state += alpha_oil * (target_oil_temp - self.oil_temp_state)

        measured_egt = self.egt_state + egt_fault_offset + random.gauss(0.0, 2.5)
        measured_cht = self.cht_state + cht_fault_offset + random.gauss(0.0, 1.0)

        # --- 3. Oil Pressure ---
        # Scales with RPM and falls with oil temp
        oil_rpm_effect = (rpm_dev / 200.0) * 0.8
        oil_temp_effect = -0.15 * (self.oil_temp_state - 90.0)
        oil_noise = random.gauss(0.0, 0.4)

        oil_fault_offset = 0.0
        if self.active_fault == "OIL_PRESSURE_LOSS":
            # oil pressure -25 psi
            oil_fault_offset = -ramp * 25.0
        elif self.active_fault == "BEARING_WEAR":
            # oil pressure -3 psi
            oil_fault_offset = -ramp * 3.0

        measured_oil_pressure = max(
            5.0, 50.0 + oil_rpm_effect + oil_temp_effect + oil_fault_offset + oil_noise
        )

        # --- 4. Vibration ---
        # Rises with RPM wander
        vib_rpm_effect = 0.00015 * abs(rpm_dev)
        vib_noise = random.gauss(0.0, 0.010)

        vib_fault_offset = 0.0
        if self.active_fault == "OIL_PRESSURE_LOSS":
            vib_fault_offset = ramp * 0.20
        elif self.active_fault == "BEARING_WEAR":
            vib_fault_offset = ramp * 0.60
        elif self.active_fault == "FUEL_STARVATION":
            vib_fault_offset = ramp * 0.25
        elif self.active_fault == "IGNITION_MISFIRE":
            # vibration +0.25 g
            vib_fault_offset = ramp * 0.25

        measured_vibration = max(
            0.05, 0.30 + vib_rpm_effect + vib_fault_offset + vib_noise
        )

        return {
            "time": round(self.time, 2),
            "rpm": round(actual_rpm, 1),
            "egt": round(measured_egt, 2),
            "cht": round(measured_cht, 2),
            "oil_pressure": round(measured_oil_pressure, 2),
            "vibration": round(measured_vibration, 4),
            "active_fault": self.active_fault,
            "fault_severity": round(self.fault_severity, 2),
        }

# Alias for backward compatibility with prompt assets
EngineSim = EngineSimulator
