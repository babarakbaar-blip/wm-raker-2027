-- 03_functions.sql : Seluruh RPC API (SECURITY DEFINER) Sistem Approval Raker 2027

CREATE OR REPLACE FUNCTION public.rpc_ping()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT jsonb_build_object('ok', true, 'time', now());
$$;

CREATE OR REPLACE FUNCTION public.rpc_list_login_targets()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'username', u.username,
      'display_name', u.display_name,
      'role', u.role,
      'division_code', u.division_code,
      'division_name', COALESCE(d.name, '')
    ) ORDER BY
      CASE u.role WHEN 'bod' THEN 1 WHEN 'divisi' THEN 2 ELSE 3 END,
      COALESCE(d.sort_order, 99),
      u.display_name
  ), '[]'::jsonb)
  FROM public.app_users u
  LEFT JOIN public.divisions d ON d.code = u.division_code
  WHERE u.is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.rpc_login(p_username TEXT, p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.app_users%ROWTYPE;
  v_div_name TEXT := '';
  v_fail_count INT;
  v_raw_token TEXT;
  v_hash TEXT;
  v_expires TIMESTAMPTZ := now() + interval '8 hours';
  v_lock_mins INT;
BEGIN
  SELECT * INTO v_user FROM public.app_users WHERE username = trim(p_username) AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PIN_WRONG:Akun atau PIN salah.';
  END IF;

  IF v_user.locked_until IS NOT NULL AND v_user.locked_until > now() THEN
    RAISE EXCEPTION 'LOCKED:Akun terkunci sementara hingga %. Hubungi Finance/Admin.', to_char(v_user.locked_until AT TIME ZONE 'Asia/Jakarta', 'HH24:MI');
  END IF;

  IF crypt(COALESCE(p_pin, ''), v_user.pin_hash) <> v_user.pin_hash THEN
    INSERT INTO public.pin_attempts (username, success) VALUES (v_user.username, false);
    SELECT count(*) INTO v_fail_count
    FROM public.pin_attempts
    WHERE username = v_user.username AND success = false AND attempted_at > now() - interval '10 minutes';

    IF v_fail_count >= 5 THEN
      v_lock_mins := CASE WHEN v_user.role = 'admin' THEN 15 ELSE 10 END;
      UPDATE public.app_users SET locked_until = now() + (v_lock_mins || ' minutes')::interval WHERE id = v_user.id;
      RAISE EXCEPTION 'LOCKED:Terlalu banyak percobaan salah. Terkunci % menit.', v_lock_mins;
    END IF;

    RAISE EXCEPTION 'PIN_WRONG:PIN salah. Sisa percobaan: %', (5 - v_fail_count);
  END IF;

  INSERT INTO public.pin_attempts (username, success) VALUES (v_user.username, true);
  UPDATE public.app_users SET locked_until = NULL WHERE id = v_user.id;

  IF v_user.division_code IS NOT NULL THEN
    SELECT name INTO v_div_name FROM public.divisions WHERE code = v_user.division_code;
  END IF;

  v_raw_token := encode(gen_random_bytes(32), 'hex');
  v_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
  INSERT INTO public.sessions (token_hash, user_id, expires_at) VALUES (v_hash, v_user.id, v_expires);

  PERFORM public._write_audit(v_user.username, v_user.role, 'LOGIN', v_user.username, '{}'::jsonb);

  RETURN jsonb_build_object(
    'token', v_raw_token,
    'username', v_user.username,
    'display_name', v_user.display_name,
    'role', v_user.role,
    'division_code', COALESCE(v_user.division_code, ''),
    'division_name', COALESCE(v_div_name, ''),
    'expires_at', v_expires
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_logout(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_token IS NOT NULL AND length(trim(p_token)) > 0 THEN
    DELETE FROM public.sessions WHERE token_hash = encode(digest(p_token, 'sha256'), 'hex');
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_list_programs(p_token TEXT, p_filters JSONB DEFAULT '{}'::jsonb)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_div_filter TEXT := NULLIF(trim(COALESCE(p_filters->>'division_code', '')), '');
  v_result JSONB;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);

  IF v_auth.role = 'divisi' THEN
    v_div_filter := v_auth.division_code;
  END IF;

  SELECT jsonb_build_object(
    'divisions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'code', d.code,
        'name', d.name,
        'source_pdf', d.source_pdf,
        'sort_order', d.sort_order
      ) ORDER BY d.sort_order)
      FROM public.divisions d
      WHERE v_div_filter IS NULL OR d.code = v_div_filter
    ), '[]'::jsonb),
    'programs', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'division_code', p.division_code,
        'parent_id', p.parent_id,
        'title', p.title,
        'category', p.category,
        'quarter', p.quarter,
        'recur_freq', p.recur_freq,
        'timeline_note', p.timeline_note,
        'slide_ref', p.slide_ref,
        'objective', p.objective,
        'div_comment', p.div_comment,
        'bod_status', p.bod_status,
        'bod_note', p.bod_note,
        'decided_by', p.decided_by,
        'decided_at', p.decided_at,
        'updated_at', p.updated_at
      ) ORDER BY p.division_code, COALESCE(p.parent_id, p.id), (p.parent_id IS NOT NULL), p.created_at, p.id)
      FROM public.programs p
      WHERE p.is_deleted = false
        AND (v_div_filter IS NULL OR p.division_code = v_div_filter)
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_save_program(p_token TEXT, p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_id TEXT := NULLIF(trim(COALESCE(p_payload->>'id', '')), '');
  v_div TEXT := trim(COALESCE(p_payload->>'division_code', ''));
  v_parent TEXT := NULLIF(trim(COALESCE(p_payload->>'parent_id', '')), '');
  v_title TEXT := trim(COALESCE(p_payload->>'title', ''));
  v_cat TEXT := trim(COALESCE(p_payload->>'category', ''));
  v_q TEXT := trim(COALESCE(p_payload->>'quarter', ''));
  v_freq TEXT := trim(COALESCE(p_payload->>'recur_freq', ''));
  v_tl TEXT := trim(COALESCE(p_payload->>'timeline_note', ''));
  v_obj TEXT := trim(COALESCE(p_payload->>'objective', ''));
  v_exp_ts TIMESTAMPTZ := NULLIF(p_payload->>'expected_updated_at', '')::timestamPTZ;
  v_cur public.programs%ROWTYPE;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);

  IF v_auth.role = 'divisi' THEN
    v_div := v_auth.division_code;
  END IF;

  IF char_length(v_title) < 2 OR char_length(v_obj) < 3 THEN
    RAISE EXCEPTION 'VALIDATION:title:Judul dan Tujuan Singkat wajib diisi.';
  END IF;

  IF v_cat <> 'Recurring' THEN
    v_freq := '';
  END IF;

  IF v_id IS NOT NULL THEN
    SELECT * INTO v_cur FROM public.programs WHERE id = v_id AND is_deleted = false;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND:Program tidak ditemukan.';
    END IF;
    IF v_auth.role = 'divisi' AND v_cur.division_code <> v_auth.division_code THEN
      RAISE EXCEPTION 'FORBIDDEN:Tidak berhak mengubah program divisi lain.';
    END IF;
    IF v_exp_ts IS NOT NULL AND v_cur.updated_at <> v_exp_ts THEN
      RAISE EXCEPTION 'CONFLICT:Data sudah diubah oleh pengguna lain. Muat ulang halaman.';
    END IF;

    UPDATE public.programs SET
      title = v_title,
      category = CASE WHEN parent_id IS NULL THEN v_cat ELSE category END,
      quarter = v_q,
      recur_freq = CASE WHEN (CASE WHEN parent_id IS NULL THEN v_cat ELSE category END) = 'Recurring' THEN v_freq ELSE '' END,
      timeline_note = v_tl,
      objective = v_obj,
      updated_at = now()
    WHERE id = v_id
    RETURNING * INTO v_cur;

    -- Sinkronkan kategori sub-program jika kategori induk berubah
    IF v_cur.parent_id IS NULL THEN
      UPDATE public.programs SET category = v_cur.category, updated_at = now()
      WHERE parent_id = v_cur.id AND is_deleted = false;
    END IF;

    PERFORM public._write_audit(v_auth.username, v_auth.role, 'UPDATE', v_id, jsonb_build_object('title', v_title));
  ELSE
    IF v_parent IS NOT NULL THEN
      SELECT * INTO v_cur FROM public.programs WHERE id = v_parent AND is_deleted = false;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'NOT_FOUND:Program induk tidak ditemukan.';
      END IF;
      v_div := v_cur.division_code;
      v_cat := v_cur.category;
      v_id := v_parent || '-S' || to_char(clock_timestamp(), 'YYMMDDHH24MISSMS');
    ELSE
      v_id := v_div || '-' || to_char(clock_timestamp(), 'YYMMDDHH24MISSMS');
    END IF;

    INSERT INTO public.programs (
      id, division_code, parent_id, title, category, quarter, recur_freq,
      timeline_note, slide_ref, objective, created_by
    ) VALUES (
      v_id, v_div, v_parent, v_title, v_cat, v_q, v_freq,
      v_tl, 'Input Portal', v_obj, v_auth.username
    ) RETURNING * INTO v_cur;

    PERFORM public._write_audit(v_auth.username, v_auth.role, 'CREATE', v_id, jsonb_build_object('title', v_title, 'parent_id', v_parent));
  END IF;

  RETURN to_jsonb(v_cur);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_delete_program(p_token TEXT, p_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_cur public.programs%ROWTYPE;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  SELECT * INTO v_cur FROM public.programs WHERE id = p_id AND is_deleted = false;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND:Program tidak ditemukan.';
  END IF;
  IF v_auth.role = 'divisi' AND v_cur.division_code <> v_auth.division_code THEN
    RAISE EXCEPTION 'FORBIDDEN:Tidak berhak menghapus program divisi lain.';
  END IF;

  UPDATE public.programs SET is_deleted = true, updated_at = now()
  WHERE id = p_id OR parent_id = p_id;

  PERFORM public._write_audit(v_auth.username, v_auth.role, 'DELETE', p_id, jsonb_build_object('title', v_cur.title, 'division', v_cur.division_code));
  RETURN jsonb_build_object('ok', true, 'id', p_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_div_comment(p_token TEXT, p_id TEXT, p_comment TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_cur public.programs%ROWTYPE;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  SELECT * INTO v_cur FROM public.programs WHERE id = p_id AND is_deleted = false;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND:Program tidak ditemukan.'; END IF;
  IF v_auth.role = 'divisi' AND v_cur.division_code <> v_auth.division_code THEN
    RAISE EXCEPTION 'FORBIDDEN:Tidak berhak mengubah komentar divisi lain.';
  END IF;

  UPDATE public.programs SET div_comment = COALESCE(p_comment, ''), updated_at = now()
  WHERE id = p_id RETURNING * INTO v_cur;

  RETURN to_jsonb(v_cur);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_quarter(p_token TEXT, p_id TEXT, p_quarter TEXT, p_freq TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_cur public.programs%ROWTYPE;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  SELECT * INTO v_cur FROM public.programs WHERE id = p_id AND is_deleted = false;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND:Program tidak ditemukan.'; END IF;
  IF v_auth.role = 'divisi' AND v_cur.division_code <> v_auth.division_code THEN
    RAISE EXCEPTION 'FORBIDDEN:Tidak berhak mengubah kuartal divisi lain.';
  END IF;

  UPDATE public.programs SET
    quarter = COALESCE(p_quarter, ''),
    recur_freq = CASE WHEN category = 'Recurring' THEN COALESCE(p_freq, '') ELSE '' END,
    updated_at = now()
  WHERE id = p_id RETURNING * INTO v_cur;

  RETURN to_jsonb(v_cur);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_decide_program(p_token TEXT, p_id TEXT, p_status TEXT, p_note TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_cur public.programs%ROWTYPE;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role NOT IN ('bod', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN:Hanya BOD atau Admin yang dapat memberi keputusan.';
  END IF;

  SELECT * INTO v_cur FROM public.programs WHERE id = p_id AND is_deleted = false;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND:Program tidak ditemukan.'; END IF;

  UPDATE public.programs SET
    bod_status = COALESCE(p_status, bod_status),
    bod_note = COALESCE(p_note, bod_note),
    decided_by = v_auth.display_name,
    decided_at = now(),
    updated_at = now()
  WHERE id = p_id RETURNING * INTO v_cur;

  PERFORM public._write_audit(v_auth.username, v_auth.role, 'DECIDE', p_id, jsonb_build_object('status', v_cur.bod_status, 'note', v_cur.bod_note));
  RETURN to_jsonb(v_cur);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_bulk_approve_division(p_token TEXT, p_division_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_cnt INT;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role NOT IN ('bod', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN:Hanya BOD atau Admin yang dapat melakukan Bulk Approve.';
  END IF;

  UPDATE public.programs SET
    bod_status = 'approve',
    decided_by = v_auth.display_name,
    decided_at = now(),
    updated_at = now()
  WHERE division_code = p_division_code AND is_deleted = false AND bod_status = 'pending';

  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  PERFORM public._write_audit(v_auth.username, v_auth.role, 'BULK_APPROVE', p_division_code, jsonb_build_object('count', v_cnt));
  RETURN jsonb_build_object('ok', true, 'approved_count', v_cnt);
END;
$$;

-- Admin-only RPCs
CREATE OR REPLACE FUNCTION public.rpc_admin_list_users(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role <> 'admin' THEN RAISE EXCEPTION 'FORBIDDEN:Khusus Admin/Finance.'; END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', u.id,
      'username', u.username,
      'display_name', u.display_name,
      'role', u.role,
      'division_code', COALESCE(u.division_code, ''),
      'is_active', u.is_active,
      'is_locked', (u.locked_until IS NOT NULL AND u.locked_until > now()),
      'locked_until', u.locked_until,
      'updated_at', u.updated_at
    ) ORDER BY u.role, u.username)
    FROM public.app_users u
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_admin_set_pin(p_token TEXT, p_user_id UUID, p_new_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_target TEXT;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role <> 'admin' THEN RAISE EXCEPTION 'FORBIDDEN:Khusus Admin/Finance.'; END IF;
  IF length(trim(COALESCE(p_new_pin, ''))) < 4 THEN
    RAISE EXCEPTION 'VALIDATION:pin:PIN minimal 4 karakter.';
  END IF;

  UPDATE public.app_users SET
    pin_hash = crypt(trim(p_new_pin), gen_salt('bf', 10)),
    locked_until = NULL,
    updated_at = now()
  WHERE id = p_user_id RETURNING username INTO v_target;

  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND:User tidak ditemukan.'; END IF;
  PERFORM public._write_audit(v_auth.username, v_auth.role, 'SET_PIN', v_target, '{}'::jsonb);
  RETURN jsonb_build_object('ok', true, 'username', v_target);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_admin_unlock_user(p_token TEXT, p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_target TEXT;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role <> 'admin' THEN RAISE EXCEPTION 'FORBIDDEN:Khusus Admin/Finance.'; END IF;

  UPDATE public.app_users SET locked_until = NULL, updated_at = now()
  WHERE id = p_user_id RETURNING username INTO v_target;

  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND:User tidak ditemukan.'; END IF;
  PERFORM public._write_audit(v_auth.username, v_auth.role, 'UNLOCK', v_target, '{}'::jsonb);
  RETURN jsonb_build_object('ok', true, 'username', v_target);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_admin_audit_logs(p_token TEXT, p_limit INT DEFAULT 100)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role <> 'admin' THEN RAISE EXCEPTION 'FORBIDDEN:Khusus Admin/Finance.'; END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(row_to_json(t)) FROM (
      SELECT id, actor_username, actor_role, action, entity_id, detail, created_at
      FROM public.audit_logs
      ORDER BY created_at DESC
      LIMIT LEAST(GREATEST(p_limit, 1), 500)
    ) t
  ), '[]'::jsonb);
END;
$$;

-- Izinkan anon memanggil fungsi RPC publik & terautentikasi (keamanan dijaga via p_token di dalam fungsi)
GRANT EXECUTE ON FUNCTION public.rpc_ping() TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_list_login_targets() TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_login(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_logout(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_list_programs(TEXT, JSONB) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_save_program(TEXT, JSONB) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_delete_program(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_update_div_comment(TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_update_quarter(TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_decide_program(TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_bulk_approve_division(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_admin_list_users(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_admin_set_pin(TEXT, UUID, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_admin_unlock_user(TEXT, UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.rpc_admin_audit_logs(TEXT, INT) TO anon;
