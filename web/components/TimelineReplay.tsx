"use client"

import React from "react"
import { Play, Pause, RotateCcw, FastForward, Radio } from "lucide-react"
import { TelemetryPoint } from "./TelemetryCharts"

interface TimelineReplayProps {
  points: TelemetryPoint[]
  replayIndex: number | null // null when in LIVE mode
  onScrub: (index: number) => void
  onReturnToLive: () => void
  isPlaying: boolean
  onTogglePlay: () => void
}

export function TimelineReplay({
  points,
  replayIndex,
  onScrub,
  onReturnToLive,
  isPlaying,
  onTogglePlay,
}: TimelineReplayProps) {
  const isReplayMode = replayIndex !== null
  const total = Math.max(1, points.length)
  const currentIndex = replayIndex !== null ? replayIndex : total - 1
  const currentPoint = points[currentIndex] || points[points.length - 1]

  return (
    <div className="glass-panel rounded-xl p-3 mb-3.5">
      <div className="flex flex-col sm:flex-row items-center justify-between pb-2.5 gap-2">
        <div className="flex items-center space-x-2.5">
          <div className="flex items-center space-x-1.5">
            {isReplayMode ? (
              <span className="flex items-center space-x-1 px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-amber-300 text-[11px] font-mono font-bold animate-pulse">
                <FastForward className="w-3 h-3 mr-1" />
                HISTORICAL REPLAY
              </span>
            ) : (
              <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 text-[11px] font-mono font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>LIVE TELEMETRY</span>
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-400">
            {isReplayMode
              ? `Inspecting frame #${currentIndex + 1} of ${total} (${currentPoint?.timeStr || "T-0"})`
              : `Buffered ${total} real-time frames (60-sec rolling memory)`}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {isReplayMode && (
            <button
              onClick={onTogglePlay}
              className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono transition"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3 text-amber-400" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 text-cyan-400" />
                  <span>Play</span>
                </>
              )}
            </button>
          )}

          {isReplayMode && (
            <button
              onClick={onReturnToLive}
              className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-lg bg-cyan-950/80 border border-cyan-500/40 hover:bg-cyan-900/80 text-cyan-300 text-xs font-mono font-bold transition shadow-lg shadow-cyan-950/40"
            >
              <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
              <span>Return to LIVE</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrub Slider with Anomaly Segment Markers */}
      <div className="relative mt-2">
        {/* Track anomaly visual highlights */}
        <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-2 rounded pointer-events-none flex overflow-hidden">
          {points.map((p, idx) => (
            <div
              key={idx}
              className={`h-full flex-1 ${
                p.is_anomaly
                  ? "bg-red-500 opacity-90 shadow-sm shadow-red-500"
                  : p.active_fault !== "NONE"
                  ? "bg-amber-500/50"
                  : "bg-slate-800/40"
              }`}
            />
          ))}
        </div>

        {/* Input slider */}
        <input
          type="range"
          min={0}
          max={total - 1}
          value={currentIndex}
          onChange={(e) => onScrub(parseInt(e.target.value, 10))}
          className="relative w-full h-2 bg-transparent appearance-none cursor-pointer accent-cyan-400 z-10"
        />

        <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mt-2">
          <span>T -60s (Buffer Start)</span>
          <div className="flex items-center space-x-3">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Anomaly Segment
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Fault Ramping
            </span>
          </div>
          <span>NOW (Head)</span>
        </div>
      </div>
    </div>
  )
}

