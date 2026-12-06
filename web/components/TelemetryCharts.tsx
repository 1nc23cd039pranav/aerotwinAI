"use client"

import React from "react"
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

export interface TelemetryPoint {
  index: number
  timeStr: string
  rpm: number
  egt: number
  cht: number
  oil_pressure: number
  vibration: number
  health_score: number
  rul_hours: number
  is_anomaly: boolean
  active_fault: string
}

interface TelemetryChartsProps {
  data: TelemetryPoint[]
  isReplay: boolean
}

// Custom Dot for Highlighting Anomaly Points in Red
const AnomalyDot = (props: any) => {
  const { cx, cy, payload } = props
  if (!cx || !cy) return null

  if (payload && payload.is_anomaly) {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill="#ef4444"
        stroke="#ffffff"
        strokeWidth={2}
        className="animate-pulse"
      />
    )
  }
  return null
}

const ChartCard = ({
  title,
  unit,
  currentVal,
  nominalVal,
  children,
  statusColor = "text-cyan-400",
}: {
  title: string
  unit: string
  currentVal: string | number
  nominalVal: string
  children: React.ReactNode
  statusColor?: string
}) => (
  <div className="glass-panel p-3.5 flex flex-col justify-between min-w-0 border border-slate-800/80 hover:border-cyan-500/30 transition shadow-lg shadow-black/40">
    <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-800/60">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
          {title}
        </h4>
        <div className="text-[10px] text-slate-400 font-mono">
          Nominal: {nominalVal}
        </div>
      </div>
      <div className="text-right">
        <span className={`text-xl font-extrabold font-mono-numbers tracking-tight ${statusColor}`}>
          {currentVal}
        </span>{" "}
        <span className="text-[11px] text-slate-400 font-mono font-semibold">{unit}</span>
      </div>
    </div>
    <div className="w-full h-40">{children}</div>
  </div>
)

