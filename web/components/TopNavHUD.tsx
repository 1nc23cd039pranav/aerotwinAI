"use client"

import React, { useState, useEffect } from "react"
import {
  Clock,
  Radio,
  Cpu,
  RotateCcw,
  Bot,
  AlertTriangle,
  CheckCircle2,
  XOctagon,
  Gauge,
  Zap,
} from "lucide-react"

interface TopNavHUDProps {
  missionStatus: string
  activeFault: string
  isAnomaly: boolean
  connectionStatus: "LIVE" | "RECONNECTING" | "DEMO"
  activeEngine: string
  onResetAll: () => void
  onEmergencySOP: () => void
  isSubmitting: boolean
}

export function TopNavHUD({
  missionStatus,
  activeFault,
  isAnomaly,
  connectionStatus,
  activeEngine,
  onResetAll,
  onEmergencySOP,
  isSubmitting,
}: TopNavHUDProps) {
  const [utcTime, setUtcTime] = useState<string>("")
  const [metSeconds, setMetSeconds] = useState<number>(6134) // Mission Elapsed Time sample base

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date()
      setUtcTime(
        `${now.getUTCHours().toString().padStart(2, "0")}:${now
          .getUTCMinutes()
          .toString()
          .padStart(2, "0")}:${now.getUTCSeconds().toString().padStart(2, "0")} UTC`
      )
      setMetSeconds((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const formatMET = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600)
      .toString()
      .padStart(2, "0")
    const mins = Math.floor((totalSec % 3600) / 60)
      .toString()
      .padStart(2, "0")
    const secs = (totalSec % 60).toString().padStart(2, "0")
    return `MET ${hrs}:${mins}:${secs}`
  }

  const getSortieBadge = () => {
    if (missionStatus === "CONTINUE" && !isAnomaly) {
      return {
        text: "SORTIE NOMINAL",
        color: "text-emerald-400 bg-emerald-950/70 border-emerald-500/40",
        icon: CheckCircle2,
      }
    }
    if (missionStatus === "CAUTION") {
      return {
        text: "SORTIE CAUTION",
        color: "text-amber-400 bg-amber-950/70 border-amber-500/40 animate-pulse",
        icon: AlertTriangle,
      }
    }
    return {
      text: "SORTIE ABORT / RTB",
      color: "text-red-400 bg-red-950/80 border-red-500/60 animate-pulse",
      icon: XOctagon,
    }
  }

  const sortie = getSortieBadge()
  const SortieIcon = sortie.icon

  return (
    <header className="h-14 bg-[#050a17]/95 border-b border-slate-800/80 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between backdrop-blur-md">
      {/* Left HUD elements: MET, UTC & Platform Specs */}
      <div className="flex items-center space-x-3 sm:space-x-4">
        {/* Sortie status pill */}
        <div
          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-bold ${sortie.color}`}
        >
          <SortieIcon className="w-3.5 h-3.5" />
          <span>{sortie.text}</span>
        </div>

        {/* Mission Elapsed Time */}
        <div className="hidden sm:flex items-center space-x-2 text-xs font-mono text-slate-300 bg-slate-900/80 border border-slate-800 px-2.5 py-1 rounded-md">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-semibold text-slate-200">{formatMET(metSeconds)}</span>
          <span className="text-slate-500">|</span>
          <span className="text-slate-400">{utcTime || "12:00:00 UTC"}</span>
        </div>

        {/* Propulsion Spec Badge */}
        <div className="hidden lg:flex items-center space-x-1.5 text-[11px] font-mono text-slate-400 bg-slate-900/50 border border-slate-800/70 px-2.5 py-1 rounded-md">
          <Gauge className="w-3.5 h-3.5 text-cyan-400" />
          <span>Rotax 914 F3 Turbo · 115 HP</span>
        </div>
      </div>

      {/* Right HUD elements: Engine indicator, Live state, Emergency command */}
      <div className="flex items-center space-x-2.5 sm:space-x-3">
        {/* Active AI Inference Engine */}
        <div className="hidden md:flex items-center space-x-1.5 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-md font-mono text-[11px]">
          <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-slate-400">XAI:</span>
          <span className="text-slate-200 font-bold">{activeEngine || "Google Gemini"}</span>
        </div>

        {/* Stream Pipeline Badge */}
        <div className="flex items-center space-x-1.5 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-md font-mono text-[11px]">
          <Radio
            className={`w-3.5 h-3.5 ${
              connectionStatus === "LIVE" ? "text-emerald-400 animate-pulse" : "text-amber-400"
            }`}
          />
          <span className="text-slate-400 hidden sm:inline">Feed:</span>
          <span
            className={`font-bold ${
              connectionStatus === "LIVE" ? "text-emerald-400" : "text-cyan-400"
            }`}
          >
            {connectionStatus === "LIVE" ? "SUPABASE" : "SIMULATION"}
          </span>
        </div>

        {/* Emergency SOP Action Button */}
        {isAnomaly && (
          <button
            onClick={onEmergencySOP}
            className="flex items-center space-x-1.5 px-3 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold transition shadow-md shadow-red-600/30 animate-pulse"
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">EMERGENCY</span> SOP
          </button>
        )}

        {/* Quick Reset All Button */}
        <button
          onClick={onResetAll}
          disabled={isSubmitting}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 font-mono text-xs font-semibold transition disabled:opacity-40"
          title="Reset All Injected Faults and Return to Nominal Baseline"
        >
          <RotateCcw className="w-3 h-3 text-cyan-400" />
          <span className="hidden sm:inline">RESET</span>
        </button>
      </div>
    </header>
  )
}

