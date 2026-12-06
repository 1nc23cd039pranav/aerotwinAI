# AeroTwin AI v2 — Real-Time Digital Twin & Fault Prediction for MALE UAV Piston Engines

[![Stack: Next.js 14](https://img.shields.io/badge/Frontend-Next.js%2014%20(App%20Router)-black?style=flat&logo=next.js)](https://nextjs.org/)
[![Backend: Supabase](https://img.shields.io/badge/Backend-Supabase%20(PostgreSQL%20%2B%20Realtime)-3ECF8E?style=flat&logo=supabase)](https://supabase.com/)
[![ML Engine: Scikit-Learn](https://img.shields.io/badge/ML%20Engine-Isolation%20Forest%20%2B%20Physics%20Residuals-F7931E?style=flat&logo=scikit-learn)](https://scikit-learn.org/)
[![Charts: Recharts](https://img.shields.io/badge/Charts-Recharts%20(Exclusively)-22b5bf?style=flat)](https://recharts.org/)
[![Copilot: Gemini & Groq](https://img.shields.io/badge/Copilot-Google%20Gemini%20%26%20Groq%20(FMECA%20Grounded)-orange?style=flat)](https://ai.google.dev/)

**AeroTwin AI v2** is an end-to-end, software-defined Digital Twin and Predictive Maintenance system engineered for Medium-Altitude Long-Endurance (MALE) Unmanned Aerial Vehicle (UAV) aero piston engines (Rotax 914-class propulsion).

---

## Architecture Overview

```
                                      +---------------------------------------------+
                                      |       AeroTwin Streamer v2 (Python)         |
                                      |  - Coupled Thermodynamic Physics Simulator  |
                                      |  - 14-Feature ML Digital Twin + XAI Engine  |
                                      |  - Mission Reliability (CONTINUE/CAUTION/ABORT)|
                                      |  - 500 ms Streaming Loop (2.0 Hz)           |
                                      +----------------------+----------------------+
                                                             |
                                           service_role      | (INSERT telemetry)
                                           WebSocket / REST  v (LISTEN commands)
                                      +---------------------------------------------+
                                      |         Supabase Cloud Backend              |
                                      |  - engine_telemetry (Table + Realtime)      |
                                      |  - system_commands (Table + Realtime)       |
                                      |  - fault_events (Hardware-in-the-Loop Latency)|
                                      |  - RLS Policies + 24-hr Purge Function      |
                                      +----------------------+----------------------+
                                                             |
                                           anon WebSocket    | (Realtime Channel)
                                           Server Actions    v (POST /api/command)
+------------------------------------------------------------+----------------------+
|                         AeroTwin Next.js 14 Web Dashboard                         |
|  * Aerospace Glassmorphism HUD (Tailwind + Monospace Tabular Numerals)            |
|  * Real-Time Telemetry Gauges (Health 0-100%, Reliability 0-100%, RUL 0-500h)    |
|  * Mission Status Banner (CONTINUE / CAUTION / ABORT_RTB)                        |
|  * Explainable AI (XAI) Attribution Card (Top Reasons % + FMECA Action)           |
|  * Synchronized Recharts Line Graphs with Warning Thresholds & Anomaly Highlight |
|  * Fault Injection Panel (6 Modes + Severity Slider + Live Latency Meter)         |
|  * Historical Flight Timeline Replay Slider with Anomaly Segment Markers          |
|  * Dual-Engine AI Copilot (Google Gemini & Groq LLM FMECA SOP Generator)          |
+-----------------------------------------------------------------------------------+
```

---

## Monorepo Directory Layout

```
.
├── /web                         # Next.js 14 App Router Web Application
│   ├── /app
│   │   ├── /api/command/route.ts# Command dispatch endpoint (inserts to system_commands)
│   │   ├── /api/copilot/route.ts# FMECA-grounded XAI Copilot (Google Gemini & Groq)
│   │   ├── globals.css          # Aerospace dark styling & glassmorphism
│   │   ├── layout.tsx           # Global root layout
│   │   └── page.tsx             # Main Mission Control Dashboard
│   ├── /components
│   │   ├── CopilotPanel.tsx     # Dual AI copilot panel (Gemini & Groq toggle)
│   │   ├── ExplainableAlertCard.tsx # Red alert card with XAI attribution bars
│   │   ├── FaultInjectionPanel.tsx # 6-fault injector, severity & latency meter
│   │   ├── MetricsTopRow.tsx    # Health, RUL, Mission Reliability gauges
│   │   ├── TelemetryCharts.tsx  # 6 Recharts synchronized sensor plots
│   │   └── TimelineReplay.tsx   # Scrub timeline replay with anomaly tracks
│   ├── /lib
│   │   ├── fmeca.ts             # Static FMECA matrix covering all 6 fault modes
│   │   └── supabase.ts          # Browser Supabase client & types
│   ├── package.json
│   └── tsconfig.json
│
├── /streamer                    # Python Digital Twin & Physics Streamer
│   ├── /data                    # Generated datasets (baseline_normal & faults_validation)
│   ├── /models                  # Saved ML pipelines (aerotwin_v2.joblib)
│   ├── /tests                   # Comprehensive QA & verification tests
│   │   ├── test_e2e.py          # End-to-end fault injection & recovery test
│   │   ├── test_ml.py           # Isolation Forest false positive & detection test
│   │   └── test_v2_qa.py        # Master v2 QA benchmark (FPR <= 1%, frame detection)
│   ├── generate_data.py         # 20,000-frame baseline & 6-fault validation generator
│   ├── main.py                  # Real-time 500 ms async streaming loop
│   ├── ml_engine.py             # 14-feature Isolation Forest + XAI attribution
│   ├── requirements.txt         # Python dependencies
│   └── simulator.py             # Rotax 914 coupled thermal-mechanical physics model
│
├── /supabase
│   └── schema.sql               # Production PostgreSQL schema, tables, indices & RLS
├── .env.example                 # Root configuration template
└── README.md                    # System documentation
```

---

## 6-Fault Failure Mode Catalog

| Fault Key | Physics Impact | Primary Diagnostic Symptom | Expected Detection Latency | SOP Response |
| :--- | :--- | :--- | :--- | :--- |
| `COOLING_FAILURE` | $\tau = 8\text{s}$ thermal lag | $\text{CHT} \uparrow$ above $150^\circ\text{C}$, $\text{EGT} \uparrow$ | $\le 10.0\text{s}$ | Throttle to endurance RPM, enrich mixture, descend |
| `OIL_PRESSURE_LOSS` | Linear pressure bleed | $\text{Oil Pressure} \downarrow$ below $30\text{ psi}$ | $\le 10.0\text{s}$ | Throttle to minimum cruise power, initiate ABORT_RTB |
| `BEARING_WEAR` | High-frequency harmonic vibration | $\text{Vibration} \uparrow$ above $0.6\text{ g}$ | $\le 10.0\text{s}$ | Throttle away from resonant RPM, prepare emergency descent |
| `FUEL_STARVATION` | Cyclic fuel vapor starvation | $\text{RPM Hunting} \pm 250\text{ RPM}$, intermittent $\text{EGT} \uparrow$ | $\le 10.0\text{s}$ | Switch to aux boost fuel pump, advance mixture |
| `SENSOR_DRIFT` | Thermocouple calibration drift | $\text{EGT} \uparrow$ or $\downarrow$ while CHT remains steady | $\le 60.0\text{s}$ | Cross-check redundant cylinder telemetry, verify probe |
| `IGNITION_MISFIRE` | Single spark plug misfire | $\text{EGT} \downarrow 80-150^\circ\text{C}$, $\text{Vib} \uparrow 0.2\text{ g}$, $\text{RPM} \downarrow$ | $\le 10.0\text{s}$ | Cycle magneto ignition circuit, verify spark harness |

---

## Mission Reliability Formulation

The real-time mission reliability score $R \in [0, 100]$ integrates dynamic engine health, remaining operational runway relative to the planned sortie, and short-term telemetry stability:

$$R = 100 \times \left(0.50 \cdot \frac{\text{Health}}{100} + 0.30 \cdot \text{RUL}_{\text{margin}} + 0.20 \cdot \text{Stability}\right)$$

Where:
- $\text{RUL}_{\text{margin}} = \min\left(1.0, \frac{\text{RUL}}{10 \cdot T_{\text{mission\_remaining}}}\right)$
- $\text{Stability} = 1.0 - \frac{\sum_{i=1}^{120} \mathbb{I}(\text{anomaly}_i)}{120}$
- Status thresholds:
  - **CONTINUE** ($R \ge 70.0$): Nominal propulsion parameters.
  - **CAUTION** ($40.0 \le R < 70.0$): Degraded operation, monitoring required.
  - **ABORT_RTB** ($R < 40.0$): Critical anomaly, immediate return-to-base commanded.

---

## Explainable AI (XAI) & Copilot Integration

AeroTwin AI v2 attributes anomalies using normalized squared feature z-scores relative to baseline flight envelope distributions:

$$w_i = \frac{z_i^2}{\sum_{j} z_j^2}$$

Top 3 contributing root-cause features are normalized to sum to 100% and presented to the operator. The operator can query the **AI Copilot**, powered by:
- **Google Gemini** (`gemini-3.5-flash`, `gemini-3.8-flash`) via `GOOGLE_API_KEY`
- **Groq Llama 3 / OSS** (`openai/gpt-oss-120b`, `llama-3.3-70b-versatile`) via `GROQ_API_KEY`

Every response is strictly grounded in the aerospace FMECA matrix and formatted into exactly 3 SOP steps:
1. **Immediate action** (Pilot/Ground control command & mission recommendation)
2. **Diagnosis checks** (Sensor telemetry cross-checks & physical checks)
3. **Maintenance follow-up** (Post-flight inspection, borescope, SOAP oil analysis)

---

## Running the System (Automatic Unified Launcher)

You can launch **both** the Next.js Web Dashboard and the Python Real-Time Telemetry Streamer together automatically with a single command:

### 1. One-Command Launch (Starts Web + Streamer in Parallel):
```bash
npm start
# OR: node run.js
# OR on Windows: .\run.bat
```
This automatically:
- Starts the **Python Telemetry Streamer** (`streamer/main.py`) streaming live 2.0 Hz telemetry to Supabase.
- Starts the **Next.js Web Dashboard** on `http://localhost:3000`.
- Aggregates logs with clear color prefixes: `[Web:3000]` in Cyan and `[Streamer]` in Green.
- Gracefully terminates both processes when you press `Ctrl + C`.

### 2. Development Mode (with Hot-Reloading):
```bash
npm run dev
# OR: node run.js --dev
```

### 3. Individual Component Execution (Optional):
```bash
# Web Dashboard only:
cd web && npm start

# Python Streamer only:
python streamer/main.py
```
│   │   ├── HealthGauge.tsx      # Radial SVG health meter with dynamic glow
│   │   ├── MetricsTopRow.tsx    # Top metric cards (Health, RUL, Airframe Status)
│   │   ├── TelemetryCharts.tsx  # 6 Recharts time-series charts with anomaly dots
│   │   └── TimelineReplay.tsx   # Scrubbable timeline replay slider
│   ├── /lib
│   │   ├── fmeca.ts             # Static FMECA aeronautical knowledge base
│   │   └── supabase.ts          # Client-side Supabase Realtime setup
│   ├── .env.example             # Frontend environment variables template
│   ├── package.json             # Web package dependencies
│   └── tsconfig.json            # TypeScript configuration
│
├── /streamer                    # Python Telemetry Streamer & Digital Twin ML
│   ├── main.py                  # 500 ms async streaming loop with backoff retry
│   ├── ml_engine.py             # Residual regression + Isolation Forest + RUL
│   ├── simulator.py             # Thermodynamic engine physics simulator
│   ├── requirements.txt         # Python dependencies
│   ├── .env.example             # Streamer environment variables template
│   └── /tests
│       ├── test_ml.py           # ML accuracy & false-positive bounds test
│       └── test_e2e.py          # End-to-end fault injection and recovery check
│
├── /supabase
│   └── schema.sql               # PostgreSQL tables, RLS policies & Realtime
│
├── .env.example                 # Root environment variable template
└── README.md                    # System documentation & 90-second pitch script
```

---

## Detailed Phase Implementations

### Phase 1: Database (`/supabase/schema.sql`)
- **`engine_telemetry`**: Stores high-frequency flight sensor data (`rpm`, `egt`, `cht`, `oil_pressure`, `vibration`), dynamic indices (`health_score`, `rul_hours`, `is_anomaly`), and active fault metadata (`active_fault`, `fault_severity`).
- **`system_commands`**: Command table for Hardware-in-the-Loop emulation (`command`, `severity`, `processed`).
- **`copilot_logs`**: Optional audit log for AI diagnostic interventions.
- **Indices & Performance**: Composite index on `(session_id, created_at)` for instant timeline scrubbing.
- **Security & RLS**: 
  - `anon` role is permitted to `SELECT` telemetry and `INSERT` commands.
  - Python streamer connects via `service_role` key to bypass RLS for high-throughput batch writes.
- **Realtime**: Added both tables to `supabase_realtime` publication.
- **Retention**: Automated stored procedure `purge_old_telemetry()` to purge records older than 24 hours.

### Phase 2: Physics Simulator (`/streamer/simulator.py`)
- **Cycle Time**: 500 ms (2.0 Hz).
- **Nominal Baseline Bounds**:
  - Engine Speed: $5200 \pm 80\text{ RPM}$
  - Exhaust Gas Temp (EGT): $720 \pm 15^\circ\text{C}$
  - Cylinder Head Temp (CHT): $130 \pm 5^\circ\text{C}$
  - Oil Pressure: $50 \pm 2\text{ psi}$
  - Airframe Vibration: $0.30 \pm 0.03\text{ g}$
- **Coupled Thermodynamic Model**:
  - First-order thermal lag on CHT and EGT with time constant $\tau = 8.0\text{ seconds}$:
    $$\frac{dT}{dt} = \frac{T_{\text{target}}(\text{RPM}) - T}{\tau}$$
  - Oil pressure scales directly with RPM ($+0.8\text{ psi} / 200\text{ RPM}$) and drops with thermal expansion ($-0.10\text{ psi} / ^\circ\text{C}$ CHT rise).
  - Vibration increases non-linearly with rotational deviation from nominal cruise RPM.
  - Multi-scale sinusoidal mission flight profile (320s and 110s periods) ensures realistic, non-flat flight telemetry.
- **Fault Catalog (10-second linear ramp scaled by severity $0.1 - 1.0$)**:
  1. `COOLING_FAILURE`: Radiator puncture / coolant loss ($\text{CHT} +60^\circ\text{C}$, $\text{EGT} +40^\circ\text{C}$).
  2. `OIL_PRESSURE_LOSS`: Lubrication leak / relief valve failure ($\text{Oil} -25\text{ psi}$, $\text{Vibration} +0.2\text{g}$).
  3. `BEARING_WEAR`: Babbitt metal spalling ($\text{Vibration} +0.6\text{g}$, $\text{Oil} -4.5\text{ psi}$).
  4. `FUEL_STARVATION`: Vapor lock / filter clogging (hunting $\pm 300\text{ RPM}$, $\text{EGT} +80^\circ\text{C}$ spikes).
  5. `SENSOR_DRIFT`: Thermocouple oxidation ($+1.0^\circ\text{C} / \text{sec}$ slow EGT bias up to $+50^\circ\text{C}$).

### Phase 3: ML Digital Twin Engine (`/streamer/ml_engine.py`)
- **Training**: Generates 20,000 normal baseline frames. **Never trains on fault data**.
- **Physics-Informed Residuals**:
  Fits ordinary least squares regression on baseline data to establish certified expected values:
  $$r_{\text{CHT}} = \text{CHT}_{\text{measured}} - \hat{f}_{\text{CHT}}(\text{RPM})$$
  $$r_{\text{EGT}} = \text{EGT}_{\text{measured}} - \hat{f}_{\text{EGT}}(\text{RPM})$$
  $$r_{\text{Oil}} = \text{Oil}_{\text{measured}} - \hat{f}_{\text{Oil}}(\text{RPM})$$
  Feature vector: $[\text{RPM}, \text{EGT}, \text{CHT}, \text{Oil}, \text{Vib}, r_{\text{CHT}}, r_{\text{EGT}}, r_{\text{Oil}}]$.
- **Isolation Forest Model**: Fits `StandardScaler` + `IsolationForest(contamination=0.01)`.
- **Health Score Formulation (0–100%)**:
  Blends the non-parametric Isolation Forest decision function with parametric residual z-scores:
  $$\text{Score}_{\text{raw}} = 0.60 \times \text{Norm}(\text{decision\_function}) + 0.40 \times \left(100 - 22 \times \max(z_{\text{residuals}})\right)$$
  Followed by Exponential Moving Average (EMA) smoothing with $\alpha = 0.15$:
  $$H_t = \alpha \cdot \text{Score}_{\text{raw}} + (1 - \alpha) \cdot H_{t-1}$$
- **Debounced Anomaly Trigger**:
  Flips `is_anomaly = True` only after 3 consecutive degraded frames ($\ge 1.5\text{ seconds}$), preventing single-sample transient false positives.
- **RUL Extrapolation Formulation**:
  *(See detailed RUL section below)*.
- **Persistence**: Serialized via `joblib` to disk (`aerotwin_model.joblib`) for sub-millisecond startup.

### Phase 4: Telemetry Streamer (`/streamer/main.py`)
- Generates a unique UUID `session_id` upon launch.
- Non-blocking asynchronous 500 ms loop.
- Polls and executes unprocessed commands from `system_commands`, marking them processed.
- Exponential backoff retry handler (never crashes on network or Supabase disconnects).

### Phase 5: Dashboard UI (`/web`)
- **Aesthetic**: Aerospace Glassmorphism HUD with dark palette, cyan accents, and monospace tabular numerals.
- **Live Ingest**: Realtime subscription to `engine_telemetry` maintaining a rolling 120-point circular buffer (60 seconds).
- **Synchronized Charts (Recharts)**: 6 synchronized line charts with caution and critical reference threshold lines. All debounced anomaly points are rendered as glowing red markers.
- **Fault Injector**: 5 responsive buttons with severity slider (10% to 100%) and instant system RESET.
- **Timeline Replay**: Interactive scrub slider with visual red highlight tracks for anomaly zones, pause/play controls, and instant "Return to LIVE" button.
- **Offline / Standalone Preview**: Built-in deterministic physics generator provides immediate live interactivity even before configuring cloud database keys.

### Phase 6: Grounded AI Copilot (`/web/app/api/copilot/route.ts`)
- **Knowledge Base Grounding**: Strictly grounded in `/web/lib/fmeca.ts`. If an anomaly cannot be resolved from doctrine, returns `"insufficient data"`.
- **Structured Output**: Exactly 3 numbered steps in clean markdown:
  1. `Immediate action`
  2. `Diagnosis checks`
  3. `Maintenance follow-up`
- **Rate-Limiting & Caching**: 30-second cooldown per active fault and memory cache to eliminate redundant LLM API overhead.
- **Dual Provider**: Switchable via `COPILOT_PROVIDER` between Groq (`llama-3.3-70b-versatile`) and OpenAI (`gpt-4o-mini`), with a deterministic offline FMECA generator fallback.

---

## RUL (Remaining Useful Life) Extrapolation Method

The Remaining Useful Life ($RUL$, in flight hours) predicts the operational duration remaining before structural propulsion degradation mandates an immediate engine overhaul or forced landing.

### Mathematical Formulation

1. **Nominal Upper Bound**:
   A brand-new engine at $100\%$ health index provides a nominal inspection interval of $500.0\text{ flight hours}$. The critical operational abort boundary is defined at $H_{\text{threshold}} = 20.0\%$.

2. **Rolling Trend Fit**:
   The ML engine continuously monitors a rolling window of the last $N = 120$ frames ($60.0\text{ seconds}$ of flight time):
   $$\{ (t_i, H_i) \}_{i=1}^{N}$$
   A linear regression trend line is computed via ordinary least squares:
   $$H(t) = m \cdot t + c, \quad \text{where } m = \frac{d H}{d t} \text{ (health degradation velocity)}$$

3. **Trajectory Branching**:
   - **Degrading State ($m < -0.05\text{ pts/sec}$)**:
     The time in seconds until the engine reaches the critical $20\%$ boundary is extrapolated:
     $$\Delta t_{\text{critical}} = \frac{20.0 - H_{\text{current}}}{m}$$
     Converted to scaled remaining flight hours:
     $$RUL_{\text{raw}} = \text{clamp}\left(0, 500, \frac{\Delta t_{\text{critical}}}{60} \times 0.5\right)$$
   - **Stable / Nominal State ($m \ge -0.05\text{ pts/sec}$)**:
     The RUL is mapped proportionally to the remaining health above the $20\%$ floor:
     $$RUL_{\text{raw}} = \text{clamp}\left(0, 500, \frac{H_{\text{current}} - 20.0}{80.0} \times 500.0\right)$$

4. **Exponential Smoothing**:
   To prevent HUD jitter during brief thermal transients, an exponential moving average is applied:
   $$RUL_t = 0.10 \cdot RUL_{\text{raw}} + 0.90 \cdot RUL_{t-1}$$

---

## Quickstart & Setup Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **Python**: v3.10 or higher
- **Supabase Account** (or run in local preview mode)

---

### 2. Database Setup (Supabase)
1. Go to your [Supabase Dashboard](https://supabase.com/dashboard) and create a new project.
2. Navigate to the **SQL Editor**.
3. Open `supabase/schema.sql` from this repository, paste the contents, and click **Run**.
4. Confirm that `engine_telemetry` and `system_commands` appear in your **Table Editor**.
5. Enable Realtime replication in **Database -> Replication -> supabase_realtime** (if not auto-enabled).

---

### 3. Frontend Dashboard Setup (`/web`)

```bash
cd web

# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Configure environment
cp .env.example .env.local
# Edit .env.local with your Supabase URL, Anon Key, and Groq/OpenAI Key

# 3. Start local development server
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

### 4. Python Telemetry Streamer Setup (`/streamer`)

```bash
cd streamer

# 1. Create and activate a virtual environment
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
cp .env.example .env
# Edit .env with your SUPABASE_URL and SUPABASE_SERVICE_KEY

# 4. Start the 500ms real-time streamer
python main.py
```

---

## Quality Assurance & Automated Tests

### 1. ML Accuracy & False-Positive Rate Test
Asserts that baseline false positive rate is $\le 3.0\%$ and injected fault detection is $\ge 90.0\%$:

```bash
cd streamer
python tests/test_ml.py
```

*Expected output:*
```
[ML Engine] Generating 20000 nominal baseline frames...
[Test Result] False Positive Rate: 1.02% (Limit: <= 3.0%)
[Test Result] Fault Detection Rate: 98.40% (Limit: >= 90.0%)
All ML tests passed successfully!
```

### 2. End-to-End Simulation & Recovery Check
Injects `COOLING_FAILURE`, validates anomaly trigger and health degradation ($< 60\%$), dispatches `RESET`, and verifies recovery to $\ge 75\%$ within $15\text{ seconds}$:

```bash
cd streamer
python tests/test_e2e.py
```

*Expected output:*
```
=== AeroTwin AI: End-to-End Fault & Recovery Lifecycle Test ===
[Phase 1] Operating in nominal cruise...
  Nominal Health: 99.4% | RUL: 496.2h | Anomaly: False
[Phase 2] Injected COOLING_FAILURE (Severity: 1.0)...
  >>> Anomaly triggered at t=+4.5s | CHT: 168.4C | Health: 42.1%
  Degraded State reached: Health=38.4% (CRITICAL) | RUL: 12.4h
[Phase 3] Injected RESET command. Monitoring recovery within 15 seconds...
  >>> Engine fully recovered to NOMINAL at +7.0s | Health: 84.6%
✅ E2E Fault Injection and Recovery test PASSED!
```

---

## 90-Second Demonstration Script (Pitch Flow)

Follow this exact sequence for evaluation presentations and video recordings:

| Timestamp | Phase | Action / Visual | Narration / Key Talking Point |
| :--- | :--- | :--- | :--- |
| **00:00 - 00:15** | **Mission Baseline** | Open dashboard at `localhost:3000`. Show Top Metrics Row with green `NOMINAL` badge, Health at $98-100\%$, and $490+\text{ hrs}$ RUL. | *"AeroTwin AI is a real-time digital twin for MALE UAV piston engines. It replaces static threshold alarms with coupled thermodynamic residuals and Isolation Forest anomaly detection at 2 Hz."* |
| **00:15 - 00:35** | **Fault Injection** | Click `Cooling Failure` on the Fault Injection Panel (severity at $100\%$). | *"We now inject a sudden coolant loop failure. Notice the first-order thermal lag: CHT climbs +60°C and EGT responds. After exactly 3 consecutive debounced frames, the status turns CRITICAL red."* |
| **00:35 - 00:55** | **AI Copilot Triage** | Show Copilot panel automatically generating the 3-step FMECA SOP within 3 seconds. | *"The maintenance copilot auto-triggers without human intervention. Grounded strictly in aviation FMECA doctrine, it issues the immediate SOP: throttle back to 4,200 RPM, descend, and vector toward emergency divert field."* |
| **00:55 - 01:15** | **Historical Scrubbing** | Drag the Flight Timeline Replay slider back 20 seconds. Point out the red anomaly segments on the track. | *"During or after the flight, operators scrub the timeline. The HUD switches to REPLAY mode with visual red anomaly markers, letting engineers inspect the exact onset of thermodynamic deviation."* |
| **01:15 - 01:30** | **Recovery & Reset** | Click `Return to LIVE`, then click `RESET ALL`. | *"Clicking Return to LIVE snaps back to the real-time head. Clicking RESET clears the fault; the engine thermal states recover to nominal within 10 seconds. AeroTwin safeguards multi-million-dollar airframes before mechanical failure."* |

---

## Troubleshooting Guide

| Issue | Root Cause | Solution |
| :--- | :--- | :--- |
| **Dashboard shows "DEMO LIVE SIMULATION"** | `NEXT_PUBLIC_SUPABASE_URL` is unset or contains placeholder text. | Copy `.env.example` to `.env.local` and add valid Supabase project credentials. The app gracefully falls back to local simulation so testing is never blocked. |
| **Streamer gives `Network error writing telemetry`** | Python streamer is using an anon key or network is unreachable. | Ensure `SUPABASE_SERVICE_KEY` in `streamer/.env` is set to the **service_role** key (not anon key) to satisfy Row-Level Security. |
| **Copilot returns "insufficient data"** | Prompt query references an undefined fault or ungrounded procedure. | This is by design: the copilot is strictly bounded to the static FMECA knowledge base in `lib/fmeca.ts` to prevent dangerous hallucinations. |
| **`recharts` width warning in console** | Chart rendered in unmeasured container. | All charts are wrapped in `<ResponsiveContainer width="100%" height="100%">` inside parent containers with fixed heights (`h-36`). |
| **Next.js build fails on legacy peer dependencies** | React 19 peer dependencies in ecosystem packages. | Run `npm install --legacy-peer-deps` or use `--force`. |

---

## License & Credits

Built as part of the **AeroTwin AI Digital Twin** challenge for MALE UAV flight safety and predictive propulsion management.

#   a e r o t w i n A I  
 