/**
 * AeroTwin AI v2 — Static FMECA Knowledge Base covering all 6 fault modes
 * MALE UAV Rotax 914 Piston Propulsion System Doctrine
 */

export interface FMECAEntry {
  faultCode: string
  name: string
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"
  symptoms: string[]
  probableCauses: string[]
  immediateAction: string
  diagnosisChecks: string[]
  maintenanceFollowUp: string[]
  suggestion: string
}

export const FMECA_KNOWLEDGE_BASE: Record<string, FMECAEntry> = {
  COOLING_FAILURE: {
    faultCode: "COOLING_FAILURE",
    name: "Coolant Loop Disruption / Radiator Puncture",
    severity: "CRITICAL",
    symptoms: [
      "Rapid CHT increase exceeding +60°C above baseline (>175°C)",
      "Coupled secondary EGT elevation (+40°C) from combustion chamber heat soak",
      "Oil temperature elevation (>115°C) and viscosity thinning",
    ],
    probableCauses: [
      "Coolant radiator core puncture or bird/debris ingestion",
      "Water pump impeller drive-shaft mechanical decoupling",
      "Mechanical thermostat valve jammed closed",
      "Cooling cowl air flap actuator servo failure",
    ],
    immediateAction:
      "Throttle back to maximum endurance RPM (4,200–4,500 RPM) to reduce thermal loading, descend to cooler ambient flight altitude, and vector UAV toward primary emergency diversion airstrip.",
    diagnosisChecks: [
      "Verify differential CHT across all cylinder heads (Cyl 1–4)",
      "Correlate CHT climb rate (>2.5°C/s confirms total loss of liquid circulation)",
      "Monitor oil temperature; if oil temp exceeds 120°C, engine seizure risk within 8 minutes",
    ],
    maintenanceFollowUp: [
      "Conduct pressurized coolant loop hydrostatic leak test to 1.5 bar",
      "Disassemble and inspect coolant pump impeller for cavitation erosion",
      "Borescope cylinders 2 and 3 for thermal scoring and piston crown micro-cracking",
    ],
    suggestion: "Throttle back to endurance RPM, increase airflow, check radiator core",
  },

  OIL_PRESSURE_LOSS: {
    faultCode: "OIL_PRESSURE_LOSS",
    name: "Lubrication Subsystem Depressurization",
    severity: "CRITICAL",
    symptoms: [
      "Oil pressure drop of >25 psi below nominal (dropping below 30 psi limit)",
      "Vibration increase (+0.2g) due to hydrodynamic bearing film breakdown",
      "Rapid oil temperature surge as scavenge pump cavitates",
    ],
    probableCauses: [
      "High-pressure external oil hose rupture or B-nut fitting separation",
      "Pressure relief valve spring fatigue or valve jammed open",
      "Main lubrication oil pump drive gear mechanical failure",
      "Severe dry-sump oil tank depletion due to turbocharger seal leakage",
    ],
    immediateAction:
      "Declare emergency landing priority immediately; reduce throttle to minimum glide-sustain power; execute straight-in approach to nearest recovery runway or pre-briefed ditching zone.",
    diagnosisChecks: [
      "Cross-check oil pressure transducer signal against secondary pressure switch",
      "Monitor engine mount vibration FFT for 1X and 2X journal bearing harmonics",
      "Check optical dry-sump reservoir oil level telemetry",
    ],
    maintenanceFollowUp: [
      "Inspect magnetic chip detector on crankcase scavenge port for bronze flakes",
      "Cut open oil filter canister and inspect pleated paper element for metallic debris",
      "Inspect crankshaft journal tolerances with micrometer and replace shell bearings",
    ],
    suggestion: "Check for oil line leak, oil pump depressurization or filter bypass",
  },

  BEARING_WEAR: {
    faultCode: "BEARING_WEAR",
    name: "Journal Bearing Spalling & Clearance Degeneration",
    severity: "HIGH",
    symptoms: [
      "Structural broadband vibration increase (+0.6g baseline jump, peak >0.9g)",
      "Slight oil pressure reduction (-3 to -5 psi) caused by excessive journal clearances",
      "High-frequency vibration harmonic tracking propeller shaft rotation",
    ],
    probableCauses: [
      "Sub-surface metal fatigue and babbitt layer spalling on main journals",
      "Prolonged flight during unaddressed micro-starvation events",
      "Abrasive particle contamination circulating in oil circuit",
      "Propeller dynamic mass imbalance transmitting radial shaft shock",
    ],
    immediateAction:
      "Restrict engine operation to steady non-resonant band (avoid 4,800–5,100 RPM resonant zone); abort active reconnaissance orbit and return to base at reduced cruise velocity.",
    diagnosisChecks: [
      "Perform high-frequency vibration spectral analysis on engine mount accelerometers",
      "Evaluate bearing oil clearance leakage index using pressure-vs-RPM response curve",
      "Inspect propeller dynamic balance and hub torque marks",
    ],
    maintenanceFollowUp: [
      "Perform engine spectrographic oil analysis (SOAP) for tin, copper, lead, and aluminum",
      "Remove oil pan and inspect lower crankcase for metallic sediment",
      "Disassemble reduction gearbox and check torsion damper condition",
    ],
    suggestion: "Inspect propeller balance, gearbox damper and journal bearings",
  },

  FUEL_STARVATION: {
    faultCode: "FUEL_STARVATION",
    name: "Fuel Feed Instability / Vapor Lock / Injector Clogging",
    severity: "HIGH",
    symptoms: [
      "High-frequency RPM fluctuations and surging (hunting ±300 RPM)",
      "Sharp exhaust gas temperature spikes (+80°C) indicating lean combustion detonation",
      "Airframe pitching shudder and intermittent vibration spikes",
    ],
    probableCauses: [
      "Primary fuel filter particulate obstruction or biological contamination",
      "Auxiliary electric fuel boost pump electrical drop-out",
      "High-altitude fuel line vaporization (vapor lock) in low-pressure suction lines",
      "Partial blockage of electronic fuel injector nozzles",
    ],
    immediateAction:
      "Engage backup electric fuel boost pump switch immediately; cross-feed to alternate fuel bladder; descend 4,000 ft to increase ambient fuel tank head pressure and cool engine bay.",
    diagnosisChecks: [
      "Observe fuel rail pressure transducer to distinguish delivery starvation from ignition failure",
      "Check cylinder EGT spread; single high cylinder indicates injector clog, all cylinders high indicates main supply starvation",
      "Verify tank vent check valve operation via avionics fuel telemetry",
    ],
    maintenanceFollowUp: [
      "Flush and ultrasonic clean electronic fuel injector nozzles",
      "Replace 10-micron primary and secondary fuel filter elements",
      "Sample fuel bladders for water and particulate sedimentation",
    ],
    suggestion: "Activate backup electric fuel pump and inspect fuel filter",
  },

  SENSOR_DRIFT: {
    faultCode: "SENSOR_DRIFT",
    name: "Exhaust Thermocouple Calibration Drift / Ground Shunt",
    severity: "MEDIUM",
    symptoms: [
      "Continuous slow upward offset bias in EGT (+1.0°C every few seconds, up to +50°C)",
      "No matching thermodynamic correlation with CHT, oil temperature, or engine load",
      "Physically inconsistent residual with Isolation Forest decision deviation",
    ],
    probableCauses: [
      "Thermocouple junction oxidation or sheath cracking exposed to hot exhaust gas",
      "Loose crimp contact or cold junction compensator drift in avionics DAU",
      "Partial short circuit to ground along thermocouple extension lead wire",
    ],
    immediateAction:
      "Maintain active flight profile using CHT, oil pressure, and fuel flow as primary health references; flag synthetic digital twin residual and disable autonomous auto-throttle EGT limits.",
    diagnosisChecks: [
      "Compare drifted EGT signal against adjacent cylinder exhaust thermocouples",
      "Test thermocouple loop resistance via avionics diagnostic bus",
      "Verify digital twin physics residual confirms sensor-only anomaly without thermodynamic load backing",
    ],
    maintenanceFollowUp: [
      "Calibrate EGT thermocouple using certified thermocouple test furnace or dry block calibrator",
      "Inspect exhaust manifold thermocouple bung for carbon fouling or loose torque",
      "Replace probe and verify cable shield continuity to ground",
    ],
    suggestion: "Verify thermocouple lead continuity, ground shunt or calibration drift",
  },

  IGNITION_MISFIRE: {
    faultCode: "IGNITION_MISFIRE",
    name: "Spark Plug Misfire / Secondary Ignition Breakdown",
    severity: "HIGH",
    symptoms: [
      "Intermittent RPM dips (-150 RPM in ~30% of frames)",
      "EGT drop (-30°C) with occasional unburnt fuel secondary exhaust flame spikes",
      "Vibration increase (+0.25g) due to unbalanced power stroke torque impulse",
      "Slight CHT decrease (-5°C) from loss of continuous combustion in affected cylinder",
    ],
    probableCauses: [
      "Spark plug electrode gap erosion or carbon/lead fouling",
      "Ignition coil high-tension wire dielectric insulation breakdown",
      "Dual CDI (Capacitor Discharge Ignition) module electronic trigger misfire",
      "Corroded ignition harness connector pin",
    ],
    immediateAction:
      "Switch dual ignition selector to isolate faulty ignition circuit (CDI A vs CDI B); maintain holding airspeed with steady non-aggressive throttle input; evaluate mission abort to base.",
    diagnosisChecks: [
      "Perform inflight magneto/CDI drop check on avionics engine diagnostic panel",
      "Inspect instantaneous RPM deviation during power strokes to identify firing cylinder",
      "Check EGT drop on individual exhaust runner sensors",
    ],
    maintenanceFollowUp: [
      "Remove and inspect all 8 spark plugs (Rotax dual-ignition) for gap clearance and electrode wear",
      "Test ignition coils and high-tension leads with high-voltage insulation tester",
      "Verify flywheel trigger coil air gap and pulse generator timing marks",
    ],
    suggestion: "Isolate CDI ignition channel and inspect spark plugs & high-tension leads",
  },
}

export function getFMECAEntry(faultCode: string): FMECAEntry | null {
  const code = faultCode.toUpperCase().replace("TRIGGER_", "")
  return FMECA_KNOWLEDGE_BASE[code] || null
}
