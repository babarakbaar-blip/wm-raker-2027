-- verify_seed.sql : Cek konsistensi jumlah divisi, program, dan RLS
DO $$
DECLARE
  v_div INT;
  v_prog INT;
  v_rls INT;
BEGIN
  SELECT count(*) INTO v_div FROM public.divisions;
  SELECT count(*) INTO v_prog FROM public.programs WHERE is_deleted = false;
  SELECT count(*) INTO v_rls FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true;

  IF v_div <> 10 THEN
    RAISE EXCEPTION 'Expected 10 divisions, got %', v_div;
  END IF;
  IF v_prog < 178 THEN
    RAISE EXCEPTION 'Expected >= 178 programs, got %', v_prog;
  END IF;
  IF v_rls < 6 THEN
    RAISE EXCEPTION 'Expected RLS enabled on all 6 tables, got %', v_rls;
  END IF;

  RAISE NOTICE 'OK: % divisions, % programs, % tables with RLS.', v_div, v_prog, v_rls;
END $$;
