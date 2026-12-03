-- 02_seed_master.sql : Seed 10 Divisi Raker 2027
INSERT INTO public.divisions (code, name, source_pdf, sort_order) VALUES
  ('GA', 'General Affair', 'General Affairs – Raker 2027.pptx.pdf & Raker Purchasing 2027.pdf', 1),
  ('EXP', 'Project Expansion', 'Raker Project Expansion 2027.pdf', 2),
  ('LEG', 'Legal', 'RAKER 2027 - LEGAL.pdf', 3),
  ('FIN', 'Finance, Accounting & Tax', 'Raker 2027 - Finance (Versi Baru) (1).pdf', 4),
  ('FIS', 'Fisioterapi', 'Raker FisioterapiComp.pdf', 5),
  ('DATA', 'Data Analyst', 'Raker_WMCENTER_Divisidata.pdf', 6),
  ('OPS', 'Operations', 'Raker Ops 2027.pdf', 7),
  ('BRD', 'Brand', '[WM CENTER] Brand Plan 2027Comp.pdf', 8),
  ('BD', 'Business Development', 'New - Raker 2026.pdf', 9),
  ('HR', 'Human Resources (HR)', 'Raker HR 2027Comp.pdf', 10)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, source_pdf = EXCLUDED.source_pdf, sort_order = EXCLUDED.sort_order;
