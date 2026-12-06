import { NextRequest, NextResponse } from "next/server"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"

const VALID_COMMANDS = [
  "RESET",
  "TRIGGER_COOLING_FAILURE",
  "TRIGGER_OIL_PRESSURE_LOSS",
  "TRIGGER_BEARING_WEAR",
  "TRIGGER_FUEL_STARVATION",
  "TRIGGER_SENSOR_DRIFT",
  "TRIGGER_IGNITION_MISFIRE",
  "COOLING_FAILURE",
  "OIL_PRESSURE_LOSS",
  "BEARING_WEAR",
  "FUEL_STARVATION",
  "SENSOR_DRIFT",
  "IGNITION_MISFIRE",
]

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { command, severity } = body

    const cleanCommand = (command || "").toString().trim().toUpperCase()
    const validSeverity = Math.max(0.1, Math.min(1.0, parseFloat(severity) || 1.0))

    if (!VALID_COMMANDS.includes(cleanCommand)) {
      return NextResponse.json(
        { success: false, error: `Invalid command: ${command}` },
        { status: 400 }
      )
    }

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from("system_commands")
        .insert({
          command: cleanCommand,
          severity: validSeverity,
          processed: false,
        })
        .select()

      if (error) {
        console.error("[Command API] Supabase insert error:", error)
        return NextResponse.json({ success: false, error: error.message }, { status: 500 })
      }

      return NextResponse.json({ success: true, command: cleanCommand, severity: validSeverity, data })
    }

    // In local standalone mode without Supabase connection
    return NextResponse.json({
      success: true,
      mode: "local-broadcast",
      command: cleanCommand,
      severity: validSeverity,
    })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