export function TelemetryCharts({ data }: TelemetryChartsProps) {
  const safeData = data && data.length > 0 ? data : [
    { index: 1, timeStr: "--:--:--", rpm: 5200, egt: 720, cht: 130, oil_pressure: 50, vibration: 0.3, health_score: 100, rul_hours: 500, is_anomaly: false, active_fault: "NONE" },
    { index: 2, timeStr: "--:--:--", rpm: 5200, egt: 720, cht: 130, oil_pressure: 50, vibration: 0.3, health_score: 100, rul_hours: 500, is_anomaly: false, active_fault: "NONE" },
  ]

  const latest = {
    rpm: Number(safeData[safeData.length - 1]?.rpm ?? 5200),
    egt: Number(safeData[safeData.length - 1]?.egt ?? 720),
    cht: Number(safeData[safeData.length - 1]?.cht ?? 130),
    oil_pressure: Number(safeData[safeData.length - 1]?.oil_pressure ?? 50),
    vibration: Number(safeData[safeData.length - 1]?.vibration ?? 0.3),
    health_score: Number(safeData[safeData.length - 1]?.health_score ?? 100),
  }

  // Common Tooltip Styler
  const renderTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload
      return (
        <div className="bg-slate-900/95 border border-cyan-500/40 px-3 py-2 rounded-lg shadow-2xl text-xs font-mono backdrop-blur-md">
          <div className="text-slate-400 text-[10px]">Time: {p.timeStr || `#${p.index}`}</div>
          <div className="text-cyan-300 font-bold text-xs mt-0.5">
            {payload[0].name}: {payload[0].value}
          </div>
          {p.is_anomaly && (
            <div className="text-red-400 font-bold mt-0.5 text-[10px] flex items-center gap-1">
              <span>⚠️</span> ANOMALY DETECTED
            </div>
          )}
          {p.active_fault && p.active_fault !== "NONE" && (
            <div className="text-amber-400 text-[10px] mt-0.5">Fault: {p.active_fault}</div>
          )}
        </div>
      )
    }
    return null
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 w-full">
      {/* 1. Engine Speed (RPM) */}
      <ChartCard
        title="Engine Speed"
        unit="RPM"
        currentVal={latest.rpm.toFixed(0)}
        nominalVal="5200 ±80"
        statusColor={latest.rpm < 4600 ? "text-red-400" : "text-cyan-400"}
      >
        <ResponsiveContainer width="100%" height="100%" minHeight={140}>
          <LineChart data={safeData}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
            <XAxis dataKey="index" hide />
            <YAxis domain={[3600, 6000]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip content={renderTooltip} />
            <ReferenceLine y={5200} stroke="#38bdf8" strokeDasharray="2 2" strokeOpacity={0.6} />
            <ReferenceLine y={4600} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "MIN 4600", fill: "#ef4444", fontSize: 9 }} />
            <Line
              type="monotone"
              dataKey="rpm"
              name="RPM"
              stroke="#38bdf8"
              strokeWidth={2}
              dot={<AnomalyDot />}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 2. Cylinder Head Temperature (CHT) */}
      <ChartCard
        title="Cylinder Head Temp"
        unit="°C"
        currentVal={latest.cht.toFixed(1)}
        nominalVal="130 ±5 °C"
        statusColor={latest.cht > 160 ? "text-red-400" : latest.cht > 145 ? "text-amber-400" : "text-orange-400"}
      >
        <ResponsiveContainer width="100%" height="100%" minHeight={140}>
          <LineChart data={safeData}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
            <XAxis dataKey="index" hide />
            <YAxis domain={[110, 220]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip content={renderTooltip} />
            <ReferenceLine y={130} stroke="#38bdf8" strokeDasharray="2 2" strokeOpacity={0.6} />
            <ReferenceLine y={160} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: "WARN 160°", fill: "#f59e0b", fontSize: 9 }} />
            <ReferenceLine y={180} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "CRIT 180°", fill: "#ef4444", fontSize: 9 }} />
            <Line
              type="monotone"
              dataKey="cht"
              name="CHT"
              stroke="#fb923c"
              strokeWidth={2}
              dot={<AnomalyDot />}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. Exhaust Gas Temperature (EGT) */}
      <ChartCard
        title="Exhaust Gas Temp"
        unit="°C"
        currentVal={latest.egt.toFixed(1)}
        nominalVal="720 ±15 °C"
        statusColor={latest.egt > 820 ? "text-red-400" : "text-amber-400"}
      >
        <ResponsiveContainer width="100%" height="100%" minHeight={140}>
          <LineChart data={safeData}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
            <XAxis dataKey="index" hide />
            <YAxis domain={[550, 900]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip content={renderTooltip} />
            <ReferenceLine y={720} stroke="#38bdf8" strokeDasharray="2 2" strokeOpacity={0.6} />
            <ReferenceLine y={850} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "LIMIT 850°", fill: "#ef4444", fontSize: 9 }} />
            <Line
              type="monotone"
              dataKey="egt"
              name="EGT"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={<AnomalyDot />}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Oil Pressure */}
      <ChartCard
        title="Oil Pressure"
        unit="psi"
        currentVal={latest.oil_pressure.toFixed(1)}
        nominalVal="50 ±4 psi"
        statusColor={latest.oil_pressure < 30 ? "text-red-400" : "text-emerald-400"}
      >
        <ResponsiveContainer width="100%" height="100%" minHeight={140}>
          <LineChart data={safeData}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
            <XAxis dataKey="index" hide />
            <YAxis domain={[15, 75]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip content={renderTooltip} />
            <ReferenceLine y={50} stroke="#38bdf8" strokeDasharray="2 2" strokeOpacity={0.6} />
            <ReferenceLine y={30} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "MIN 30", fill: "#ef4444", fontSize: 9 }} />
            <Line
              type="monotone"
              dataKey="oil_pressure"
              name="Oil PSI"
              stroke="#10b981"
              strokeWidth={2}
              dot={<AnomalyDot />}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 5. Engine Vibration */}
      <ChartCard
        title="Vibration FFT"
        unit="g"
        currentVal={latest.vibration.toFixed(2)}
        nominalVal="0.30 ±0.05 g"
        statusColor={latest.vibration > 0.8 ? "text-red-400" : "text-violet-400"}
      >
        <ResponsiveContainer width="100%" height="100%" minHeight={140}>
          <LineChart data={safeData}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
            <XAxis dataKey="index" hide />
            <YAxis domain={[0.1, 1.6]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip content={renderTooltip} />
            <ReferenceLine y={0.3} stroke="#38bdf8" strokeDasharray="2 2" strokeOpacity={0.6} />
            <ReferenceLine y={0.8} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "TRIP 0.8g", fill: "#ef4444", fontSize: 9 }} />
            <Line
              type="monotone"
              dataKey="vibration"
              name="Vibration"
              stroke="#a855f7"
              strokeWidth={2}
              dot={<AnomalyDot />}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 6. Digital Twin Health Score Trend */}
      <ChartCard
        title="Digital Twin Health Trend"
        unit="%"
        currentVal={latest.health_score.toFixed(1)}
        nominalVal="100% nominal"
        statusColor={latest.health_score < 50 ? "text-red-400" : latest.health_score < 75 ? "text-amber-400" : "text-cyan-400"}
      >
        <ResponsiveContainer width="100%" height="100%" minHeight={140}>
          <LineChart data={safeData}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" opacity={0.6} />
            <XAxis dataKey="index" hide />
            <YAxis domain={[0, 105]} stroke="#64748b" tick={{ fontSize: 10 }} />
            <Tooltip content={renderTooltip} />
            <ReferenceLine y={75} stroke="#10b981" strokeDasharray="2 2" strokeOpacity={0.6} label={{ value: "NOMINAL", fill: "#10b981", fontSize: 9 }} />
            <ReferenceLine y={50} stroke="#f59e0b" strokeDasharray="2 2" strokeOpacity={0.6} label={{ value: "WARN", fill: "#f59e0b", fontSize: 9 }} />
            <ReferenceLine y={30} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "CRIT", fill: "#ef4444", fontSize: 9 }} />
            <Line
              type="monotone"
              dataKey="health_score"
              name="Health %"
              stroke="#06b6d4"
              strokeWidth={2}
              dot={<AnomalyDot />}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  )
}
