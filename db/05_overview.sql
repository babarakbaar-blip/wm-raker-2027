-- 05_overview.sql : Agregasi Dashboard Recap & Timeline Kuartal
CREATE OR REPLACE FUNCTION public.rpc_overview(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_auth RECORD;
  v_div_filter TEXT := NULL;
BEGIN
  SELECT * INTO v_auth FROM public._auth_session(p_token);
  IF v_auth.role = 'divisi' THEN
    v_div_filter := v_auth.division_code;
  END IF;

  RETURN jsonb_build_object(
    'summary', (
      SELECT jsonb_build_object(
        'total', count(*),
        'approve', count(*) FILTER (WHERE bod_status = 'approve'),
        'revisi', count(*) FILTER (WHERE bod_status = 'revisi'),
        'reject', count(*) FILTER (WHERE bod_status = 'reject'),
        'pending', count(*) FILTER (WHERE bod_status = 'pending')
      )
      FROM public.programs
      WHERE is_deleted = false AND (v_div_filter IS NULL OR division_code = v_div_filter)
    ),
    'by_division', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'code', d.code,
        'name', d.name,
        'total', count(p.id),
        'approve', count(p.id) FILTER (WHERE p.bod_status = 'approve'),
        'revisi', count(p.id) FILTER (WHERE p.bod_status = 'revisi'),
        'reject', count(p.id) FILTER (WHERE p.bod_status = 'reject'),
        'pending', count(p.id) FILTER (WHERE p.bod_status = 'pending')
      ) ORDER BY d.sort_order)
      FROM public.divisions d
      LEFT JOIN public.programs p ON p.division_code = d.code AND p.is_deleted = false
      WHERE v_div_filter IS NULL OR d.code = v_div_filter
      GROUP BY d.code, d.name, d.sort_order
    ), '[]'::jsonb),
    'by_category', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'category', category,
        'total', count(*),
        'approve', count(*) FILTER (WHERE bod_status = 'approve'),
        'revisi', count(*) FILTER (WHERE bod_status = 'revisi'),
        'reject', count(*) FILTER (WHERE bod_status = 'reject'),
        'pending', count(*) FILTER (WHERE bod_status = 'pending')
      ))
      FROM public.programs
      WHERE is_deleted = false AND (v_div_filter IS NULL OR division_code = v_div_filter)
      GROUP BY category
    ), '[]'::jsonb),
    'by_quarter', (
      SELECT jsonb_build_object(
        'Q1', count(*) FILTER (WHERE quarter = 'Q1'),
        'Q2', count(*) FILTER (WHERE quarter = 'Q2'),
        'Q3', count(*) FILTER (WHERE quarter = 'Q3'),
        'Q4', count(*) FILTER (WHERE quarter = 'Q4'),
        'unset', count(*) FILTER (WHERE quarter = '')
      )
      FROM public.programs
      WHERE is_deleted = false AND (v_div_filter IS NULL OR division_code = v_div_filter)
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_overview(TEXT) TO anon;
