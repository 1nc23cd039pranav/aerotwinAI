"use client"

import React, { useState } from "react"
import { Bot, Send, ShieldCheck, Terminal, Sparkles, Cpu } from "lucide-react"

interface CopilotPanelProps {
  responseMarkdown: string
  isLoading: boolean
  activeFault: string
  onAskCopilot: (query: string, provider: "gemini" | "groq") => void
  lastTriggerReason: string
  activeEngine: string
}

export function CopilotPanel({
  responseMarkdown,
  isLoading,
  activeFault,
  onAskCopilot,
  lastTriggerReason,
  activeEngine,
}: CopilotPanelProps) {
  const [inputQuery, setInputQuery] = useState("")
  const [selectedProvider, setSelectedProvider] = useState<"gemini" | "groq">("gemini")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputQuery.trim() || isLoading) return
    onAskCopilot(inputQuery.trim(), selectedProvider)
    setInputQuery("")
  }

  const quickPrompts = [
    "What is the immediate emergency SOP?",
    "Explain sensor attribution root cause",
    "Should we abort the mission or return to base?",
    "Provide post-flight maintenance checklist",
  ]

  return (
    <div className="glass-panel rounded-xl p-3 flex flex-col justify-between h-full">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Header with Provider Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-800 gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center">
              <Bot className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h3 className="text-xs font-bold tracking-wide text-slate-100 uppercase font-mono">
                  AeroTwin AI Copilot
                </h3>
                <span className="flex items-center space-x-1 px-1.5 py-0.5 rounded text-[8px] font-mono bg-emerald-950/70 border border-emerald-500/40 text-emerald-400 font-semibold">
                  <ShieldCheck className="w-2.5 h-2.5 mr-0.5" />
                  FMECA
                </span>
              </div>
            </div>
          </div>

          {/* Model Selector Toggle */}
          <div className="flex items-center space-x-1 bg-slate-900 border border-slate-800 p-0.5 rounded-lg self-start sm:self-auto font-mono text-[9px]">
            <button
              onClick={() => setSelectedProvider("gemini")}
              className={`px-2 py-0.5 rounded transition ${
                selectedProvider === "gemini"
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Gemini
            </button>
            <button
              onClick={() => setSelectedProvider("groq")}
              className={`px-2 py-0.5 rounded transition ${
                selectedProvider === "groq"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Groq Llama
            </button>
          </div>
        </div>

        {/* Engine status indicator */}
        <div className="flex items-center justify-between text-[9px] text-slate-500 font-mono mt-1 mb-1">
          <span className="flex items-center gap-1">
            <Cpu className="w-3 h-3 text-cyan-400" />
            <span>Engine: <strong className="text-slate-300">{activeEngine || "Google Gemini"}</strong></span>
          </span>
          {lastTriggerReason && <span className="truncate max-w-[160px]">{lastTriggerReason}</span>}
        </div>

        {/* Content Area */}
        <div className="my-1.5 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 font-mono text-xs flex-1 min-h-[140px] max-h-[240px] overflow-y-auto leading-relaxed">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-8 space-y-2.5">
              <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <div className="text-cyan-400 text-xs animate-pulse text-center">
                Evaluating FMECA matrices with {selectedProvider === "gemini" ? "Google Gemini" : "Groq"}...
              </div>
            </div>
          ) : responseMarkdown ? (
            <div className="space-y-2 text-slate-200 text-xs">
              <div className="prose prose-invert prose-xs max-w-none whitespace-pre-line">
                {responseMarkdown}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-slate-500 text-center">
              <Terminal className="w-6 h-6 mb-1 text-slate-600" />
              <p className="text-xs">No active anomaly triggered.</p>
              <p className="text-[9px] text-slate-600 mt-0.5 max-w-xs">
                Copilot auto-dispatches emergency SOP upon first debounced anomaly or manual query.
              </p>
            </div>
          )}
        </div>

        {/* Quick prompt pills */}
        <div className="flex flex-wrap gap-1 mb-1.5">
          {quickPrompts.map((q, idx) => (
            <button
              key={idx}
              onClick={() => onAskCopilot(q, selectedProvider)}
              disabled={isLoading}
              className="text-[9px] px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/30 text-slate-300 font-mono transition"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Manual Input Form */}
      <form onSubmit={handleSubmit} className="relative mt-1">
        <input
          type="text"
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          placeholder="Ask flight engineer copilot about telemetry or SOP..."
          disabled={isLoading}
          className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 pr-8 text-xs text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-cyan-400 transition"
        />
        <button
          type="submit"
          disabled={isLoading || !inputQuery.trim()}
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-30 transition"
        >
          <Send className="w-3 h-3" />
        </button>
      </form>
    </div>
  )
}
