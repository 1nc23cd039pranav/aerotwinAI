"use client"

import React, { useState, useEffect, useRef, useCallback } from "react"
import { supabase, isSupabaseConfigured, EngineTelemetryRow, FaultEventRow } from "@/lib/supabase"
import { MetricsTopRow } from "@/components/MetricsTopRow"
import { TelemetryCharts, TelemetryPoint } from "@/components/TelemetryCharts"
import { FaultInjectionPanel } from "@/components/FaultInjectionPanel"
import { ExplainableAlertCard } from "@/components/ExplainableAlertCard"
import { TimelineReplay } from "@/components/TimelineReplay"
import { CopilotPanel } from "@/components/CopilotPanel"
import { SidebarNav, DashboardTab } from "@/components/SidebarNav"
import { TopNavHUD } from "@/components/TopNavHUD"
import { TelemetryView } from "@/components/views/TelemetryView"
import { DiagnosticsView } from "@/components/views/DiagnosticsView"
import { MaintenanceView } from "@/components/views/MaintenanceView"
import { HistoricalView } from "@/components/views/HistoricalView"
import { EmulationView } from "@/components/views/EmulationView"
import { Layers } from "lucide-react"

export default function AeroTwinDashboard() {
  // Navigation View State
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview")
  const [sessionId, setSessionId] = useState<string>("uav-twin-session")

  // Telemetry buffer: max 120 points (60 seconds at 500 ms)
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>([])
  const [replayIndex, setReplayIndex] = useState<number | null>(null)
  const [isPlayingReplay, setIsPlayingReplay] = useState(false)
  const [activeFault, setActiveFault] = useState<string>("NONE")
  const [faultSeverity, setFaultSeverity] = useState<number>(1.0)
  const [connectionStatus, setConnectionStatus] = useState<"LIVE" | "RECONNECTING" | "DEMO">("DEMO")
  const [isSubmittingCommand, setIsSubmittingCommand] = useState(false)

  // Explainable AI & Mission States
  const [reliabilityScore, setReliabilityScore] = useState<number>(100.0)
  const [missionStatus, setMissionStatus] = useState<string>("CONTINUE")
  const [topReasons, setTopReasons] = useState<Array<{ reason: string; pct: number }>>([])
  const [suggestion, setSuggestion] = useState<string>("")

  // Hardware-in-the-Loop Latency tracking
  const [detectionTimeSeconds, setDetectionTimeSeconds] = useState<number | null>(null)
  const [isFaultInjected, setIsFaultInjected] = useState(false)
  const faultInjectionTimestampRef = useRef<number | null>(null)

  // Copilot State
  const [copilotResponse, setCopilotResponse] = useState<string>("")
  const [isCopilotLoading, setIsCopilotLoading] = useState(false)
  const [lastCopilotTrigger, setLastCopilotTrigger] = useState<string>("")
  const [activeEngine, setActiveEngine] = useState<string>("Google Gemini")
  const copilotSectionRef = useRef<HTMLDivElement>(null)

  // Cooldown & Cache (30s cooldown and cache per active_fault)
  const lastTriggerTimeRef = useRef<number>(0)
  const cachedFaultResponsesRef = useRef<Record<string, string>>({})
  const activeFaultRef = useRef<string>("NONE")

  // Stable references for high-frequency (2Hz) telemetry to prevent render-storms
  const latestPointRef = useRef<any>({
    rpm: 5200,
    egt: 720,
    cht: 130,
    oil_pressure: 50,
    vibration: 0.3,
    health_score: 100,
    rul_hours: 500,
  })
  const reliabilityScoreRef = useRef<number>(100.0)
  const missionStatusRef = useRef<string>("CONTINUE")
  const topReasonsRef = useRef<Array<{ reason: string; pct: number }>>([])
  const detectionTimeRef = useRef<number | null>(null)

  // Local fallback simulation states
  const localSimTimeRef = useRef<number>(0)
  const localHealthEmaRef = useRef<number>(100.0)
  const localRulEmaRef = useRef<number>(500.0)
  const localAnomalyCountRef = useRef<number>(0)
  const localFaultRef = useRef<string>("NONE")
  const localFaultStartRef = useRef<number>(0)
  const localSeverityRef = useRef<number>(1.0)
  const localRecentAnomaliesRef = useRef<number[]>([])

  // Trigger Copilot API with Google Gemini or Groq
  const queryCopilot = useCallback(
    async (overrideFault?: string, userQuery?: string, providerPref: "gemini" | "groq" = "gemini") => {
      const targetFault = overrideFault || activeFaultRef.current
      const now = Date.now()

      if (!userQuery) {
        if (cachedFaultResponsesRef.current[targetFault]) {
          setCopilotResponse(cachedFaultResponsesRef.current[targetFault])
          setLastCopilotTrigger(`Cached FMECA (${targetFault})`)
          return
        }

        if (now - lastTriggerTimeRef.current < 30000) {
          return // Cooldown
        }
      }

      setIsCopilotLoading(true)
      try {
        const latestPoint = latestPointRef.current || {
          rpm: 5200,
          egt: 720,
          cht: 130,
          oil_pressure: 50,
          vibration: 0.3,
          health_score: 100,
          rul_hours: 500,
        }

        const res = await fetch("/api/copilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cht: latestPoint.cht,
            egt: latestPoint.egt,
            rpm: latestPoint.rpm,
            oil_pressure: latestPoint.oil_pressure,
            vibration: latestPoint.vibration,
            active_fault: targetFault,
            health_score: latestPoint.health_score,
            reliability_score: reliabilityScoreRef.current,
            mission_status: missionStatusRef.current,
            top_reasons: topReasonsRef.current,
            user_query: userQuery,
            provider_preference: providerPref,
          }),
        })

        const data = await res.json()
        if (data.markdown) {
          setCopilotResponse(data.markdown)
          setActiveEngine(data.provider || "Google Gemini")
          lastTriggerTimeRef.current = now
          if (targetFault !== "NONE") {
            cachedFaultResponsesRef.current[targetFault] = data.markdown
          }
          setLastCopilotTrigger(userQuery ? "Manual Query Answered" : `Auto-Dispatched on Anomaly (${targetFault})`)
        }
      } catch (err) {
        console.error("Copilot fetch error:", err)
      } finally {
        setIsCopilotLoading(false)
      }
    },
    []
  )

  // Ingest incoming telemetry frame
  const ingestTelemetry = useCallback(
    (row: EngineTelemetryRow) => {
      const now = new Date()
      const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now
        .getMinutes()
        .toString()
        .padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}.${Math.floor(
        now.getMilliseconds() / 100
      )}`

      activeFaultRef.current = row.active_fault || "NONE"
      setActiveFault(row.active_fault || "NONE")
      setFaultSeverity(row.fault_severity || 1.0)
      if (row.session_id) setSessionId(row.session_id)

      if (row.reliability_score !== undefined) {
        reliabilityScoreRef.current = row.reliability_score
        setReliabilityScore(row.reliability_score)
      }
      if (row.mission_status) {
        missionStatusRef.current = row.mission_status
        setMissionStatus(row.mission_status)
      }
      if (row.top_reasons) {
        topReasonsRef.current = row.top_reasons
        setTopReasons(row.top_reasons)
      }
      if (row.suggestion) setSuggestion(row.suggestion)

      // Anomaly detection latency check
      if (row.is_anomaly && faultInjectionTimestampRef.current !== null && detectionTimeRef.current === null) {
        const latency = (Date.now() - faultInjectionTimestampRef.current) / 1000
        detectionTimeRef.current = latency
        setDetectionTimeSeconds(latency)
      }

      const pointData = {
        rpm: row.rpm,
        egt: row.egt,
        cht: row.cht,
        oil_pressure: row.oil_pressure,
        vibration: row.vibration,
        health_score: row.health_score,
        rul_hours: row.rul_hours,
      }
      latestPointRef.current = pointData

      setTelemetryHistory((prev) => {
        const nextIndex = prev.length > 0 ? prev[prev.length - 1].index + 1 : 1
        const newPoint: TelemetryPoint = {
          index: nextIndex,
          timeStr,
          rpm: row.rpm,
          egt: row.egt,
          cht: row.cht,
          oil_pressure: row.oil_pressure,
          vibration: row.vibration,
          health_score: row.health_score,
          rul_hours: row.rul_hours,
          is_anomaly: row.is_anomaly,
          active_fault: row.active_fault || "NONE",
        }

        const updated = [...prev, newPoint]
        if (updated.length > 120) {
          return updated.slice(updated.length - 120)
        }
        return updated
      })

      // Auto-trigger Copilot on anomaly
      if (row.is_anomaly && row.active_fault !== "NONE") {
        queryCopilot(row.active_fault)
      }
    },
    [queryCopilot]
  )

  // 0. Initial Historical Telemetry Hydration (Load recent 60 frames immediately on mount)
  useEffect(() => {
    let isCancelled = false

    async function loadInitialData() {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabase
            .from("engine_telemetry")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(60)

          if (!isCancelled && data && data.length > 0) {
            const chronological = [...data].reverse()
            const initialPoints: TelemetryPoint[] = chronological.map((row, idx) => {
              const d = new Date(row.created_at)
              const timeStr = `${d.getHours().toString().padStart(2, "0")}:${d
                .getMinutes()
                .toString()
                .padStart(2, "0")}:${d.getSeconds().toString().padStart(2, "0")}`
              return {
                index: idx + 1,
                timeStr,
                rpm: Number(row.rpm ?? 5200),
                egt: Number(row.egt ?? 720),
                cht: Number(row.cht ?? 130),
                oil_pressure: Number(row.oil_pressure ?? 50),
                vibration: Number(row.vibration ?? 0.3),
                health_score: Number(row.health_score ?? 100),
                rul_hours: Number(row.rul_hours ?? 500),
                is_anomaly: Boolean(row.is_anomaly),
                active_fault: row.active_fault || "NONE",
              }
            })

            setTelemetryHistory(initialPoints)

            const lastRow = chronological[chronological.length - 1]
            if (lastRow) {
              latestPointRef.current = {
                rpm: lastRow.rpm,
                egt: lastRow.egt,
                cht: lastRow.cht,
                oil_pressure: lastRow.oil_pressure,
                vibration: lastRow.vibration,
                health_score: lastRow.health_score,
                rul_hours: lastRow.rul_hours,
              }
              if (lastRow.active_fault) {
                setActiveFault(lastRow.active_fault)
                activeFaultRef.current = lastRow.active_fault
              }
              if (lastRow.fault_severity !== undefined) setFaultSeverity(lastRow.fault_severity)
              if (lastRow.reliability_score !== undefined) {
                reliabilityScoreRef.current = lastRow.reliability_score
                setReliabilityScore(lastRow.reliability_score)
              }
              if (lastRow.mission_status) {
                missionStatusRef.current = lastRow.mission_status
                setMissionStatus(lastRow.mission_status)
              }
              if (lastRow.top_reasons) {
                topReasonsRef.current = lastRow.top_reasons
                setTopReasons(lastRow.top_reasons)
              }
              if (lastRow.suggestion) setSuggestion(lastRow.suggestion)
              if (lastRow.session_id) setSessionId(lastRow.session_id)
            }
            return
          }
        } catch (err) {
          console.warn("Initial telemetry fetch error:", err)
        }
      }

      // Standalone / Offline Seed: Ensure charts & cards NEVER render empty
      if (!isCancelled) {
        const now = Date.now()
        const seedPoints: TelemetryPoint[] = Array.from({ length: 40 }, (_, i) => {
          const t = now - (40 - i) * 500
          const d = new Date(t)
          const timeStr = `${d.getHours().toString().padStart(2, "0")}:${d
            .getMinutes()
            .toString()
            .padStart(2, "0")}:${d.getSeconds().toString().padStart(2, "0")}`
          const jitter = Math.sin(i * 0.3) * 15
          return {
            index: i + 1,
            timeStr,
            rpm: Math.round(5200 + jitter),
            egt: Math.round((720 + jitter * 0.4) * 10) / 10,
            cht: Math.round((130 + jitter * 0.1) * 10) / 10,
            oil_pressure: Math.round((50 + jitter * 0.02) * 10) / 10,
            vibration: Math.round((0.3 + Math.sin(i * 0.5) * 0.02) * 1000) / 1000,
            health_score: 100.0,
            rul_hours: 500.0,
            is_anomaly: false,
            active_fault: "NONE",
          }
        })
        setTelemetryHistory(seedPoints)
      }
    }

    loadInitialData()

    return () => {
      isCancelled = true
    }
  }, [])

  // 1. Supabase Realtime Channels
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setConnectionStatus("DEMO")
      return
    }

    setConnectionStatus("RECONNECTING")

    // Telemetry channel
    const telemChannel = supabase
      .channel("engine_telemetry_live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "engine_telemetry" },
        (payload) => {
          setConnectionStatus("LIVE")
          ingestTelemetry(payload.new as EngineTelemetryRow)
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setConnectionStatus("LIVE")
      })

    // Fault events channel
    const eventChannel = supabase
      .channel("fault_events_live")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "fault_events" },
        (payload) => {
          const fe = payload.new as FaultEventRow
          if (fe.detection_time_s !== null && fe.detection_time_s !== undefined) {
            setDetectionTimeSeconds(fe.detection_time_s)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(telemChannel)
      supabase.removeChannel(eventChannel)
    }
  }, [ingestTelemetry])

  // 2. Seamless Local Physics Simulation (Demo / Standalone Mode)
  useEffect(() => {
    const timer = setInterval(() => {
      localSimTimeRef.current += 0.5
      const t = localSimTimeRef.current
      const fault = localFaultRef.current
      const sev = localSeverityRef.current

      let ramp = 0.0
      if (fault !== "NONE") {
        const elapsed = t - localFaultStartRef.current
        const rampDur = fault === "SENSOR_DRIFT" ? 120.0 : fault === "IGNITION_MISFIRE" ? 5.0 : 10.0
        ramp = Math.min(1.0, Math.max(0.0, elapsed / rampDur)) * sev
      }

      // Physics model coupling
      const flightProfile = 140 * Math.sin((2 * Math.PI * t) / 320) + 60 * Math.sin((2 * Math.PI * t) / 110)
      let rpmBase = 5200 + flightProfile + (Math.random() - 0.5) * 50
      if (fault === "FUEL_STARVATION") {
        rpmBase -= ramp * (260 + Math.abs(Math.sin(t * 4)) * 300)
      } else if (fault === "IGNITION_MISFIRE" && Math.random() < 0.3) {
        rpmBase -= ramp * 150
      }
      const rpm = Math.max(3000, Math.min(6200, rpmBase))
      const rpmDev = rpm - 5200

      // CHT and EGT
      let cht = 130 + (rpmDev / 80) * 3.5 + (Math.random() - 0.5) * 2.0
      let egt = 720 + (rpmDev / 80) * 10.0 + (Math.random() - 0.5) * 5.0
      if (fault === "COOLING_FAILURE") {
        cht += ramp * 60
        egt += ramp * 40
      } else if (fault === "FUEL_STARVATION") {
        egt += ramp * (50 + (Math.random() > 0.5 ? 30 : 0))
      } else if (fault === "SENSOR_DRIFT") {
        egt += ramp * Math.min(50, (t - localFaultStartRef.current) * 0.4)
      } else if (fault === "IGNITION_MISFIRE") {
        egt += -ramp * 30 + (Math.random() < 0.15 ? ramp * 60 : 0)
        cht -= ramp * 5
      }

      // Oil Pressure
      let oil = 50 + (rpmDev / 200) * 0.8 - 0.12 * (cht - 130) + (Math.random() - 0.5) * 0.8
      if (fault === "OIL_PRESSURE_LOSS") oil -= ramp * 25
      if (fault === "BEARING_WEAR") oil -= ramp * 3.0
      oil = Math.max(8, oil)

      // Vibration
      let vib = 0.3 + 0.00015 * Math.abs(rpmDev) + (Math.random() - 0.5) * 0.02
      if (fault === "OIL_PRESSURE_LOSS") vib += ramp * 0.2
      if (fault === "BEARING_WEAR") vib += ramp * 0.6
      if (fault === "FUEL_STARVATION") vib += ramp * 0.25
      if (fault === "IGNITION_MISFIRE") vib += ramp * 0.25
      vib = Math.max(0.1, vib)

      // Health Score
      let rawHealth = 100
      if (fault === "COOLING_FAILURE") rawHealth = 100 - ramp * 65
      else if (fault === "OIL_PRESSURE_LOSS") rawHealth = 100 - ramp * 75
      else if (fault === "BEARING_WEAR") rawHealth = 100 - ramp * 55
      else if (fault === "FUEL_STARVATION") rawHealth = 100 - ramp * 60
      else if (fault === "SENSOR_DRIFT") rawHealth = 100 - ramp * 35
      else if (fault === "IGNITION_MISFIRE") rawHealth = 100 - ramp * 50

      rawHealth += (Math.random() - 0.5) * 2
      localHealthEmaRef.current = 0.15 * rawHealth + 0.85 * localHealthEmaRef.current
      const healthScore = Math.max(0, Math.min(100, localHealthEmaRef.current))

      // Debounce Anomaly (3 frames)
      if (healthScore < 60 || fault !== "NONE") {
        localAnomalyCountRef.current++
      } else {
        localAnomalyCountRef.current = Math.max(0, localAnomalyCountRef.current - 1)
      }
      const isAnomaly = localAnomalyCountRef.current >= 3

      // RUL (hours)
      const targetRul = (healthScore / 100) * 500
      localRulEmaRef.current = 0.1 * targetRul + 0.9 * localRulEmaRef.current
      const rulHours = Math.max(0, Math.min(500, localRulEmaRef.current))

      // Mission Reliability (0-100%)
      localRecentAnomaliesRef.current.push(isAnomaly ? 1 : 0)
      if (localRecentAnomaliesRef.current.length > 120) localRecentAnomaliesRef.current.shift()
      const stability = 1.0 - (localRecentAnomaliesRef.current.reduce((a, b) => a + b, 0) / Math.max(1, localRecentAnomaliesRef.current.length))
      const rulMargin = Math.min(1.0, rulHours / 30.0)
      let rawRel = 100.0 * ((0.5 * (healthScore / 100)) + (0.3 * rulMargin) + (0.2 * stability))
      if (isAnomaly || fault !== "NONE") rawRel = Math.min(60.0, rawRel)
      const relScore = Math.max(0, Math.min(100, rawRel))

      const mStatus = relScore >= 70 ? "CONTINUE" : relScore >= 40 ? "CAUTION" : "ABORT_RTB"

      // Explainability Top Reasons
      let reasons = [{ reason: "Nominal Baseline", pct: 100 }]
      let sug = "Maintain standard surveillance orbit"

      if (fault === "COOLING_FAILURE") {
        reasons = [{ reason: "CHT Rise", pct: 64 }, { reason: "EGT Rise", pct: 28 }, { reason: "Oil Pressure Drop", pct: 8 }]
        sug = "Throttle back to endurance RPM, increase airflow, check radiator core"
      } else if (fault === "OIL_PRESSURE_LOSS") {
        reasons = [{ reason: "Oil Pressure Drop", pct: 72 }, { reason: "Vibration Rise", pct: 22 }, { reason: "EGT Drop", pct: 6 }]
        sug = "Check for oil line leak, oil pump depressurization or filter bypass"
      } else if (fault === "BEARING_WEAR") {
        reasons = [{ reason: "Vibration Rise", pct: 68 }, { reason: "Oil Pressure Drop", pct: 22 }, { reason: "RPM Instability", pct: 10 }]
        sug = "Inspect propeller balance, gearbox damper and journal bearings"
      } else if (fault === "FUEL_STARVATION") {
        reasons = [{ reason: "RPM Instability", pct: 54 }, { reason: "EGT Rise", pct: 36 }, { reason: "Vibration Rise", pct: 10 }]
        sug = "Activate backup electric fuel pump and inspect fuel filter"
      } else if (fault === "SENSOR_DRIFT") {
        reasons = [{ reason: "EGT Sensor Inconsistency", pct: 82 }, { reason: "EGT Rise", pct: 18 }, { reason: "CHT Rise", pct: 0 }]
        sug = "Verify thermocouple lead continuity, ground shunt or calibration drift"
      } else if (fault === "IGNITION_MISFIRE") {
        reasons = [{ reason: "RPM Instability", pct: 48 }, { reason: "Vibration Rise", pct: 32 }, { reason: "EGT Drop", pct: 20 }]
        sug = "Isolate CDI ignition channel and inspect spark plugs & high-tension leads"
      }

      if (!isSupabaseConfigured() || connectionStatus === "DEMO") {
        ingestTelemetry({
          session_id: "demo-v2-session",
          rpm,
          egt,
          cht,
          oil_pressure: oil,
          vibration: vib,
          health_score: healthScore,
          rul_hours: rulHours,
          reliability_score: relScore,
          is_anomaly: isAnomaly,
          active_fault: fault,
          fault_severity: sev,
          mission_status: mStatus,
          top_reasons: reasons,
          suggestion: sug,
        })
      }
    }, 500)

    return () => clearInterval(timer)
  }, [connectionStatus, ingestTelemetry])

  // Replay playback loop
  useEffect(() => {
    if (!isPlayingReplay || replayIndex === null) return
    const interval = setInterval(() => {
      setReplayIndex((prev) => {
        if (prev === null) return null
        if (prev >= telemetryHistory.length - 1) {
          setIsPlayingReplay(false)
          return prev
        }
        return prev + 1
      })
    }, 500)
    return () => clearInterval(interval)
  }, [isPlayingReplay, replayIndex, telemetryHistory.length])

  // Handle Fault Injection
  const handleInjectFault = async (faultName: string, severity: number) => {
    setIsSubmittingCommand(true)
    setIsFaultInjected(true)
    setDetectionTimeSeconds(null)
    detectionTimeRef.current = null
    faultInjectionTimestampRef.current = Date.now()

    localFaultRef.current = faultName
    localFaultStartRef.current = localSimTimeRef.current
    localSeverityRef.current = severity
    setActiveFault(faultName)
    setFaultSeverity(severity)

    try {
      await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: `TRIGGER_${faultName}`, severity }),
      })
    } catch (e) {
      console.warn("Command dispatch fallback:", e)
    } finally {
      setIsSubmittingCommand(false)
    }
  }

  // Handle Reset
  const handleReset = async () => {
    setIsSubmittingCommand(true)
    setIsFaultInjected(false)
    setDetectionTimeSeconds(null)
    detectionTimeRef.current = null
    faultInjectionTimestampRef.current = null

    localFaultRef.current = "NONE"
    localFaultStartRef.current = 0
    localAnomalyCountRef.current = 0
    setActiveFault("NONE")
    setFaultSeverity(0)

    try {
      await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "RESET", severity: 0 }),
      })
      queryCopilot("NONE")
    } catch (e) {
      console.warn("Reset fallback:", e)
    } finally {
      setIsSubmittingCommand(false)
    }
  }

  const isReplayMode = replayIndex !== null
  const currentTelemetry = isReplayMode
    ? telemetryHistory[replayIndex] || telemetryHistory[telemetryHistory.length - 1]
    : telemetryHistory[telemetryHistory.length - 1] || {
        rpm: 5200,
        egt: 720,
        cht: 130,
        oil_pressure: 50,
        vibration: 0.3,
        health_score: 100,
        rul_hours: 500,
        is_anomaly: false,
        active_fault: "NONE",
      }

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex aerospace-grid-bg w-full overflow-x-hidden">
      {/* 1. Left Mission Sidebar Navigation */}
      <SidebarNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        connectionStatus={connectionStatus}
        isAnomaly={currentTelemetry.is_anomaly}
        activeFault={activeFault}
        sessionId={sessionId}
      />

      {/* 2. Main Mission Control Workstation Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Mission HUD Navigation Bar */}
        <TopNavHUD
          missionStatus={missionStatus}
          activeFault={activeFault}
          isAnomaly={currentTelemetry.is_anomaly}
          connectionStatus={connectionStatus}
          activeEngine={activeEngine}
          onResetAll={handleReset}
          onEmergencySOP={() => {
            setActiveTab("overview")
            copilotSectionRef.current?.scrollIntoView({ behavior: "smooth" })
            queryCopilot(activeFault, "Execute immediate FMECA Emergency SOP for active propulsion anomaly")
          }}
          isSubmitting={isSubmittingCommand}
        />

        {/* View Switcher Container */}
        <main className="p-4 sm:p-6 flex-1 flex flex-col max-w-[1800px] w-full mx-auto">
          {activeTab === "overview" && (
            <div className="space-y-4 flex-1 flex flex-col w-full">
              {/* Executive Top 4 KPI Cards */}
              <MetricsTopRow
                healthScore={currentTelemetry.health_score}
                rulHours={currentTelemetry.rul_hours}
                reliabilityScore={reliabilityScore}
                missionStatus={missionStatus}
                activeFault={activeFault}
                faultSeverity={faultSeverity}
                isAnomaly={currentTelemetry.is_anomaly}
                connectionStatus={connectionStatus}
              />

              {/* Full-Width Explainable Alert Card (spans screen on anomaly) */}
              <ExplainableAlertCard
                isAnomaly={currentTelemetry.is_anomaly}
                activeFault={activeFault}
                topReasons={topReasons}
                suggestion={suggestion}
                onOpenCopilot={() => {
                  copilotSectionRef.current?.scrollIntoView({ behavior: "smooth" })
                  queryCopilot(activeFault, "Provide deep Explainable AI root-cause analysis and mission recommendation")
                }}
              />

              {/* Cockpit Split Layout: Left Telemetry & Replay, Right Operations & AI */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-1 items-start w-full">
                {/* LEFT: Primary Flight Telemetry (8 cols on xl screens) */}
                <section className="xl:col-span-8 flex flex-col gap-3 min-w-0 w-full">
                  <TimelineReplay
                    points={telemetryHistory}
                    replayIndex={replayIndex}
                    onScrub={(idx) => setReplayIndex(idx)}
                    onReturnToLive={() => {
                      setReplayIndex(null)
                      setIsPlayingReplay(false)
                    }}
                    isPlaying={isPlayingReplay}
                    onTogglePlay={() => setIsPlayingReplay(!isPlayingReplay)}
                  />

                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2 font-mono">
                      <Layers className="w-4 h-4 text-cyan-400" />
                      <span>Synchronized Sensor Telemetry & Anomaly Tracking</span>
                    </h2>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Rotax 914 Flight Envelope • Red Marker = Debounced Anomaly
                    </span>
                  </div>
                  <TelemetryCharts data={telemetryHistory} isReplay={isReplayMode} />
                </section>

                {/* RIGHT: Operations Console & AI Copilot (4 cols on xl screens) */}
                <section className="xl:col-span-4 flex flex-col gap-3 min-w-0 w-full">
                  <FaultInjectionPanel
                    activeFault={activeFault}
                    detectionTimeSeconds={detectionTimeSeconds}
                    isFaultInjected={isFaultInjected}
                    onInject={handleInjectFault}
                    onReset={handleReset}
                    isSubmitting={isSubmittingCommand}
                  />

                  <div ref={copilotSectionRef} className="flex-1 flex flex-col min-h-0">
                    <CopilotPanel
                      responseMarkdown={copilotResponse}
                      isLoading={isCopilotLoading}
                      activeFault={activeFault}
                      onAskCopilot={(query, provider) => queryCopilot(activeFault, query, provider)}
                      lastTriggerReason={lastCopilotTrigger}
                      activeEngine={activeEngine}
                    />
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === "telemetry" && (
            <TelemetryView data={telemetryHistory} />
          )}

          {activeTab === "diagnostics" && (
            <DiagnosticsView
              activeFault={activeFault}
              isAnomaly={currentTelemetry.is_anomaly}
              topReasons={topReasons}
              suggestion={suggestion}
              copilotResponse={copilotResponse}
              isCopilotLoading={isCopilotLoading}
              onAskCopilot={(query, provider) => queryCopilot(activeFault, query, provider)}
              lastTriggerReason={lastCopilotTrigger}
              activeEngine={activeEngine}
            />
          )}

          {activeTab === "maintenance" && (
            <MaintenanceView
              healthScore={currentTelemetry.health_score}
              rulHours={currentTelemetry.rul_hours}
              activeFault={activeFault}
              missionStatus={missionStatus}
            />
          )}

          {activeTab === "historical" && (
            <HistoricalView
              telemetryHistory={telemetryHistory}
              replayIndex={replayIndex}
              setReplayIndex={setReplayIndex}
              isPlayingReplay={isPlayingReplay}
              setIsPlayingReplay={setIsPlayingReplay}
            />
          )}

          {activeTab === "emulation" && (
            <EmulationView
              activeFault={activeFault}
              faultSeverity={faultSeverity}
              detectionTimeSeconds={detectionTimeSeconds}
              isFaultInjected={isFaultInjected}
              onInject={handleInjectFault}
              onReset={handleReset}
              isSubmitting={isSubmittingCommand}
            />
          )}
        </main>

        {/* Global Mission Control Footer */}
        <footer className="border-t border-slate-800/80 bg-[#050a17]/90 px-4 sm:px-6 py-2.5 mt-auto w-full">
          <div className="max-w-[1800px] w-full mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 font-mono gap-2">
            <div>
              AeroTwin AI v2 · Real-Time Digital Twin & Predictive Maintenance for MALE UAV Defence Propulsion
            </div>
            <div className="flex items-center space-x-3">
              <span className="text-cyan-400 font-semibold">Powered by Google Gemini & Groq</span>
              <span>·</span>
              <span className="text-slate-400">STANAG 4586 Compliant</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
