"use client"

import React, { useState, useMemo } from "react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from "recharts"
import { TelemetryPoint } from "../TelemetryCharts"
import { Activity, Gauge, Flame, Droplets, Compass, Sparkles, Filter, Info, ShieldCheck } from "lucide-react"

interface TelemetryViewProps {
  data: TelemetryPoint[]
}

export function TelemetryView({ data }: TelemetryViewProps) {
  const [windowSize, setWindowSize] = useState<number>(60) // 30, 60, or 120 frames
  const [selectedSensor, setSelectedSensor] = useState<string>("ALL")

  const displayData = useMemo(() => {
    if (!data || data.length === 0) return []
    return data.slice(-windowSize)
  }, [data, windowSize])

  // Compute statistics for each sensor over the current window
  const stats = useMemo(() => {
    if (displayData.length === 0) {
      return {
        rpm: { current: 5200, min: 5200, max: 5200, avg: 5200 },
        cht: { current: 130, min: 130, max: 130, avg: 130 },
        egt: { current: 720, min: 720, max: 720, avg: 720 },
        oil: { current: 50, min: 50, max: 50, avg: 50 },
        vib: { current: 0.3, min: 0.3, max: 0.3, avg: 0.3 },
        health: { current: 100, min: 100, max: 100, avg: 100 },
      }
    }

    const calc = (key: keyof TelemetryPoint) => {
      const vals = displayData.map((d) => Number(d[key]) || 0)
      const current = vals[vals.length - 1]
      const min = Math.min(...vals)
      const max = Math.max(...vals)
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length
      return { current, min, max, avg }
    }

    return {
      rpm: calc("rpm"),
      cht: calc("cht"),
      egt: calc("egt"),
      oil: calc("oil_pressure"),
      vib: calc("vibration"),
      health: calc("health_score"),
    }
  }, [displayData])

  const sensors = [
    {
      id: "rpm",
      name: "Engine Speed (RPM)",
      unit: "RPM",
      domain: [3600, 6200],
      nominal: "5,200 ±80",
      limit: "MIN 4600 / MAX 5800",
      color: "#38bdf8",
      ref1: 5200,
      refCrit: 4600,
      critLabel: "CRIT MIN 4600",
      stats: stats.rpm,
      decimals: 0,
    },
    {
      id: "cht",
      name: "Cylinder Head Temperature (CHT)",
      unit: "°C",
      domain: [110, 220],
      nominal: "130.0 ±5.0",
      limit: "WARN 160° / CRIT 180°",
      color: "#fb923c",
      ref1: 130,
      refCrit: 180,
      critLabel: "CRIT MAX 180°",
      stats: stats.cht,
      decimals: 1,
    },
    {
      id: "egt",
      name: "Exhaust Gas Temperature (EGT)",
      unit: "°C",
      domain: [550, 920],
      nominal: "720.0 ±15.0",
      limit: "MAX LIMIT 780°",
      color: "#f43f5e",
      ref1: 720,
      refCrit: 780,
      critLabel: "LIMIT 780°",
      stats: stats.egt,
      decimals: 1,
    },
    {
      id: "oil_pressure",
      name: "Lubrication Oil Pressure",
      unit: "psi",
      domain: [10, 65],
      nominal: "50.0 ±2.0",
      limit: "MIN 35 PSI",
      color: "#a855f7",
      ref1: 50,
      refCrit: 35,
      critLabel: "MIN 35 PSI",
      stats: stats.oil,
      decimals: 1,
    },
    {
      id: "vibration",
      name: "Airframe Structural Vibration",
      unit: "g",
      domain: [0.1, 1.2],
      nominal: "0.300 ±0.030",
      limit: "ALERT 0.600g",
      color: "#eab308",
      ref1: 0.3,
      refCrit: 0.6,
      critLabel: "ALERT 0.6g",
      stats: stats.vib,
      decimals: 3,
    },
    {
      id: "health_score",
      name: "Digital Twin Health Score",
      unit: "%",
      domain: [0, 105],
      nominal: "100.0% Nominal",
      limit: "CRIT 50%",
      color: "#10b981",
      ref1: 75,
      refCrit: 50,
      critLabel: "CRIT 50%",
      stats: stats.health,
      decimals: 1,
    },
  ]

  const filteredSensors =
    selectedSensor === "ALL"
      ? sensors
      : sensors.filter((s) => s.id === selectedSensor)

  return (
    <div className="space-y-4">
      {/* Top Filter and Controls Bar */}
      <div className="glass-panel rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <Activity className="w-5 h-5 text-cyan-400" />
          <div>
            <h2 className="text-sm font-bold tracking-wider uppercase text-white font-mono">
              High-Precision Telemetry Matrix
            </h2>
            <p className="text-xs text-slate-400">
              Rotax 914 Turbo 6-DoF sensor acquisition at 2.0 Hz with nominal tolerance envelopes.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2.5 self-end sm:self-auto font-mono text-xs">
          {/* Sensor Filter */}
          <div className="flex items-center space-x-1.5 bg-slate-900 border border-slate-800 px-2 py-1 rounded-lg">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedSensor}
              onChange={(e) => setSelectedSensor(e.target.value)}
              className="bg-transparent text-slate-200 text-xs focus:outline-none cursor-pointer"
            >
              <option value="ALL">All 6 Sensors</option>
              <option value="rpm">Engine RPM</option>
              <option value="cht">Cylinder Head Temp</option>
              <option value="egt">Exhaust Gas Temp</option>
              <option value="oil_pressure">Oil Pressure</option>
              <option value="vibration">Vibration</option>
              <option value="health_score">Health Score</option>
            </select>
          </div>

          {/* Time Window Selector */}
          <div className="flex items-center space-x-1 bg-slate-900 border border-slate-800 p-0.5 rounded-lg text-[11px]">
            {[30, 60, 120].map((sec) => (
              <button
                key={sec}
                onClick={() => setWindowSize(sec)}
                className={`px-2 py-1 rounded transition ${
                  windowSize === sec
                    ? "bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sensor Chart Grid */}
      <div
        className={`grid gap-4 ${
          selectedSensor === "ALL"
            ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
            : "grid-cols-1"
        }`}
      >
        {filteredSensors.map((sensor) => (
          <div
            key={sensor.id}
            className="glass-panel rounded-xl p-4 flex flex-col justify-between border border-slate-800/80 hover:border-cyan-500/30 transition shadow-lg"
          >
            {/* Sensor Card Header */}
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    {sensor.name}
                  </h3>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    Nominal: {sensor.nominal} {sensor.unit}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-black font-mono-numbers text-cyan-400">
                    {sensor.stats.current.toFixed(sensor.decimals)}
                  </span>{" "}
                  <span className="text-xs text-slate-400 font-mono font-semibold">
                    {sensor.unit}
                  </span>
                </div>
              </div>

              {/* Statistical Min / Avg / Max Strip */}
              <div className="grid grid-cols-4 gap-1 py-2 my-2 bg-slate-900/60 rounded-lg border border-slate-800/60 text-center font-mono text-[10px]">
                <div>
                  <span className="text-slate-500 block">MIN</span>
                  <span className="text-slate-200 font-semibold">
                    {sensor.stats.min.toFixed(sensor.decimals)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">AVG</span>
                  <span className="text-cyan-300 font-semibold">
                    {sensor.stats.avg.toFixed(sensor.decimals)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">MAX</span>
                  <span className="text-slate-200 font-semibold">
                    {sensor.stats.max.toFixed(sensor.decimals)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">LIMIT</span>
                  <span className="text-red-400 font-semibold truncate px-1">
                    {sensor.limit}
                  </span>
                </div>
              </div>
            </div>

            {/* Recharts Curve */}
            <div className={`w-full ${selectedSensor === "ALL" ? "h-48" : "h-72"}`}>
              <ResponsiveContainer width="100%" height="100%" minHeight={160}>
                <LineChart data={displayData}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
                  <XAxis dataKey="timeStr" stroke="#64748b" tick={{ fontSize: 9 }} />
                  <YAxis domain={sensor.domain} stroke="#64748b" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(10, 17, 34, 0.95)",
                      border: "1px solid rgba(56, 189, 248, 0.4)",
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontFamily: "monospace",
                    }}
                  />
                  <ReferenceLine
                    y={sensor.ref1}
                    stroke="#38bdf8"
                    strokeDasharray="2 2"
                    strokeOpacity={0.6}
                  />
                  <ReferenceLine
                    y={sensor.refCrit}
                    stroke="#ef4444"
                    strokeDasharray="3 3"
                    label={{
                      value: sensor.critLabel,
                      fill: "#ef4444",
                      fontSize: 9,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey={sensor.id}
                    stroke={sensor.color}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

