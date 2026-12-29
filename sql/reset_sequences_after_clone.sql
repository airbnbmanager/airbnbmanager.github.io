-- ============================================================================
-- TUHH POST-CLONE SEQUENCE RESET
-- Run this in Target Supabase SQL Editor AFTER scripts/migrate_supabase_project.py
-- finishes copying rows so future INSERTs start cleanly above MAX(id).
-- ============================================================================
DO $$
DECLARE
  r RECORD;
  v_max bigint;
BEGIN
  FOR r IN
    SELECT
      n.nspname AS tbl_schema,
      c.relname AS tbl_name,
      a.attname AS col_name,
      pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) AS seq_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) IS NOT NULL
  LOOP
    EXECUTE format('SELECT COALESCE(MAX(%I), 0) FROM %I.%I', r.col_name, r.tbl_schema, r.tbl_name) INTO v_max;
    EXECUTE format('SELECT setval(%L, %s, %s)', r.seq_name, GREATEST(v_max, 1), v_max > 0);
    RAISE NOTICE 'Reset sequence % on %.% -> % (is_called=%)', r.seq_name, r.tbl_name, r.col_name, GREATEST(v_max, 1), v_max > 0;
  END LOOP;
END $$;
