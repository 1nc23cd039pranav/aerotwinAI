"use client"

import React, { useState } from "react"
import { TelemetryPoint } from "../TelemetryCharts"
import {
  History,
  Play,
  Pause,
  FastForward,
  Rewind,
  Radio,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
} from "lucide-react"

interface HistoricalViewProps {
  telemetryHistory: TelemetryPoint[]
  replayIndex: number | null
  setReplayIndex: (idx: number | null) => void
  isPlayingReplay: boolean
  setIsPlayingReplay: (playing: boolean) => void
}

export function HistoricalView({
  telemetryHistory,
  replayIndex,
  setReplayIndex,
  isPlayingReplay,
  setIsPlayingReplay,
}: HistoricalViewProps) {
  const [filterOnlyAnomalies, setFilterOnlyAnomalies] = useState<boolean>(false)

  const total = Math.max(1, telemetryHistory.length)
  const currentIndex = replayIndex !== null ? replayIndex : total - 1
  const selectedPoint = telemetryHistory[currentIndex] || telemetryHistory[telemetryHistory.length - 1]

  const displayedRows = filterOnlyAnomalies
    ? telemetryHistory.filter((p) => p.is_anomaly || p.active_fault !== "NONE")
    : [...telemetryHistory].reverse().slice(0, 50)

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="glass-panel rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center">
            <History className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wider uppercase text-white font-mono">
              Flight Blackbox Analytics & Historical Replay
            </h2>
            <p className="text-xs text-slate-400">
              Interactive timeline scrubbing, anomaly segment latching, and frame-by-frame telemetry log inspection.
            </p>
          </div>
        </div>

        {/* Current inspection status badge */}
        <div className="flex items-center space-x-2 text-xs font-mono">
          <span className="text-slate-400">Buffer:</span>
          <span className="text-cyan-400 font-bold">{total} Frames (60s memory)</span>
        </div>
      </div>

      {/* Replay Scrubbing Station Card */}
      <div className="glass-panel rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            {replayIndex !== null ? (
              <span className="flex items-center space-x-1.5 px-3 py-1 rounded bg-amber-950/80 border border-amber-500/50 text-amber-300 text-xs font-mono font-bold animate-pulse">
                <FastForward className="w-3.5 h-3.5" />
                <span>INSPECTING FRAME #{currentIndex + 1} OF {total}</span>
              </span>
            ) : (
              <span className="flex items-center space-x-1.5 px-3 py-1 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 text-xs font-mono font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>REAL-TIME STREAM HEAD</span>
              </span>
            )}

            <span className="text-xs font-mono text-slate-400">
              Timestamp: <strong className="text-slate-200">{selectedPoint?.timeStr || "--:--:--"}</strong>
            </span>
          </div>

          {/* Replay Action Buttons */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                if (replayIndex === null) setReplayIndex(Math.max(0, total - 2))
                else setReplayIndex(Math.max(0, replayIndex - 1))
              }}
              className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-mono"
              title="Step Back 1 Frame"
            >
              <Rewind className="w-3.5 h-3.5 inline mr-1" />
              -1 Frame
            </button>

            <button
              onClick={() => {
                if (replayIndex === null) setReplayIndex(0)
                setIsPlayingReplay(!isPlayingReplay)
              }}
              className="px-3 py-1 rounded bg-cyan-950/80 border border-cyan-500/40 hover:bg-cyan-900 text-cyan-300 text-xs font-mono font-bold transition"
            >
              {isPlayingReplay ? (
                <>
                  <Pause className="w-3.5 h-3.5 inline mr-1 text-amber-400" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 inline mr-1 text-cyan-400" />
                  Play Replay
                </>
              )}
            </button>

            <button
              onClick={() => {
                if (replayIndex !== null) setReplayIndex(Math.min(total - 1, replayIndex + 1))
              }}
              className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-mono"
              title="Step Forward 1 Frame"
            >
              +1 Frame
              <FastForward className="w-3.5 h-3.5 inline ml-1" />
            </button>

            {replayIndex !== null && (
              <button
                onClick={() => {
                  setReplayIndex(null)
                  setIsPlayingReplay(false)
                }}
                className="px-3 py-1 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold hover:bg-emerald-900 transition ml-2"
              >
                <Radio className="w-3.5 h-3.5 inline mr-1 text-emerald-400 animate-pulse" />
                Return to LIVE
              </button>
            )}
          </div>
        </div>

        {/* Scrubbing Track with Anomaly Color Coding */}
        <div className="relative pt-2">
          <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-2.5 rounded overflow-hidden flex pointer-events-none mt-1">
            {telemetryHistory.map((p, idx) => (
              <div
                key={idx}
                className={`h-full flex-1 ${
                  p.is_anomaly
                    ? "bg-red-500 opacity-90 shadow-sm shadow-red-500"
                    : p.active_fault !== "NONE"
                    ? "bg-amber-500/60"
                    : "bg-slate-800/50"
                }`}
              />
            ))}
          </div>

          <input
            type="range"
            min={0}
            max={total - 1}
            value={currentIndex}
            onChange={(e) => setReplayIndex(parseInt(e.target.value, 10))}
            className="w-full h-2.5 bg-transparent appearance-none cursor-pointer accent-cyan-400 relative z-10"
          />

          <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mt-2">
            <span>Buffer Start (T-60s)</span>
            <div className="flex items-center space-x-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Debounced Anomaly
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Active Fault Injection
              </span>
            </div>
            <span>Current Stream (T-0)</span>
          </div>
        </div>
      </div>

      {/* Frame Inspector Summary Grid (Selected Frame) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
        {[
          { label: "RPM", val: `${Number(selectedPoint?.rpm ?? 5200).toFixed(0)} RPM`, nominal: "5200" },
          { label: "CHT", val: `${Number(selectedPoint?.cht ?? 130).toFixed(1)} °C`, nominal: "130.0" },
          { label: "EGT", val: `${Number(selectedPoint?.egt ?? 720).toFixed(1)} °C`, nominal: "720.0" },
          { label: "OIL PRESSURE", val: `${Number(selectedPoint?.oil_pressure ?? 50).toFixed(1)} psi`, nominal: "50.0" },
          { label: "VIBRATION", val: `${Number(selectedPoint?.vibration ?? 0.3).toFixed(3)} g`, nominal: "0.300" },
          { label: "HEALTH", val: `${Number(selectedPoint?.health_score ?? 100).toFixed(1)} %`, nominal: "100.0" },
        ].map((item, idx) => (
          <div key={idx} className="glass-panel rounded-xl p-3 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">
              {item.label}
            </span>
            <span className="text-xl font-black text-cyan-400 font-mono-numbers my-1 block">
              {item.val}
            </span>
            <span className="text-[9px] text-slate-500">Nominal: {item.nominal}</span>
          </div>
        ))}
      </div>

      {/* Telemetry Frame Blackbox Log Table */}
      <div className="glass-panel rounded-xl p-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-200">
            <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
            <span>Flight Blackbox Telemetry Log (Chronological Frames)</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setFilterOnlyAnomalies(!filterOnlyAnomalies)}
              className={`px-2.5 py-1 rounded text-xs font-mono transition ${
                filterOnlyAnomalies
                  ? "bg-red-950/80 border border-red-500/50 text-red-300 font-bold"
                  : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              {filterOnlyAnomalies ? "Filtered: Anomalies Only" : "Show All Frames"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400">
                <th className="py-2 px-3">Frame #</th>
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3 text-right">RPM</th>
                <th className="py-2 px-3 text-right">CHT (°C)</th>
                <th className="py-2 px-3 text-right">EGT (°C)</th>
                <th className="py-2 px-3 text-right">Oil (psi)</th>
                <th className="py-2 px-3 text-right">Vib (g)</th>
                <th className="py-2 px-3 text-right">Health %</th>
                <th className="py-2 px-3 text-center">Status</th>
                <th className="py-2 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {displayedRows.map((row) => (
                <tr
                  key={row.index}
                  className={`hover:bg-slate-900/50 transition ${
                    row.is_anomaly
                      ? "bg-red-950/20 text-red-200"
                      : row.index === selectedPoint?.index
                      ? "bg-cyan-950/30 text-cyan-200"
                      : "text-slate-300"
                  }`}
                >
                  <td className="py-2 px-3 font-bold text-slate-400">#{row.index}</td>
                  <td className="py-2 px-3">{row.timeStr}</td>
                  <td className="py-2 px-3 text-right font-mono-numbers">{Number(row.rpm).toFixed(0)}</td>
                  <td className="py-2 px-3 text-right font-mono-numbers">{Number(row.cht).toFixed(1)}</td>
                  <td className="py-2 px-3 text-right font-mono-numbers">{Number(row.egt).toFixed(1)}</td>
                  <td className="py-2 px-3 text-right font-mono-numbers">{Number(row.oil_pressure).toFixed(1)}</td>
                  <td className="py-2 px-3 text-right font-mono-numbers">{Number(row.vibration).toFixed(3)}</td>
                  <td className="py-2 px-3 text-right font-mono-numbers font-bold text-emerald-400">
                    {Number(row.health_score).toFixed(1)}%
                  </td>
                  <td className="py-2 px-3 text-center">
                    {row.is_anomaly ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] bg-red-950/80 border border-red-500/50 text-red-400 font-bold">
                        ANOMALY
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-400 font-semibold">NOMINAL</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <button
                      onClick={() => setReplayIndex(row.index - 1)}
                      className="px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-700 hover:border-cyan-400 hover:text-cyan-300 transition"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

