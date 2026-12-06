"use client"

import React, { useState } from "react"
import {
  LayoutDashboard,
  Activity,
  Cpu,
  Wrench,
  History,
  TerminalSquare,
  Radio,
  ShieldCheck,
  Plane,
  AlertTriangle,
  Zap,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

export type DashboardTab =
  | "overview"
  | "telemetry"
  | "diagnostics"
  | "maintenance"
  | "historical"
  | "emulation"

interface SidebarNavProps {
  activeTab: DashboardTab
  setActiveTab: (tab: DashboardTab) => void
  connectionStatus: "LIVE" | "RECONNECTING" | "DEMO"
  isAnomaly: boolean
  activeFault: string
  sessionId: string
}

export function SidebarNav({
  activeTab,
  setActiveTab,
  connectionStatus,
  isAnomaly,
  activeFault,
  sessionId,
}: SidebarNavProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)

  const navItems: Array<{
    id: DashboardTab
    label: string
    sublabel: string
    icon: React.ComponentType<{ className?: string }>
    badge?: string
    badgeColor?: string
  }> = [
    {
      id: "overview",
      label: "Mission Cockpit",
      sublabel: "Executive HUD & Telemetry",
      icon: LayoutDashboard,
      badge: isAnomaly ? "ALERT" : undefined,
      badgeColor: "bg-red-500/20 text-red-300 border-red-500/40",
    },
    {
      id: "telemetry",
      label: "Sensors & Telemetry",
      sublabel: "6-DoF Propulsion Matrix",
      icon: Activity,
    },
    {
      id: "diagnostics",
      label: "AI Diagnostics",
      sublabel: "XAI Attribution & FMECA",
      icon: Cpu,
      badge: activeFault !== "NONE" ? activeFault : undefined,
      badgeColor: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    },
    {
      id: "maintenance",
      label: "Predictive Maint",
      sublabel: "RUL Prognostics & Wear",
      icon: Wrench,
    },
    {
      id: "historical",
      label: "Blackbox Analytics",
      sublabel: "Replay & Flight Logs",
      icon: History,
    },
    {
      id: "emulation",
      label: "HIL Emulation",
      sublabel: "Hardware-in-the-Loop Test",
      icon: TerminalSquare,
    },
  ]

  return (
    <aside
      className={`${
        isCollapsed ? "w-16" : "w-64"
      } transition-all duration-300 bg-[#050a17]/95 border-r border-slate-800/80 flex flex-col justify-between h-screen sticky top-0 z-40 select-none flex-shrink-0`}
    >
      {/* Top Identity Block */}
      <div>
        <div className={`p-3.5 border-b border-slate-800/80 flex items-center ${isCollapsed ? "justify-center" : "justify-between"}`}>
          {!isCollapsed && (
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/30">
                <Plane className="w-5 h-5 text-white transform -rotate-45" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="text-sm font-black font-mono tracking-wider text-white">
                    AEROTWIN<span className="text-cyan-400">.AI</span>
                  </span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 font-mono font-bold">
                    v2
                  </span>
                </div>
                <p className="text-[9px] text-slate-400 font-mono uppercase tracking-wider mt-0.5">
                  Defence Digital Twin
                </p>
              </div>
            </div>
          )}

          {isCollapsed && (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/30">
              <Plane className="w-5 h-5 text-white transform -rotate-45" />
            </div>
          )}

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-slate-900 transition"
            title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Callsign Box (when expanded) */}
        {!isCollapsed && (
          <div className="px-3 pt-3">
            <div className="bg-slate-900/70 border border-slate-800/80 rounded-lg p-2 font-mono text-[10px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>CALLSIGN:</span>
                <span className="text-cyan-300 font-bold">UAV-HERON-914</span>
              </div>
              <div className="flex items-center justify-between text-slate-400 mt-0.5">
                <span>ENGINE:</span>
                <span className="text-slate-200">Rotax 914 Turbo</span>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Items */}
        <div className="p-2 space-y-1 mt-2">
          {!isCollapsed && (
            <div className="px-2 py-1 text-[9px] font-mono uppercase font-bold tracking-wider text-slate-500">
              Operations Navigation
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  isCollapsed ? "justify-center px-2 py-3" : "justify-between px-3 py-2.5"
                } rounded-lg text-left transition-all ${
                  isActive
                    ? "bg-cyan-950/70 border border-cyan-500/50 text-cyan-200 shadow-md shadow-cyan-950/40"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? "text-cyan-400" : "text-slate-400"
                    }`}
                  />
                  {!isCollapsed && (
                    <div>
                      <div className="text-xs font-bold tracking-tight">
                        {item.label}
                      </div>
                      <div className="text-[9px] text-slate-500 font-mono">
                        {item.sublabel}
                      </div>
                    </div>
                  )}
                </div>

                {!isCollapsed && item.badge && (
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border animate-pulse ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Bottom Live Connection & System Status Footer */}
      <div className="p-2.5 border-t border-slate-800/80 space-y-2">
        {!isCollapsed ? (
          <>
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-2 font-mono text-[10px]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-400">TELEMETRY:</span>
                <span
                  className={`flex items-center gap-1.5 font-bold ${
                    connectionStatus === "LIVE"
                      ? "text-emerald-400"
                      : connectionStatus === "RECONNECTING"
                      ? "text-amber-400"
                      : "text-blue-400"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      connectionStatus === "LIVE"
                        ? "bg-emerald-400 animate-ping"
                        : "bg-amber-400"
                    }`}
                  />
                  {connectionStatus === "LIVE"
                    ? "2.0 Hz LIVE"
                    : connectionStatus === "RECONNECTING"
                    ? "SYNCING"
                    : "STANDALONE"}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-400 text-[9px]">
                <span>SESSION:</span>
                <span className="text-slate-300 truncate max-w-[110px]" title={sessionId}>
                  {sessionId ? `${sessionId.slice(0, 8)}...` : "active-twin"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between px-1 text-[9px] font-mono text-slate-500 uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-cyan-400" />
                <span>STANAG 4586</span>
              </span>
              <span className="text-slate-600">RESTRICTED</span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-1">
            <span
              className={`w-2 h-2 rounded-full ${
                connectionStatus === "LIVE"
                  ? "bg-emerald-400 animate-ping"
                  : "bg-amber-400"
              }`}
              title={connectionStatus}
            />
          </div>
        )}
      </div>
    </aside>
  )
}
