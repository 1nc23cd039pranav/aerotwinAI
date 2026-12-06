"use client"

import React from "react"
import { HealthGauge } from "./HealthGauge"
import { Activity, Clock, ShieldAlert, Compass, CheckCircle2, AlertTriangle, XOctagon } from "lucide-react"

interface MetricsTopRowProps {
  healthScore: number
  rulHours: number
  reliabilityScore: number
  missionStatus: "CONTINUE" | "CAUTION" | "ABORT_RTB" | string
  activeFault: string
  faultSeverity: number
  isAnomaly: boolean
  connectionStatus: "LIVE" | "RECONNECTING" | "DEMO"
}

export function MetricsTopRow({
  healthScore,
  rulHours,
  reliabilityScore,
  missionStatus,
  activeFault,
  faultSeverity,
  isAnomaly,
  connectionStatus,
}: MetricsTopRowProps) {
  const safeHealth = Number(healthScore ?? 100)
  const safeRul = Number(rulHours ?? 500)
  const safeRel = Number(reliabilityScore ?? 100)
  const safeSev = Number(faultSeverity ?? 0)

  // Airframe status badge
  const getStatus = () => {
    if (safeHealth >= 75 && !isAnomaly) {
      return {
        label: "NOMINAL",
        color: "text-emerald-400",
        border: "border-emerald-500/40",
        bg: "bg-emerald-950/40",
        indicator: "bg-emerald-400",
      }
    }
    if (safeHealth >= 50) {
      return {
        label: "WARNING",
        color: "text-amber-400",
        border: "border-amber-500/40",
        bg: "bg-amber-950/40",
        indicator: "bg-amber-400",
      }
    }
    return {
      label: "CRITICAL",
      color: "text-red-400",
      border: "border-red-500/50",
      bg: "bg-red-950/50",
      indicator: "bg-red-500",
    }
  }

  // Mission Reliability status
  const getMissionMeta = () => {
    if (safeRel >= 70 && missionStatus === "CONTINUE") {
      return {
        badgeColor: "bg-emerald-950/80 border-emerald-500/40 text-emerald-300",
        icon: CheckCircle2,
        text: "CONTINUE SORTIE",
        desc: "Propulsion envelope stable. Mission parameters nominal.",
        barColor: "bg-emerald-400",
      }
    }
    if (safeRel >= 40 || missionStatus === "CAUTION") {
      return {
        badgeColor: "bg-amber-950/80 border-amber-500/40 text-amber-300",
        icon: AlertTriangle,
        text: "CAUTION (ADVISE RTB)",
        desc: "Thermal or pressure deviation observed. Advise RTB.",
        barColor: "bg-amber-400",
      }
    }
    return {
      badgeColor: "bg-red-950/90 border-red-500/60 text-red-300",
      icon: XOctagon,
      text: "ABORT_RTB (EMERGENCY)",
      desc: "Critical reliability degradation. Abort orbit immediately.",
      barColor: "bg-red-500",
    }
  }

  const status = getStatus()
  const mission = getMissionMeta()
  const MissionIcon = mission.icon

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
      {/* 1. Health Index Gauge Card */}
      <div className="glass-panel p-4 flex items-center justify-between relative overflow-hidden transition-all duration-300 hover:border-cyan-500/40">
        <div className="flex flex-col justify-between h-full py-0.5 space-y-2">
          <div className="flex items-center space-x-2 text-slate-300 text-xs font-bold uppercase tracking-wider font-mono">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Digital Twin Health</span>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Fused ML Model:</div>
            <div className="text-[10px] text-slate-500 font-mono">60% IF + 40% Residuals</div>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-1.5 font-mono">
            <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block animate-ping" />
            <span>Stream: 2.0 Hz (500ms)</span>
          </div>
        </div>
        <div className="flex-shrink-0">
          <HealthGauge score={safeHealth} isAnomaly={isAnomaly} />
        </div>
      </div>

      {/* 2. RUL (Remaining Useful Life) Card */}
      <div className="glass-panel p-4 flex flex-col justify-between relative overflow-hidden transition-all duration-300 hover:border-cyan-500/40">
        <div className="flex items-center justify-between text-slate-300 text-xs font-bold uppercase tracking-wider font-mono">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span>Remaining Useful Life</span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/30 text-cyan-300 font-mono">
            TREND 60s
          </span>
        </div>

        <div className="my-2">
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold font-mono-numbers text-slate-100 tracking-tight">
              {safeRul.toFixed(1)}
            </span>
            <span className="text-slate-400 text-xs font-semibold font-mono">FLIGHT HRS</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
            Extrapolated to critical 20% health overhaul threshold.
          </p>
        </div>

        <div>
          <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, (safeRul / 500) * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1.5">
            <span>0 hrs (Overhaul)</span>
            <span>500 hrs (Certified)</span>
          </div>
        </div>
      </div>

      {/* 3. Mission Reliability Status Card */}
      <div className="glass-panel p-4 flex flex-col justify-between relative overflow-hidden transition-all duration-300 hover:border-cyan-500/40">
        <div className="flex items-center justify-between text-slate-300 text-xs font-bold uppercase tracking-wider font-mono">
          <div className="flex items-center space-x-2">
            <Compass className="w-4 h-4 text-cyan-400" />
            <span>Mission Reliability</span>
          </div>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono border ${mission.badgeColor}`}>
            {safeRel.toFixed(0)}%
          </span>
        </div>

        <div className="my-2">
          <div className="flex items-center space-x-2">
            <MissionIcon className="w-4 h-4 text-amber-400 animate-pulse flex-shrink-0" />
            <span className="text-sm font-extrabold font-mono tracking-tight text-slate-100 truncate">
              {mission.text}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
            {mission.desc}
          </p>
        </div>

        <div>
          <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full ${mission.barColor} rounded-full transition-all duration-500`}
              style={{ width: `${Math.min(100, safeRel)}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1.5">
            <span>Reliability: 0.5H+0.3RUL+0.2S</span>
            <span>Horizon: 3.0h</span>
          </div>
        </div>
      </div>

      {/* 4. Anomaly Tracking & Propulsion State Card */}
      <div className={`glass-panel p-4 flex flex-col justify-between ${status.border} relative overflow-hidden transition-all duration-300`}>
        <div className="flex items-center justify-between text-slate-300 text-xs font-bold uppercase tracking-wider font-mono">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 text-cyan-400" />
            <span>Propulsion Anomaly</span>
          </div>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono tracking-wider border ${
              connectionStatus === "LIVE"
                ? "bg-emerald-950/80 text-emerald-400 border-emerald-500/40"
                : "bg-blue-950/80 text-blue-400 border-blue-500/40"
            }`}
          >
            {connectionStatus}
          </span>
        </div>

        <div className="my-2">
          <div className="flex items-center space-x-2">
            <span className={`w-2.5 h-2.5 rounded-full ${status.indicator} ${status.label !== "NOMINAL" ? "animate-ping" : ""}`} />
            <span className={`text-xl font-extrabold font-mono tracking-wider ${status.color}`}>
              {status.label}
            </span>
          </div>
          <div className="text-xs font-mono text-slate-300 mt-1 truncate">
            {activeFault === "NONE" ? "BASELINE LOCKED • ZERO DRIFT" : `FAULT: ${activeFault} (${(safeSev * 100).toFixed(0)}%)`}
          </div>
        </div>

        <div className="text-[10px] text-slate-500 font-mono flex items-center justify-between border-t border-slate-800/80 pt-1.5">
          <span>Catalog: 6 Modes</span>
          <span className={isAnomaly ? "text-red-400 font-bold animate-pulse" : "text-emerald-400"}>
            {isAnomaly ? "ANOMALY DEBOUNCED" : "NOMINAL FLIGHT ENVELOPE"}
          </span>
        </div>
      </div>
    </div>
  )
}
