-- 04_security.sql : Row Level Security (RLS) & Pencabutan Akses Langsung
ALTER TABLE public.divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pin_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

-- Helper internal: validasi sesi token SHA-256
CREATE OR REPLACE FUNCTION public._auth_session(p_token TEXT)
RETURNS TABLE (
  user_id UUID,
  username TEXT,
  display_name TEXT,
  role TEXT,
  division_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash TEXT;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) = 0 THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  v_hash := encode(digest(p_token, 'sha256'), 'hex');

  RETURN QUERY
  SELECT u.id, u.username, u.display_name, u.role, u.division_code
  FROM public.sessions s
  JOIN public.app_users u ON u.id = s.user_id
  WHERE s.token_hash = v_hash
    AND s.expires_at > now()
    AND u.is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'AUTH_EXPIRED';
  END IF;
END;
$$;

-- Helper internal: tulis audit log
CREATE OR REPLACE FUNCTION public._write_audit(
  p_actor TEXT,
  p_role TEXT,
  p_action TEXT,
  p_entity TEXT,
  p_detail JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_username, actor_role, action, entity_id, detail)
  VALUES (p_actor, p_role, p_action, COALESCE(p_entity, ''), COALESCE(p_detail, '{}'::jsonb));
END;
$$;
