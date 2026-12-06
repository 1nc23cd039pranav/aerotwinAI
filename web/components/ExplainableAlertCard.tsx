"use client"

import React from "react"
import { AlertOctagon, ArrowRight, Lightbulb, BarChart3, Bot } from "lucide-react"

interface ExplainableAlertCardProps {
  isAnomaly: boolean
  activeFault: string
  topReasons: Array<{ reason: string; pct: number }>
  suggestion: string
  onOpenCopilot: () => void
}

export function ExplainableAlertCard({
  isAnomaly,
  activeFault,
  topReasons,
  suggestion,
  onOpenCopilot,
}: ExplainableAlertCardProps) {
  if (!isAnomaly && activeFault === "NONE") {
    return null
  }

  const top = topReasons && topReasons.length > 0 ? topReasons[0] : { reason: "Sensor Residual Anomaly", pct: 100 }

  return (
    <div className="glass-panel-danger rounded-xl p-3.5 mb-3.5 border border-red-500/60 shadow-xl shadow-red-950/30 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2.5 border-b border-red-500/30">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-950/90 border border-red-500/60 flex items-center justify-center flex-shrink-0 animate-pulse">
            <AlertOctagon className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-red-300 font-mono">
                ENGINE ALERT! — PROPULSION ANOMALY DETECTED
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-red-900/60 text-red-200 border border-red-500/40">
                DEBOUNCED LATCH
              </span>
            </div>
            <p className="text-[11px] text-red-200/90 font-mono mt-0.5">
              Explainable AI Attribution: <strong className="text-white underline">{top.reason} ({top.pct}%)</strong>
            </p>
          </div>
        </div>

        <button
          onClick={onOpenCopilot}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold transition shadow-lg shadow-red-600/30 whitespace-nowrap self-start md:self-auto"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Launch AI Copilot Triage</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Suggestion & Attribution Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {/* Suggestion pill */}
        <div className="bg-red-950/40 border border-red-500/20 rounded-lg p-3 flex items-start space-x-2.5">
          <Lightbulb className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">
              Operational Recommendation / Suggestion:
            </div>
            <div className="text-xs font-semibold text-slate-100 font-mono mt-0.5">
              {suggestion || "Perform immediate flight diagnostic checks and review FMECA SOP"}
            </div>
          </div>
        </div>

        {/* Top 3 Attribution Bars */}
        <div className="bg-red-950/40 border border-red-500/20 rounded-lg p-3">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Top 3 Root-Cause Attributions:</span>
            </span>
            <span>z_i² / Σz²</span>
          </div>

          <div className="space-y-1.5">
            {(topReasons || []).slice(0, 3).map((item, idx) => (
              <div key={idx} className="flex items-center space-x-2 text-xs font-mono">
                <span className="text-slate-300 w-44 truncate text-[11px]">{item?.reason || "Anomaly"}:</span>
                <div className="flex-1 bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-red-500 rounded-full"
                    style={{ width: `${Math.min(100, item?.pct || 0)}%` }}
                  />
                </div>
                <span className="text-cyan-300 font-bold w-10 text-right text-[11px]">{item?.pct || 0}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

