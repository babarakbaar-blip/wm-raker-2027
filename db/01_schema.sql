-- 01_schema.sql : Skema Database Sistem Approval Raker 2027 (Supabase PostgreSQL)
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.divisions (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_pdf TEXT DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'bod', 'divisi')),
  division_code TEXT REFERENCES public.divisions(code),
  pin_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_user_div CHECK (
    (role = 'divisi' AND division_code IS NOT NULL) OR
    (role IN ('admin', 'bod') AND division_code IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.programs (
  id TEXT PRIMARY KEY,
  division_code TEXT NOT NULL REFERENCES public.divisions(code),
  parent_id TEXT REFERENCES public.programs(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 250),
  category TEXT NOT NULL CHECK (category IN (
    'Sekali Jalan (One-off)',
    'Recurring',
    'Continuous',
    'Campaign & Event'
  )),
  quarter TEXT NOT NULL DEFAULT '' CHECK (quarter IN ('', 'Q1', 'Q2', 'Q3', 'Q4')),
  recur_freq TEXT NOT NULL DEFAULT '' CHECK (recur_freq IN ('', 'Every Week', 'Every Month', 'Every Quartal', 'Every Semester')),
  timeline_note TEXT NOT NULL DEFAULT '',
  slide_ref TEXT NOT NULL DEFAULT '',
  objective TEXT NOT NULL CHECK (char_length(trim(objective)) >= 3),
  div_comment TEXT NOT NULL DEFAULT '',
  bod_status TEXT NOT NULL DEFAULT 'pending' CHECK (bod_status IN ('pending', 'approve', 'revisi', 'reject')),
  bod_note TEXT NOT NULL DEFAULT '',
  decided_by TEXT DEFAULT '',
  decided_at TIMESTAMPTZ,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_by TEXT DEFAULT 'seed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_programs_div ON public.programs(division_code) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_programs_parent ON public.programs(parent_id) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_programs_status ON public.programs(bod_status) WHERE is_deleted = false;

CREATE TABLE IF NOT EXISTS public.sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pin_attempts (
  id BIGSERIAL PRIMARY KEY,
  username TEXT NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  success BOOLEAN NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pin_attempts_user_time ON public.pin_attempts(username, attempted_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_username TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
