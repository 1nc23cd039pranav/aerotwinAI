import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-aerotwin.supabase.co"
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"

export const isSupabaseConfigured = () => {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== undefined &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY !== undefined &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder") &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("your-project")
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

export interface EngineTelemetryRow {
  id?: number
  session_id: string
  created_at?: string
  rpm: number
  egt: number
  cht: number
  oil_pressure: number
  vibration: number
  health_score: number
  rul_hours: number
  reliability_score?: number
  is_anomaly: boolean
  active_fault: string
  fault_severity: number
  mission_status?: string
  top_reasons?: Array<{ reason: string; pct: number }>
  suggestion?: string
}

export interface FaultEventRow {
  id?: number
  session_id: string
  fault: string
  severity: number
  injected_at: string
  detected_at?: string | null
  detection_time_s?: number | null
}

export interface SystemCommandRow {
  id?: number
  created_at?: string
  command: string
  severity: number
  processed: boolean
}
