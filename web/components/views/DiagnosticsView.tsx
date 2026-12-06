"use client"

import React, { useState } from "react"
import { FMECA_KNOWLEDGE_BASE, FMECAEntry } from "@/lib/fmeca"
import { CopilotPanel } from "../CopilotPanel"
import {
  Cpu,
  AlertTriangle,
  ShieldCheck,
  Flame,
  Droplets,
  Gauge,
  Zap,
  Compass,
  Sparkles,
  BarChart3,
  BookOpen,
  ArrowRight,
  CheckCircle2,
} from "lucide-react"

interface DiagnosticsViewProps {
  activeFault: string
  isAnomaly: boolean
  topReasons: Array<{ reason: string; pct: number }>
  suggestion: string
  copilotResponse: string
  isCopilotLoading: boolean
  onAskCopilot: (query: string, provider: "gemini" | "groq") => void
  lastTriggerReason: string
  activeEngine: string
}

export function DiagnosticsView({
  activeFault,
  isAnomaly,
  topReasons,
  suggestion,
  copilotResponse,
  isCopilotLoading,
  onAskCopilot,
  lastTriggerReason,
  activeEngine,
}: DiagnosticsViewProps) {
  const [selectedDoctrineKey, setSelectedDoctrineKey] = useState<string>(
    activeFault !== "NONE" ? activeFault : "COOLING_FAILURE"
  )

  const selectedDoctrine: FMECAEntry =
    FMECA_KNOWLEDGE_BASE[selectedDoctrineKey] || FMECA_KNOWLEDGE_BASE["COOLING_FAILURE"]

  const faultIcons: Record<string, any> = {
    COOLING_FAILURE: Flame,
    OIL_PRESSURE_LOSS: Droplets,
    BEARING_WEAR: Gauge,
    FUEL_STARVATION: Zap,
    SENSOR_DRIFT: Compass,
    IGNITION_MISFIRE: Sparkles,
  }

  return (
    <div className="space-y-4">
      {/* Top Section Header */}
      <div className="glass-panel rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center">
            <Cpu className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-sm font-bold tracking-wider uppercase text-white font-mono">
                Explainable AI (XAI) & FMECA Diagnostics
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                DOCTRINE REASONING
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Sensor attribution breakdown, Isolation Forest residual analysis, and grounded FMECA emergency triage.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs font-mono">
          <span className="text-slate-400">Active Mode:</span>
          <span
            className={`px-2.5 py-1 rounded font-bold border ${
              activeFault !== "NONE"
                ? "bg-red-950/80 border-red-500/60 text-red-300 animate-pulse"
                : "bg-emerald-950/80 border-emerald-500/40 text-emerald-300"
            }`}
          >
            {activeFault === "NONE" ? "NOMINAL BASELINE" : activeFault}
          </span>
        </div>
      </div>

      {/* Main Grid: Left Side Explainability & Doctrine, Right Side AI Copilot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column (7 cols): Attribution Bars & Doctrine Matrix */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Anomaly Attribution Breakdown Card */}
          <div className="glass-panel rounded-xl p-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-200">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <span>Feature Attribution Residuals (z_i² / Σz²)</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">
                Formula: Residual Squared Fraction
              </span>
            </div>

            <div className="space-y-3 mt-3">
              {(topReasons || [
                { reason: "EGT Sensor Inconsistency", pct: 82 },
                { reason: "EGT Rise", pct: 18 },
                { reason: "CHT Rise", pct: 0 },
              ]).map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-300 font-medium">
                      #{idx + 1} {item.reason}
                    </span>
                    <span className="text-cyan-400 font-bold">{item.pct}%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        idx === 0
                          ? "bg-gradient-to-r from-cyan-500 to-red-500"
                          : "bg-slate-600"
                      }`}
                      style={{ width: `${Math.min(100, item.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Current Operational Suggestion */}
            <div className="mt-4 p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 flex items-start space-x-2.5">
              <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">
                  Live XAI Operational Recommendation:
                </div>
                <div className="text-xs text-slate-200 font-mono mt-0.5 font-semibold">
                  {suggestion || "Propulsion system nominal. Maintain standard surveillance orbit."}
                </div>
              </div>
            </div>
          </div>

          {/* FMECA Knowledge Base Interactive Doctrine Explorer */}
          <div className="glass-panel rounded-xl p-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-200">
                  <BookOpen className="w-4 h-4 text-cyan-400" />
                  <span>Rotax 914 FMECA Doctrine Knowledge Base</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  MIL-STD-1629A Protocol
                </span>
              </div>

              {/* Fault Selector Tabs */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 my-3">
                {Object.keys(FMECA_KNOWLEDGE_BASE).map((key) => {
                  const entry = FMECA_KNOWLEDGE_BASE[key]
                  const Icon = faultIcons[key] || Flame
                  const isSelected = selectedDoctrineKey === key
                  return (
                    <button
                      key={key}
                      onClick={() => setSelectedDoctrineKey(key)}
                      className={`p-2 rounded-lg border text-center transition flex flex-col items-center justify-center ${
                        isSelected
                          ? "bg-cyan-950/80 border-cyan-500 text-cyan-300 font-bold shadow-md shadow-cyan-950/40"
                          : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-400"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 mb-1" />
                      <span className="text-[9px] truncate w-full font-mono">
                        {entry.faultCode.replace("_", " ")}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Selected FMECA Details */}
              <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3.5 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="font-bold text-white text-sm">
                    {selectedDoctrine.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      selectedDoctrine.severity === "CRITICAL"
                        ? "bg-red-950/80 border-red-500/50 text-red-300"
                        : "bg-amber-950/80 border-amber-500/50 text-amber-300"
                    }`}
                  >
                    SEVERITY: {selectedDoctrine.severity}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                    Primary Telemetry Symptoms:
                  </span>
                  <ul className="space-y-0.5 text-slate-300 text-[11px] list-disc list-inside">
                    {selectedDoctrine.symptoms.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                    Immediate Emergency SOP Action:
                  </span>
                  <p className="text-amber-300 text-[11px] bg-amber-950/40 border border-amber-500/30 p-2 rounded-lg">
                    {selectedDoctrine.immediateAction}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                    Post-Flight Maintenance Checks:
                  </span>
                  <ul className="space-y-0.5 text-slate-400 text-[11px] list-disc list-inside">
                    {selectedDoctrine.maintenanceFollowUp.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): AI Copilot Live Assistant */}
        <div className="lg:col-span-5 flex flex-col h-full">
          <CopilotPanel
            responseMarkdown={copilotResponse}
            isLoading={isCopilotLoading}
            activeFault={activeFault}
            onAskCopilot={onAskCopilot}
            lastTriggerReason={lastTriggerReason}
            activeEngine={activeEngine}
          />
        </div>
      </div>
    </div>
  )
}

