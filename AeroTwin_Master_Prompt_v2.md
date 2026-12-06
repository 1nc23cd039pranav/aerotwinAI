You are a senior full-stack + ML engineer. Build "AeroTwin AI": a real-time digital twin and fault prediction system for MALE UAV piston engines, with mission-level decision support for defence use. Deliver a complete, runnable monorepo with setup instructions. Work phase by phase and verify each phase before moving on.

## Attached assets
- generate_data.py (attached, tested): contains the EngineSim physics model, the 6-fault catalog, and the baseline/fault data generators. Use it as the basis of /streamer/simulator.py. Keep the EngineSim class and its step(fault, severity) interface unchanged, and keep the data generator as /streamer/generate_data.py importing from simulator.py. If the file is not attached, re-implement it exactly as specified in Phase 2.
- ngafid_filter.py (optional): calibrates normal ranges against real general-aviation data. Skip it unless NGAFID files are present.

## Stack
- Frontend: Next.js 14 (App Router, TypeScript), Tailwind, shadcn/ui, lucide-react, Recharts (only).
- Backend: Supabase (Postgres + Realtime).
- Streamer/ML: Python 3.10+, numpy, pandas, scikit-learn, joblib, supabase-py, asyncio.
- Copilot: Groq or OpenAI (gpt-4o-mini), switchable via env var. Called server-side only.

## Repo layout
/web (Next.js) | /streamer (simulator.py, generate_data.py, ml_engine.py, main.py, data/, models/) | /supabase/schema.sql | /README.md | .env.example files

## Phase 1: Database (schema.sql)
Tables:
- engine_telemetry: id bigint identity PK, session_id uuid not null, created_at timestamptz default now(), rpm, egt, cht, oil_pressure, vibration, health_score, rul_hours, reliability_score (all double precision not null), is_anomaly boolean default false, active_fault varchar(50) default 'NONE', fault_severity double precision default 0, mission_status varchar(20) default 'CONTINUE', top_reasons jsonb default '[]', suggestion text default ''.
- system_commands: id bigint identity PK, created_at timestamptz default now(), command varchar(50) not null, severity double precision default 1.0, processed boolean default false.
- fault_events: id bigint identity PK, session_id uuid, fault varchar(50), severity double precision, injected_at timestamptz, detected_at timestamptz null, detection_time_s double precision null.
- copilot_logs (optional): id, created_at, session_id, active_fault, response text.
Index on (session_id, created_at). Enable RLS: anon can SELECT telemetry and fault_events, and INSERT system_commands only (demo-only, note this in the README); the Python streamer uses the service-role key. Add engine_telemetry, system_commands and fault_events to the supabase_realtime publication. Retention note: delete rows older than 24 h.

## Phase 2: Physics simulator (/streamer/simulator.py)
Cycle = 500 ms. Nominal cruise: RPM 5200 +/- 80, EGT 720 +/- 15 C, CHT 130 +/- 5 C, oil pressure 50 +/- 2 psi, vibration 0.3 +/- 0.03 g. CHT and EGT follow RPM/load with first-order lag (tau = 8 s, oil temp 30 s) plus Gaussian noise; oil pressure scales with RPM and falls with oil temp; vibration rises with RPM wander. Flight profile: climb, cruise, descent. Per-flight random ambient and sensor offsets so the baseline is not one fixed pattern.
Fault catalog (ramp in, scaled by severity 0-1):
- COOLING_FAILURE (10 s ramp): CHT +60, EGT +40
- OIL_PRESSURE_LOSS (10 s): oil pressure -25 psi, vibration +0.2
- BEARING_WEAR (10 s): vibration +0.6, oil pressure -3 psi
- FUEL_STARVATION (10 s): RPM oscillation, occasional EGT +80 spikes
- SENSOR_DRIFT (120 s): slow EGT measurement bias up to +50 C
- IGNITION_MISFIRE (5 s): intermittent RPM dips (-150 RPM in about 30% of frames), EGT -30 C with occasional spikes, vibration +0.25 g, CHT -5 C
Commands: TRIGGER_<FAULT> for each fault, and RESET.

## Phase 3: Data generation
Run generate_data.py to create data/baseline_normal.csv (20,000 normal frames, 10 flights) and data/faults_validation.csv (6 faults x 3 severities 0.4/0.7/1.0 x 3 repeats, with a label column = 1 once the fault is at least half developed). Baseline is for TRAINING only. The fault file is for VALIDATION only and must never be used for training.

