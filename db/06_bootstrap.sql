-- 06_bootstrap.sql : Akun & PIN Awal (GANTI PIN SEBELUM GO-LIVE PRODUKSI!)
-- Default PIN di bawah hanya untuk setup awal; ubah segera lewat Admin Panel atau script ini.

INSERT INTO public.app_users (username, display_name, role, division_code, pin_hash) VALUES
  ('admin',   'Admin Finance',              'admin',  NULL,   crypt('123456', gen_salt('bf', 10))),
  ('bod',     'BOD (Board of Directors)',   'bod',    NULL,   crypt('111111', gen_salt('bf', 10))),
  ('div-ga',  'PIC General Affair',         'divisi', 'GA',   crypt('101010', gen_salt('bf', 10))),
  ('div-exp', 'PIC Project Expansion',      'divisi', 'EXP',  crypt('102020', gen_salt('bf', 10))),
  ('div-leg', 'PIC Legal',                  'divisi', 'LEG',  crypt('103030', gen_salt('bf', 10))),
  ('div-fin', 'PIC Finance & Tax',          'divisi', 'FIN',  crypt('104040', gen_salt('bf', 10))),
  ('div-fis', 'PIC Fisioterapi',            'divisi', 'FIS',  crypt('105050', gen_salt('bf', 10))),
  ('div-dat', 'PIC Data Analyst',           'divisi', 'DATA', crypt('106060', gen_salt('bf', 10))),
  ('div-ops', 'PIC Operations',             'divisi', 'OPS',  crypt('107070', gen_salt('bf', 10))),
  ('div-brd', 'PIC Brand',                  'divisi', 'BRD',  crypt('108080', gen_salt('bf', 10))),
  ('div-bd',  'PIC Business Development',   'divisi', 'BD',   crypt('109090', gen_salt('bf', 10))),
  ('div-hr',  'PIC Human Resources (HR)',   'divisi', 'HR',   crypt('110110', gen_salt('bf', 10)))
ON CONFLICT (username) DO NOTHING;
