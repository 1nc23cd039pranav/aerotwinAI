"""
AeroTwin AI v2 — Real-Time Telemetry Streamer & Hardware-in-the-Loop Event Tracker
Executes 500 ms simulation loop, scores propulsion health with ml_engine (v2),
tracks fault_events latency (injected_at -> detected_at -> detection_time_s),
and streams rich telemetry payloads to Supabase engine_telemetry.
"""

from __future__ import annotations
import os
import sys
import time
import uuid
import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

from dotenv import load_dotenv
from simulator import EngineSimulator, FAULTS
from ml_engine import MLEngine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
    stream=sys.stdout
)
logger = logging.getLogger("AeroTwinStreamerV2")

load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL", "")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY") or os.getenv("SUPABASE_KEY") or os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")

# Avoid local 'supabase' directory collision with pip package
root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path = [p for p in sys.path if os.path.abspath(p) != root_dir and p not in ("", ".")]

try:
    from supabase import create_client, Client
    HAS_SUPABASE = True
except ImportError:
    HAS_SUPABASE = False
    logger.warning("supabase-py library not installed. Running in standalone local mode.")


class TelemetryStreamerV2:
    def __init__(self):
        self.session_id = str(uuid.uuid4())
        self.simulator = EngineSimulator(dt=0.5)
        self.ml_engine = MLEngine()
        self.supabase: Optional[Client] = None
        self.connected = False
        self.last_command_poll = 0.0
        self.backoff_sec = 1.0

        # Latency tracking for active fault event
        self.active_event_id: Optional[int] = None
        self.active_event_fault: str = "NONE"
        self.active_event_injected_at: Optional[float] = None
        self.active_event_detected: bool = False

    def init_supabase(self):
        if HAS_SUPABASE and SUPABASE_URL and SUPABASE_SERVICE_KEY and "your-project" not in SUPABASE_URL:
            try:
                self.supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
                self.connected = True
                logger.info(f"Connected to Supabase at: {SUPABASE_URL[:32]}...")
            except Exception as e:
                logger.warning(f"Could not connect to Supabase: {e}. Running in console mode.")
                self.connected = False
        else:
            logger.info("Supabase credentials not configured. Running in standalone console mode.")
            self.connected = False

    async def poll_system_commands(self):
        if not self.connected or self.supabase is None:
            return

        try:
            resp = (
                self.supabase.table("system_commands")
                .select("id, command, severity")
                .eq("processed", False)
                .order("created_at", desc=False)
                .limit(5)
                .execute()
            )

            if resp.data:
                for row in resp.data:
                    cmd_id = row["id"]
                    cmd_name = str(row["command"]).strip().upper()
                    severity = float(row.get("severity") or 1.0)

                    logger.info(f"System command received: '{cmd_name}' (severity={severity})")

                    if cmd_name == "RESET":
                        self.simulator.reset_fault()
                        # Close active fault event
                        self.active_event_id = None
                        self.active_event_fault = "NONE"
                        self.active_event_injected_at = None
                        self.active_event_detected = False
                    else:
                        fault_target = cmd_name.replace("TRIGGER_", "")
                        if fault_target in FAULTS:
                            self.simulator.trigger_fault(fault_target, severity)
                            # Insert fault_events row
                            try:
                                fe_resp = self.supabase.table("fault_events").insert({
                                    "session_id": self.session_id,
                                    "fault": fault_target,
                                    "severity": severity,
                                    "injected_at": datetime.now(timezone.utc).isoformat(),
                                }).execute()
                                if fe_resp.data:
                                    self.active_event_id = fe_resp.data[0]["id"]
                                    self.active_event_fault = fault_target
                                    self.active_event_injected_at = time.time()
                                    self.active_event_detected = False
                            except Exception as fe_err:
                                logger.warning(f"Failed to record fault_event: {fe_err}")

                    # Mark command processed
                    self.supabase.table("system_commands").update({"processed": True}).eq("id", cmd_id).execute()

        except Exception as e:
            logger.debug(f"Command poll note: {e}")

    async def update_fault_detection_time(self, detection_time_s: float):
        """Updates fault_events record when anomaly is first detected."""
        if not self.connected or self.supabase is None or not self.active_event_id:
            return

        try:
            now_iso = datetime.now(timezone.utc).isoformat()
            self.supabase.table("fault_events").update({
                "detected_at": now_iso,
                "detection_time_s": round(detection_time_s, 2),
            }).eq("id", self.active_event_id).execute()
            logger.info(f"Recorded detection_time: {detection_time_s:.2f}s for event #{self.active_event_id}")
        except Exception as e:
            logger.warning(f"Failed to update fault_events detection time: {e}")

    async def insert_telemetry_with_retry(self, record: dict) -> bool:
        if not self.connected or self.supabase is None:
            return False

        try:
            self.supabase.table("engine_telemetry").insert(record).execute()
            self.backoff_sec = 1.0
            return True
        except Exception as e:
            logger.warning(f"Error inserting telemetry: {e}. Backing off {self.backoff_sec:.1f}s")
            await asyncio.sleep(min(5.0, self.backoff_sec))
            self.backoff_sec = min(15.0, self.backoff_sec * 1.5)
            return False

    async def run(self):
        logger.info("=== Starting AeroTwin Telemetry Streamer v2 ===")
        logger.info(f"Session ID: {self.session_id}")
        logger.info("Cycle: 500 ms (2.0 Hz)")

        if not self.ml_engine.load():
            logger.info("Training baseline model on 20k frames...")
            self.ml_engine.train_baseline()

        self.init_supabase()

        tick = 0
        cycle_dt = 0.5

        try:
            while True:
                start_time = time.time()

                if start_time - self.last_command_poll >= 1.0:
                    await self.poll_system_commands()
                    self.last_command_poll = start_time

                # 1. Physics step
                state = self.simulator.step()

                # 2. Digital Twin ML scoring (v2)
                score_res = self.ml_engine.score(state)

                # Check if this frame marks first detection of active fault event
                if (
                    score_res["is_anomaly"]
                    and self.active_event_id
                    and not self.active_event_detected
                    and self.active_event_injected_at is not None
                ):
                    detection_time = time.time() - self.active_event_injected_at
                    self.active_event_detected = True
                    await self.update_fault_detection_time(detection_time)

                # 3. Construct telemetry payload
                payload = {
                    "session_id": self.session_id,
                    "rpm": state["rpm"],
                    "egt": state["egt"],
                    "cht": state["cht"],
                    "oil_pressure": state["oil_pressure"],
                    "vibration": state["vibration"],
                    "health_score": score_res["health_score"],
                    "rul_hours": score_res["rul_hours"],
                    "reliability_score": score_res["reliability_score"],
                    "is_anomaly": score_res["is_anomaly"],
                    "active_fault": state["active_fault"],
                    "fault_severity": state["fault_severity"],
                    "mission_status": score_res["mission_status"],
                    "top_reasons": score_res["top_reasons"],
                    "suggestion": score_res["suggestion"],
                }

                # 4. Stream to Supabase
                await self.insert_telemetry_with_retry(payload)

                if tick % 4 == 0:
                    top_r = score_res["top_reasons"][0]["reason"] if score_res["top_reasons"] else "None"
                    top_p = score_res["top_reasons"][0]["pct"] if score_res["top_reasons"] else 0
                    logger.info(
                        f"[{score_res['mission_status']:9s}] "
                        f"Health:{score_res['health_score']:5.1f}% | "
                        f"Rel:{score_res['reliability_score']:5.1f}% | "
                        f"RUL:{score_res['rul_hours']:5.1f}h | "
                        f"Top: {top_r} ({top_p}%) | "
                        f"{state['active_fault']}"
                    )

                tick += 1
                elapsed = time.time() - start_time
                await asyncio.sleep(max(0.005, cycle_dt - elapsed))

        except asyncio.CancelledError:
            logger.info("Streamer stopped.")
        except KeyboardInterrupt:
            logger.info("Streamer terminated by user.")


def main():
    streamer = TelemetryStreamerV2()
    asyncio.run(streamer.run())


if __name__ == "__main__":
    main()
