-- ==============================================================================
-- AeroTwin AI v2 — Supabase Database Schema
-- Digital Twin & Fault Prediction with Mission-Level Decision Support
-- ==============================================================================

-- 1. Create table: engine_telemetry
CREATE TABLE IF NOT EXISTS public.engine_telemetry (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    rpm DOUBLE PRECISION NOT NULL,
    egt DOUBLE PRECISION NOT NULL,
    cht DOUBLE PRECISION NOT NULL,
    oil_pressure DOUBLE PRECISION NOT NULL,
    vibration DOUBLE PRECISION NOT NULL,
    health_score DOUBLE PRECISION NOT NULL,
    rul_hours DOUBLE PRECISION NOT NULL,
    reliability_score DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    is_anomaly BOOLEAN DEFAULT false NOT NULL,
    active_fault VARCHAR(50) DEFAULT 'NONE' NOT NULL,
    fault_severity DOUBLE PRECISION DEFAULT 0.0 NOT NULL,
    mission_status VARCHAR(20) DEFAULT 'CONTINUE' NOT NULL,
    top_reasons JSONB DEFAULT '[]'::jsonb NOT NULL,
    suggestion TEXT DEFAULT '' NOT NULL
);

-- 2. Create table: system_commands
CREATE TABLE IF NOT EXISTS public.system_commands (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    command VARCHAR(50) NOT NULL,
    severity DOUBLE PRECISION DEFAULT 1.0 NOT NULL,
    processed BOOLEAN DEFAULT false NOT NULL
);

-- 3. Create table: fault_events (Hardware-in-the-Loop latency tracking)
CREATE TABLE IF NOT EXISTS public.fault_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id UUID NOT NULL,
    fault VARCHAR(50) NOT NULL,
    severity DOUBLE PRECISION DEFAULT 1.0 NOT NULL,
    injected_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    detected_at TIMESTAMPTZ NULL,
    detection_time_s DOUBLE PRECISION NULL
);

-- 4. Optional table: copilot_logs
CREATE TABLE IF NOT EXISTS public.copilot_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    session_id UUID,
    active_fault VARCHAR(50),
    provider VARCHAR(20) DEFAULT 'gemini',
    response TEXT NOT NULL
);

-- 5. Performance Indices
CREATE INDEX IF NOT EXISTS idx_engine_telemetry_session_created 
    ON public.engine_telemetry (session_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_engine_telemetry_created_at 
    ON public.engine_telemetry (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fault_events_session 
    ON public.fault_events (session_id, injected_at DESC);

CREATE INDEX IF NOT EXISTS idx_system_commands_unprocessed 
    ON public.system_commands (processed, created_at ASC);

-- 6. Row Level Security (RLS) Configuration
ALTER TABLE public.engine_telemetry ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_engine_telemetry" ON public.engine_telemetry;
CREATE POLICY "anon_select_engine_telemetry" 
    ON public.engine_telemetry 
    FOR SELECT 
    TO anon, authenticated 
    USING (true);

DROP POLICY IF EXISTS "service_role_all_engine_telemetry" ON public.engine_telemetry;
CREATE POLICY "service_role_all_engine_telemetry" 
    ON public.engine_telemetry 
    FOR ALL 
    TO service_role 
    USING (true) 
    WITH CHECK (true);

ALTER TABLE public.system_commands ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_system_commands" ON public.system_commands;
CREATE POLICY "anon_select_system_commands" 
    ON public.system_commands 
    FOR SELECT 
    TO anon, authenticated 
    USING (true);

DROP POLICY IF EXISTS "anon_insert_system_commands" ON public.system_commands;
CREATE POLICY "anon_insert_system_commands" 
    ON public.system_commands 
    FOR INSERT 
    TO anon, authenticated 
    WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_system_commands" ON public.system_commands;
CREATE POLICY "service_role_all_system_commands" 
    ON public.system_commands 
    FOR ALL 
    TO service_role 
    USING (true) 
    WITH CHECK (true);

ALTER TABLE public.fault_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_fault_events" ON public.fault_events;
CREATE POLICY "anon_select_fault_events" 
    ON public.fault_events 
    FOR SELECT 
    TO anon, authenticated 
    USING (true);

DROP POLICY IF EXISTS "service_role_all_fault_events" ON public.fault_events;
CREATE POLICY "service_role_all_fault_events" 
    ON public.fault_events 
    FOR ALL 
    TO service_role 
    USING (true) 
    WITH CHECK (true);

-- 7. Realtime Publication Setup
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.engine_telemetry;
    EXCEPTION WHEN duplicate_object THEN
    END;

    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.system_commands;
    EXCEPTION WHEN duplicate_object THEN
    END;

    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.fault_events;
    EXCEPTION WHEN duplicate_object THEN
    END;
END
$$;

-- 8. Retention Function: Purge rows older than 24 hours
CREATE OR REPLACE FUNCTION purge_old_telemetry() RETURNS void AS $$
BEGIN
    DELETE FROM public.engine_telemetry WHERE created_at < NOW() - INTERVAL '24 hours';
    DELETE FROM public.system_commands WHERE created_at < NOW() - INTERVAL '24 hours';
    DELETE FROM public.fault_events WHERE injected_at < NOW() - INTERVAL '24 hours';
    DELETE FROM public.copilot_logs WHERE created_at < NOW() - INTERVAL '24 hours';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
