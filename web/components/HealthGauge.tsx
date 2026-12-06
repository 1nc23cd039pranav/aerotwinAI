"use client"

import React from "react"

interface HealthGaugeProps {
  score: number // 0 to 100
  isAnomaly: boolean
}

export function HealthGauge({ score, isAnomaly }: HealthGaugeProps) {
  const clampedScore = Math.max(0, Math.min(100, score))
  
  // Color determination
  const getColor = (val: number) => {
    if (val >= 75) return { stroke: "#10b981", glow: "rgba(16, 185, 129, 0.4)", text: "text-emerald-400" }
    if (val >= 50) return { stroke: "#f59e0b", glow: "rgba(245, 158, 11, 0.4)", text: "text-amber-400" }
    return { stroke: "#ef4444", glow: "rgba(239, 68, 68, 0.6)", text: "text-red-400" }
  }

  const { stroke, glow, text } = getColor(clampedScore)

  // Circular SVG calculations
  const radius = 54
  const circumference = 2 * Math.PI * radius
  // Arc angle (240 degrees arc)
  const arcLength = circumference * (240 / 360)
  const strokeDashoffset = arcLength - (arcLength * clampedScore) / 100

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative w-28 h-28 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-[210deg]" viewBox="0 0 130 130">
          {/* Background track */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="transparent"
            stroke="#1e293b"
            strokeWidth="9"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Active health arc */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="transparent"
            stroke={stroke}
            strokeWidth="9"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              transition: "stroke-dashoffset 0.4s ease-out, stroke 0.4s ease-out",
              filter: `drop-shadow(0 0 6px ${glow})`,
            }}
          />
        </svg>

        {/* Center Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pt-1.5">
          <span className={`text-2xl font-extrabold font-mono-numbers tracking-tight ${text}`}>
            {clampedScore.toFixed(1)}
          </span>
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            HEALTH INDEX
          </span>
        </div>
      </div>

      {isAnomaly && (
        <span className="absolute -bottom-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-950/80 text-red-400 border border-red-500/40 animate-pulse">
          ANOMALY DEBOUNCED
        </span>
      )}
    </div>
  )
}

