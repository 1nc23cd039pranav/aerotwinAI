"use client"

import React, { useState } from "react"
import {
  FAULT_DEFINITIONS_V2,
} from "../FaultInjectionPanel"
import {
  Terminal,
  Play,
  RotateCcw,
  Timer,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Flame,
  Droplets,
  Gauge,
  Compass,
  Sparkles,
} from "lucide-react"

interface EmulationViewProps {
  activeFault: string
  faultSeverity: number
  detectionTimeSeconds: number | null
  isFaultInjected: boolean
  onInject: (fault: string, severity: number) => void
  onReset: () => void
  isSubmitting: boolean
}

export function EmulationView({
  activeFault,
  faultSeverity,
  detectionTimeSeconds,
  isFaultInjected,
  onInject,
  onReset,
  isSubmitting,
}: EmulationViewProps) {
  const [selectedFault, setSelectedFault] = useState<string>("COOLING_FAILURE")
  const [severity, setSeverity] = useState<number>(1.0)

  const activeDef = FAULT_DEFINITIONS_V2.find((f) => f.id === selectedFault) || FAULT_DEFINITIONS_V2[0]

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="glass-panel rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center">
            <Terminal className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wider uppercase text-white font-mono">
              Hardware-in-the-Loop (HIL) Fault Emulation Workbench
            </h2>
            <p className="text-xs text-slate-400">
              Inject synthetic thermodynamic disruptions to benchmark Isolation Forest detection latency and FMECA triage.
            </p>
          </div>
        </div>

        {/* Latency meter */}
        <div className="flex items-center space-x-3 font-mono text-xs">
          <div className="bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-lg flex items-center space-x-2">
            <Timer className={`w-4 h-4 ${detectionTimeSeconds !== null ? "text-emerald-400" : isFaultInjected ? "text-red-400 animate-spin" : "text-slate-500"}`} />
            <span className="text-slate-400">BENCHMARK LATENCY:</span>
            <span className="text-cyan-300 font-bold text-sm">
              {detectionTimeSeconds !== null ? `${detectionTimeSeconds.toFixed(2)}s Latched` : isFaultInjected ? "Timing..." : "0.0s Idle"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Control Console (Left) and Physics Coupling Description (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column (7 cols): Fault Selector & Slider Workbench */}
        <div className="lg:col-span-7 space-y-4">
          <div className="glass-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
                1. Select Target Propulsion Failure Mode
              </span>
              <span className="text-[10px] text-slate-500 font-mono">Catalog: 6 Failure Modes</span>
            </div>

            {/* 6 Grid Mode Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {FAULT_DEFINITIONS_V2.map((f) => {
                const Icon = f.icon
                const isSelected = selectedFault === f.id
                const isRunning = activeFault === f.id
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFault(f.id)}
                    className={`p-3.5 rounded-xl border text-left transition relative flex flex-col justify-between ${
                      isSelected
                        ? "bg-cyan-950/80 border-cyan-500 shadow-lg shadow-cyan-950/40 text-cyan-200"
                        : "bg-slate-900/60 border-slate-800/80 hover:border-slate-700 text-slate-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Icon className={`w-5 h-5 ${isRunning ? "text-red-400 animate-bounce" : "text-cyan-400"}`} />
                        {isRunning && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-red-950 text-red-300 border border-red-500/50">
                            LIVE
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold">{f.label}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-1">{f.desc}</div>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Severity Ratio Slider */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                  <span>Disruption Severity Ratio:</span>
                </span>
                <span className="text-sm font-bold text-cyan-300 font-mono-numbers">
                  {(severity * 100).toFixed(0)}%
                </span>
              </div>

              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={severity}
                onChange={(e) => setSeverity(parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />

              <div className="flex justify-between text-[10px] font-mono text-slate-500">
                <span>10% (Minor Perturbation)</span>
                <span>50% (Subsystem Degradation)</span>
                <span>100% (Catastrophic Loss)</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => onInject(selectedFault, severity)}
                disabled={isSubmitting}
                className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold transition shadow-lg shadow-red-600/30 flex items-center justify-center space-x-2 disabled:opacity-40"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>DISPATCH & INJECT FAULT</span>
              </button>

              <button
                onClick={onReset}
                disabled={isSubmitting}
                className="py-3 px-4 rounded-xl bg-emerald-950/80 border border-emerald-500/40 hover:bg-emerald-900 text-emerald-300 font-mono text-xs font-bold transition shadow-lg shadow-emerald-950/40 flex items-center justify-center space-x-2 disabled:opacity-40"
              >
                <RotateCcw className="w-4 h-4" />
                <span>RESET TO NOMINAL</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Physics Coupling & Verification Specs */}
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-panel rounded-xl p-5 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <span className="font-bold text-white text-xs uppercase">
                Physics Modeling Specifications
              </span>
              <span className="text-[10px] text-cyan-400">Rotax 914 Twin-Coupled</span>
            </div>

            <div className="space-y-2 text-slate-300 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Selected Fault:</span>
                <span className="font-bold text-slate-100">{activeDef.label}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Thermodynamic Manifestation:</span>
                <span className="text-amber-300 font-semibold">{activeDef.desc}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Coupled Equations:</span>
                <p className="text-slate-400 text-[11px] bg-slate-900/80 p-2.5 rounded-lg border border-slate-800 leading-relaxed">
                  Ramp duration: 10.0s (Ignition: 5.0s, Drift: 120.0s). Coupling factors injected into CHT, EGT, RPM, Vibration, and Oil pressure simultaneously.
                </p>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Verification Pipeline:</span>
                <ul className="text-slate-400 text-[11px] space-y-1 list-disc list-inside">
                  <li>Dispatches SQL row to Supabase <code className="text-cyan-400">system_commands</code></li>
                  <li>Python Streamer polls and latches injection timestamp</li>
                  <li>Isolation Forest detects anomaly; latches detection time</li>
                  <li>Stores benchmark result in <code className="text-cyan-400">fault_events</code></li>
                </ul>
              </div>
            </div>

            {/* Benchmark Latency Callout */}
            <div className="mt-4 p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 text-xs">Latched Latency:</span>
              <span className="text-emerald-400 font-bold text-sm">
                {detectionTimeSeconds !== null ? `${detectionTimeSeconds.toFixed(2)} seconds` : "Awaiting Trigger"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

