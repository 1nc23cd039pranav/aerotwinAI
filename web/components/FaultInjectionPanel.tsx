"use client"

import React, { useState, useEffect } from "react"
import { AlertTriangle, RotateCcw, Flame, Droplets, Gauge, Zap, Compass, Sparkles, Timer, Play } from "lucide-react"

interface FaultInjectionPanelProps {
  activeFault: string
  detectionTimeSeconds: number | null
  isFaultInjected: boolean
  onInject: (fault: string, severity: number) => void
  onReset: () => void
  isSubmitting: boolean
}

export const FAULT_DEFINITIONS_V2 = [
  {
    id: "COOLING_FAILURE",
    label: "Cooling Failure",
    desc: "CHT +60°C, EGT +40°C",
    icon: Flame,
    color: "hover:border-red-500 hover:bg-red-950/30 text-red-400",
  },
  {
    id: "OIL_PRESSURE_LOSS",
    label: "Oil Pressure Loss",
    desc: "Oil -25 psi, Vib +0.2g",
    icon: Droplets,
    color: "hover:border-orange-500 hover:bg-orange-950/30 text-orange-400",
  },
  {
    id: "BEARING_WEAR",
    label: "Bearing Wear",
    desc: "Vib +0.6g, Oil -3 psi",
    icon: Gauge,
    color: "hover:border-yellow-500 hover:bg-yellow-950/30 text-yellow-400",
  },
  {
    id: "FUEL_STARVATION",
    label: "Fuel Starvation",
    desc: "RPM Hunting, EGT +80°C",
    icon: Zap,
    color: "hover:border-purple-500 hover:bg-purple-950/30 text-purple-400",
  },
  {
    id: "SENSOR_DRIFT",
    label: "Sensor Drift",
    desc: "Slow EGT +50°C bias",
    icon: Compass,
    color: "hover:border-blue-500 hover:bg-blue-950/30 text-blue-400",
  },
  {
    id: "IGNITION_MISFIRE",
    label: "Spark Plug Misfire",
    desc: "RPM Dips -150, Vib +0.25g",
    icon: Sparkles,
    color: "hover:border-pink-500 hover:bg-pink-950/30 text-pink-400",
  },
]

export function FaultInjectionPanel({
  activeFault,
  detectionTimeSeconds,
  isFaultInjected,
  onInject,
  onReset,
  isSubmitting,
}: FaultInjectionPanelProps) {
  const [selectedFault, setSelectedFault] = useState<string>("COOLING_FAILURE")
  const [severity, setSeverity] = useState<number>(1.0)
  const [elapsedTimer, setElapsedTimer] = useState<number>(0)

  // Live timer counting up while fault is active until detected
  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isFaultInjected && detectionTimeSeconds === null) {
      const start = Date.now()
      interval = setInterval(() => {
        setElapsedTimer((Date.now() - start) / 1000)
      }, 100)
    } else if (detectionTimeSeconds !== null) {
      setElapsedTimer(detectionTimeSeconds)
    } else {
      setElapsedTimer(0)
    }
    return () => clearInterval(interval)
  }, [isFaultInjected, detectionTimeSeconds])

  return (
    <div className="glass-panel rounded-xl p-3.5">
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80 gap-2">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 animate-pulse flex-shrink-0" />
          <div>
            <h3 className="text-xs font-bold tracking-wider uppercase text-slate-100 font-mono">
              Hardware-in-the-Loop Fault Emulation
            </h3>
            <p className="text-[10px] text-slate-400">
              Synthetic failure injection & latency benchmarking
            </p>
          </div>
        </div>

        {/* Live Detection Time Card */}
        <div className="flex items-center space-x-2 bg-slate-900/90 border border-slate-700/80 px-2.5 py-1 rounded-lg shadow-inner">
          <Timer className={`w-3.5 h-3.5 ${detectionTimeSeconds !== null ? "text-emerald-400" : isFaultInjected ? "text-red-400 animate-spin" : "text-slate-500"}`} />
          <span className="text-xs font-mono font-bold text-cyan-300">
            {detectionTimeSeconds !== null
              ? `${detectionTimeSeconds.toFixed(2)}s`
              : isFaultInjected
              ? `${elapsedTimer.toFixed(1)}s`
              : "0.0s"}
          </span>
        </div>
      </div>

      {/* Selector + Severity Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-2.5">
        <div>
          <label className="text-[10px] font-mono text-slate-400 uppercase block mb-1">Target Mode:</label>
          <select
            value={selectedFault}
            onChange={(e) => setSelectedFault(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            {FAULT_DEFINITIONS_V2.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} ({f.desc})
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400 uppercase mb-1">
            <span>Severity:</span>
            <span className="font-bold text-cyan-300">{(severity * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1.0"
            step="0.05"
            value={severity}
            onChange={(e) => setSeverity(parseFloat(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer h-1.5 mt-2.5 bg-slate-800 rounded"
          />
        </div>
      </div>

      {/* Start Fault & Reset All Buttons */}
      <div className="grid grid-cols-2 gap-2 mb-2.5">
        <button
          onClick={() => onInject(selectedFault, severity)}
          disabled={isSubmitting}
          className="flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold transition shadow-lg shadow-red-600/30 disabled:opacity-40"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>START FAULT</span>
        </button>

        <button
          onClick={onReset}
          disabled={isSubmitting}
          className="flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 hover:bg-emerald-900 text-emerald-300 font-mono text-xs font-bold transition shadow-lg shadow-emerald-950/40 disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>RESET ALL</span>
        </button>
      </div>

      {/* Quick Fault Badges */}
      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800/80">
        {FAULT_DEFINITIONS_V2.map((f) => {
          const Icon = f.icon
          const isActive = activeFault === f.id
          return (
            <button
              key={f.id}
              onClick={() => {
                setSelectedFault(f.id)
                onInject(f.id, severity)
              }}
              disabled={isSubmitting}
              className={`flex items-center justify-center space-x-1.5 py-1.5 px-2 rounded-lg border text-center transition-all ${
                isActive
                  ? "bg-red-950/70 border-red-500 text-red-200 shadow-md shadow-red-500/20"
                  : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? "text-red-400 animate-bounce" : "text-slate-400"}`} />
              <span className="text-[10px] font-bold tracking-tight truncate">
                {f.label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