## Phase 4: ML engine (/streamer/ml_engine.py)
Features per frame (keep rolling state per session):
- raw: rpm, egt, cht, oil_pressure, vibration
- residuals vs RPM (LinearRegression fitted on baseline): egt_res, cht_res, oil_res
- cross-sensor consistency: egt_x = egt minus LinearRegression(rpm, cht) -> egt prediction
- rolling: rpm_std (std of rpm diff, window 10), egt_res_m (mean, 40), cht_res_m (40), vib_m (20), egt_x_m (60)
Model: StandardScaler + IsolationForest(n_estimators=200, contamination=0.01), fitted on baseline ONLY.
Rule detectors (thresholds = 99.9th percentile of baseline): R1 rpm_std above threshold (RPM instability); R2 |egt_x_m| above threshold (EGT sensor inconsistency).
Raw flag = IF outlier OR R1 OR R2. is_anomaly = raw flag true for 3 consecutive frames.
Health score 0-100: 60% IF component (decision_function normalized between baseline 1st and 99th percentile) + 40% residual component (100 minus clipped max z-score of egt_res, cht_res, oil_res, vib_m scaled to 0-100). EMA smoothing (alpha 0.3). While R1 or R2 is active, cap health at 65.
RUL (hours): 500 h at 100% health; fit a linear trend to the last 60 s of health, extrapolate time to health = 20%, clamp 0-500, smooth. Document in README.
Mission reliability: R = 100 * (0.5*health/100 + 0.3*rul_margin + 0.2*stability). rul_margin = min(1, rul_hours / (10 * MISSION_REMAINING_H)) with MISSION_REMAINING_H an env var (default 3). stability = 1 minus the fraction of anomalous frames in the last 60 s. If a fault is detected, cap R at 60. Status: R >= 70 CONTINUE; 40-69 CAUTION (return to base advised); below 40 ABORT_RTB.
Explainability: take the scaled feature vector (z-scores vs baseline); contribution_i = z_i^2 / sum(z_j^2); group by sensor with direction into reasons: "Oil Pressure Drop", "CHT Rise", "EGT Rise", "EGT Drop", "Vibration Rise", "RPM Instability" (R1), "EGT Sensor Inconsistency" (R2). Return the top 3 as [{reason, pct}] summing to 100, and map the top reason to a suggestion via fmeca.ts rules (for example Oil Pressure Drop -> "Check for oil leak").
Expose a class with score(frame) -> {health, rul, reliability, mission_status, is_anomaly, top_reasons, suggestion}. Save the fitted model, scaler, regressions and thresholds with joblib; load on startup.

## Phase 5: Streamer (/streamer/main.py)
Async loop: subscribe to system_commands via Realtime (fallback: poll every 1 s), apply fault state to EngineSim, score with ml_engine, and insert into engine_telemetry every 500 ms. New session_id on each start. When a fault command is applied, insert a fault_events row (injected_at = now). When is_anomaly first becomes true after injection, set detected_at and detection_time_s. RESET closes the event and restores nominal state. Mark commands processed. Retry with exponential backoff; never crash on a network error.

## Phase 6: Dashboard (/web)
Dark aerospace-style UI (glass cards, mono numerals), mobile-responsive.
- Top row: Health gauge, RUL, Mission Reliability gauge (green/amber/red, percentage) with "Mission Status: Continue / Caution / Abort-RTB" and icon, Status badge (NOMINAL / WARNING / CRITICAL), active fault.
- Realtime: supabase.channel('engine_telemetry') on INSERT; rolling 120-point buffer; connection status and auto-reconnect.
- Charts (Recharts): RPM, EGT, CHT, oil pressure, vibration, health. Warning threshold lines; anomaly points in red.
- Fault Injection Panel: dropdown with all 6 faults (including Spark Plug Misfire = IGNITION_MISFIRE), severity slider, "Start Fault" button, RESET. Each inserts into system_commands. A "Detection Time" card counts up live after injection, then freezes at the final value (for example "32s") with an alert icon; subscribe to fault_events via Realtime.
- Explainable Alert card: when is_anomaly is true show a red "Engine Alert!" card with "Top Reason: Oil Pressure Drop (42%)" and "Suggestion: Check for oil leak", showing the top 3 reasons as small bars. A link opens the Copilot panel.
- Flight Timeline Replay: slider over the current session (fetched from DB). While scrubbing, pause live mode, show a "REPLAY" badge and a "Return to LIVE" button; mark anomalous segments on the track.
- Copilot panel: streams markdown.

## Phase 7: Copilot (/api/copilot)
- POST {cht, egt, rpm, oil_pressure, vibration, active_fault, health_score, top_reasons}.
- Ground the system prompt in a static FMECA knowledge base (/web/lib/fmeca.ts) covering all 6 faults: symptoms, probable causes, severity, immediate SOP, troubleshooting, and the short suggestion text. The model may only use this knowledge base; otherwise it says "insufficient data".
- Output exactly 3 markdown steps: 1) Immediate action 2) Diagnosis checks 3) Maintenance follow-up.
- Auto-trigger on the first is_anomaly=true per fault with a 30 s cooldown and caching per active_fault. Manual chat input. API keys server-side only. Handle timeouts and rate limits gracefully.

## Phase 8: QA (print a results table; never fake numbers)
- False positives on baseline (after the 3-frame debounce): at most 1%.
- Frame-level detection on faults_validation.csv (frames labeled 1, debounced), severity >= 0.7: at least 95% for COOLING_FAILURE, FUEL_STARVATION, SENSOR_DRIFT, IGNITION_MISFIRE; at least 75% for OIL_PRESSURE_LOSS and BEARING_WEAR. Reference implementation measured 0.8 to 1.0 on all of these. Report low-severity (0.4) results honestly as a known limitation in the README.
- Detection time at severity 1.0: 10 s or less for every fault except SENSOR_DRIFT (60 s or less).
- Top reason matches the injected fault for OIL_PRESSURE_LOSS, COOLING_FAILURE and BEARING_WEAR; for IGNITION_MISFIRE accept "RPM Instability" or "Vibration Rise".
- E2E: inject COOLING_FAILURE -> health drops, badge red, detection timer freezes, alert card appears, reliability drops to CAUTION or ABORT_RTB, Copilot answers within 5 s -> RESET recovers within 15 s.
- README: 90-second demo script (inject fault -> detection timer -> alert card -> reliability drop -> Copilot SOP -> replay), RUL and reliability formulas, assumptions, and limitations.

## Rules
Production-quality typed code; no placeholders or TODOs. Provide .env.example, exact setup/run commands (including running generate_data.py and training before starting the streamer) and a short troubleshooting section. Ask no questions; make reasonable assumptions and list them in the README.
