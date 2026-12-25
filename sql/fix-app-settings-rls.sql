-- ═══════════════════════════════════════════════════════════════════
-- TUHH — Fix app_settings RLS for Admin / Owner / Developer / Manager
-- Run in Supabase Dashboard -> SQL Editor -> Run
--
-- Fixes HTTP 403 (42501: "new row violates row-level security policy for table app_settings")
-- when saving Brand & Contacts (google_review_link, registered_office_map_link, etc.)
-- or user notification preferences from CRM Settings.
-- ═══════════════════════════════════════════════════════════════════

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'app_settings'
  ) THEN
    ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Allow all authenticated to read app_settings" ON public.app_settings;
    CREATE POLICY "Allow all authenticated to read app_settings"
      ON public.app_settings FOR SELECT
      TO anon, authenticated
      USING (true);

    DROP POLICY IF EXISTS "Allow admins and managers to manage app_settings" ON public.app_settings;
    CREATE POLICY "Allow admins and managers to manage app_settings"
      ON public.app_settings FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.user_id = auth.uid()
            AND lower(coalesce(p.role, '')) IN ('admin', 'owner', 'developer', 'manager')
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.user_id = auth.uid()
            AND lower(coalesce(p.role, '')) IN ('admin', 'owner', 'developer', 'manager')
        )
      );

    DROP POLICY IF EXISTS "Allow users to manage own notif_prefs in app_settings" ON public.app_settings;
    CREATE POLICY "Allow users to manage own notif_prefs in app_settings"
      ON public.app_settings FOR ALL
      TO authenticated
      USING (key = 'notif_prefs_' || auth.uid()::text)
      WITH CHECK (key = 'notif_prefs_' || auth.uid()::text);

    GRANT SELECT ON TABLE public.app_settings TO anon;
    GRANT ALL ON TABLE public.app_settings TO authenticated, service_role;
  END IF;
END $$;

-- Seed verified GMB links immediately if table already exists
INSERT INTO public.app_settings (key, value, updated_at)
VALUES
  ('google_review_link', 'https://g.page/r/CULu3L6UlTelEBM/review', now()),
  ('registered_office_map_link', 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9', now())
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    updated_at = EXCLUDED.updated_at;
