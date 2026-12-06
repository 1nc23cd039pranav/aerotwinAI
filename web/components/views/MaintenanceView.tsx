"use client"

import React, { useState } from "react"
import {
  Wrench,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  ShieldCheck,
  ChevronRight,
  ClipboardList,
} from "lucide-react"

interface MaintenanceViewProps {
  healthScore: number
  rulHours: number
  activeFault: string
  missionStatus: string
}

export function MaintenanceView({
  healthScore,
  rulHours,
  activeFault,
  missionStatus,
}: MaintenanceViewProps) {
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>({})

  const toggleTask = (id: string) => {
    setCheckedTasks((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Component Wear Degradation Models calculated from health & active fault
  const components = [
    {
      name: "Journal Bearings & Crankshaft Damper",
      status: activeFault === "BEARING_WEAR" ? "INSPECT IMMEDIATELY" : "NOMINAL",
      wearPct: activeFault === "BEARING_WEAR" ? 78 : Math.max(12, 100 - healthScore * 0.9),
      interval: "250 Flight Hrs",
      severity: activeFault === "BEARING_WEAR" ? "CRITICAL" : "NORMAL",
    },
    {
      name: "Liquid Cooling Radiator & Thermostat Valve",
      status: activeFault === "COOLING_FAILURE" ? "LEAK CHECK REQUIRED" : "NOMINAL",
      wearPct: activeFault === "COOLING_FAILURE" ? 85 : Math.max(15, 100 - healthScore * 0.8),
      interval: "100 Flight Hrs",
      severity: activeFault === "COOLING_FAILURE" ? "CRITICAL" : "NORMAL",
    },
    {
      name: "Turbocharger Oil Seal & Scavenge Line",
      status: activeFault === "OIL_PRESSURE_LOSS" ? "PRESSURE LOSS" : "NOMINAL",
      wearPct: activeFault === "OIL_PRESSURE_LOSS" ? 92 : Math.max(18, 100 - healthScore * 0.85),
      interval: "150 Flight Hrs",
      severity: activeFault === "OIL_PRESSURE_LOSS" ? "CRITICAL" : "NORMAL",
    },
    {
      name: "Dual Electric Fuel Pumps & Micron Filter",
      status: activeFault === "FUEL_STARVATION" ? "PRESSURE CAVITATION" : "NOMINAL",
      wearPct: activeFault === "FUEL_STARVATION" ? 80 : Math.max(10, 100 - healthScore * 0.7),
      interval: "200 Flight Hrs",
      severity: activeFault === "FUEL_STARVATION" ? "WARNING" : "NORMAL",
    },
    {
      name: "Dual CDI Ignition & Spark Plug Electrode Gap",
      status: activeFault === "IGNITION_MISFIRE" ? "MISFIRE DETECTED" : "NOMINAL",
      wearPct: activeFault === "IGNITION_MISFIRE" ? 74 : Math.max(22, 100 - healthScore * 0.75),
      interval: "100 Flight Hrs",
      severity: activeFault === "IGNITION_MISFIRE" ? "WARNING" : "NORMAL",
    },
    {
      name: "Type-K Thermocouple Exhaust Sensors (EGT/CHT)",
      status: activeFault === "SENSOR_DRIFT" ? "CALIBRATION DRIFT" : "NOMINAL",
      wearPct: activeFault === "SENSOR_DRIFT" ? 70 : Math.max(8, 100 - healthScore * 0.6),
      interval: "300 Flight Hrs",
      severity: activeFault === "SENSOR_DRIFT" ? "ADVISORY" : "NORMAL",
    },
  ]

  const checklist = [
    { id: "c1", text: "Perform optical borescope inspection on Cylinder Heads #2 and #3" },
    { id: "c2", text: "Inspect magnetic oil drain plug for ferrous swarf / bearing debris" },
    { id: "c3", text: "Hydrostatic pressure test liquid cooling core to 1.5 bar" },
    { id: "c4", text: "Torque check Rotax 914 cylinder head hold-down nuts to 22 Nm" },
    { id: "c5", text: "Validate primary and secondary CDI ignition trigger coils air gap (0.4mm)" },
    { id: "c6", text: "Verify fuel system flow rate through electric auxiliary boost pump (>1.2 L/min)" },
  ]

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="glass-panel rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center">
            <Wrench className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wider uppercase text-white font-mono">
              Predictive Maintenance & RUL Degradation Prognostics
            </h2>
            <p className="text-xs text-slate-400">
              Extrapolated remaining useful life, component wear tracking, and automated maintenance actions.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs font-mono">
          <div className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg flex items-center space-x-2">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-slate-400">RUL:</span>
            <span className="text-cyan-300 font-bold">{rulHours.toFixed(1)} Flight Hrs</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Wear Breakdown (Left) & Maintenance Actions (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column (7 cols): Subsystem Component Wear Cards */}
        <div className="lg:col-span-7 space-y-3">
          <div className="glass-panel rounded-xl p-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-200">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Propulsion Subsystem Wear & Fatigue Index</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">
                Overhaul Target: 500.0 Hrs
              </span>
            </div>

            <div className="space-y-3 mt-3">
              {components.map((comp, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl space-y-2 font-mono text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-200">{comp.name}</span>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Inspection Interval: {comp.interval}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        comp.severity === "CRITICAL"
                          ? "bg-red-950/80 border-red-500/50 text-red-300"
                          : comp.severity === "WARNING"
                          ? "bg-amber-950/80 border-amber-500/50 text-amber-300"
                          : "bg-emerald-950/70 border-emerald-500/40 text-emerald-300"
                      }`}
                    >
                      {comp.status}
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Cumulative Wear:</span>
                      <span
                        className={`font-bold ${
                          comp.wearPct > 70
                            ? "text-red-400"
                            : comp.wearPct > 40
                            ? "text-amber-400"
                            : "text-cyan-400"
                        }`}
                      >
                        {comp.wearPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          comp.wearPct > 70
                            ? "bg-red-500"
                            : comp.wearPct > 40
                            ? "bg-amber-500"
                            : "bg-gradient-to-r from-cyan-500 to-emerald-400"
                        }`}
                        style={{ width: `${Math.min(100, comp.wearPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Automated Post-Flight Checklist */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="glass-panel rounded-xl p-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-200">
                  <ClipboardList className="w-4 h-4 text-cyan-400" />
                  <span>Automated Post-Flight Inspection SOP</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  MIL-HDBK-781
                </span>
              </div>

              <p className="text-xs text-slate-400 my-3 font-mono">
                Mandatory flight engineer sign-off checklist generated dynamically from current propulsion health score and telemetry wear.
              </p>

              <div className="space-y-2.5">
                {checklist.map((item) => {
                  const isDone = Boolean(checkedTasks[item.id])
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleTask(item.id)}
                      className={`w-full p-3 rounded-lg border text-left transition flex items-start space-x-3 ${
                        isDone
                          ? "bg-emerald-950/40 border-emerald-500/40 text-slate-200 line-through opacity-80"
                          : "bg-slate-900/60 border-slate-800/80 hover:border-slate-700 text-slate-300"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 mt-0.5 transition ${
                          isDone
                            ? "bg-emerald-500 border-emerald-400 text-black"
                            : "border-slate-600 bg-slate-950"
                        }`}
                      >
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-black" />}
                      </div>
                      <span className="text-xs font-mono leading-relaxed">
                        {item.text}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Overhaul Schedule Status Banner */}
            <div className="mt-4 p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between font-mono text-xs">
              <div className="flex items-center space-x-2 text-slate-300">
                <Calendar className="w-4 h-4 text-cyan-400" />
                <span>Next Scheduled Depot Overhaul:</span>
              </div>
              <span className="text-cyan-400 font-bold">
                {Math.max(10, Math.round(rulHours))} Flight Hrs
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

