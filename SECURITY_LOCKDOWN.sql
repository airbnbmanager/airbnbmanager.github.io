-- ============================================================================
-- THE UNIQUE HAVEN HOMES PRIVATE LIMITED — SUPABASE SECURITY LOCKDOWN (v677)
-- ============================================================================
-- HOW TO APPLY (Takes ~30 seconds — ONE TIME SETUP):
--
-- STEP 1 (BEFORE running this SQL!):
--   SSH to your VPS (103.169.176.42) and add your Supabase `service_role` key
--   into /root/whatsapp-bot/.env:
--     SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6...
--   Then restart the WhatsApp bot:
--     pm2 restart tuhh-whatsapp --update-env
--   Why? So WhatsApp AI, Stay Groups, Welcome TV proxy (/api/public/tv-screen),
--   and Availability proxy (/api/public/availability) continue reading bookings
--   securely on the server once public `anon` table access is revoked below!
--
-- STEP 2:
--   Open Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run this file.
-- ============================================================================

-- 1. STAFF-ONLY TABLES: Strict Authenticated-Only RLS (No Public Anon Reads/Writes)
DO $$
DECLARE
  t text;
  staff_tables text[] := ARRAY[
    'payment_history',
    'employees',
    'expenses',
    'user_activity_logs',
    'profiles',
    'notifications',
    'reminders',
    'vendors',
    'maintenance_tasks',
    'investors',
    'investor_payouts',
    'laundry_logs',
    'claims',
    'reimbursements',
    'company_advances'
  ];
BEGIN
  FOREACH t IN ARRAY staff_tables LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS "allow_all_anon_%s" ON public.%I', t, t);
      EXECUTE format('DROP POLICY IF EXISTS "Enable read access for all users" ON public.%I', t);
      EXECUTE format('DROP POLICY IF EXISTS "Enable all access for all users" ON public.%I', t);
      EXECUTE format('DROP POLICY IF EXISTS "staff_authenticated_full_access" ON public.%I', t);
      EXECUTE format(
        'CREATE POLICY "staff_authenticated_full_access" ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)',
        t
      );
      EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
      EXECUTE format('GRANT ALL ON public.%I TO authenticated, service_role', t);
    END IF;
  END LOOP;
END $$;

-- 2. ROOMS CATALOGUE: Public Read-Only for Website Showcase, Authenticated Write for Staff CRM
DO $$
BEGIN
  IF to_regclass('public.rooms') IS NOT NULL THEN
    ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "public_rooms_read_only" ON public.rooms;
    DROP POLICY IF EXISTS "staff_rooms_full_access" ON public.rooms;
    CREATE POLICY "public_rooms_read_only" ON public.rooms FOR SELECT TO anon USING (true);
    CREATE POLICY "staff_rooms_full_access" ON public.rooms FOR ALL TO authenticated USING (true) WITH CHECK (true);
    REVOKE INSERT, UPDATE, DELETE ON public.rooms FROM anon;
    GRANT SELECT ON public.rooms TO anon;
    GRANT ALL ON public.rooms TO authenticated, service_role;
  END IF;
END $$;

-- 3. APP_SETTINGS: Expose ONLY safe UI/TV keys to anon; protect internal logs & vaults
DO $$
BEGIN
  IF to_regclass('public.app_settings') IS NOT NULL THEN
    ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "public_safe_settings_read" ON public.app_settings;
    DROP POLICY IF EXISTS "staff_settings_full_access" ON public.app_settings;
    CREATE POLICY "public_safe_settings_read" ON public.app_settings
      FOR SELECT TO anon
      USING (
        key IN (
          'tv_welcome_devices',
          'tv_welcome_settings',
          'brand_name',
          'google_review_link',
          'google_maps_link',
          'checkin_time',
          'checkout_time',
          'manager_phone',
          'owner_phone_1',
          'website_url'
        )
      );
    -- Allow Smart TV first-time device pairing updates ONLY for tv_welcome_devices if desired,
    -- while blocking writes to admin/security keys from anon:
    DROP POLICY IF EXISTS "staff_settings_full_access" ON public.app_settings;
    CREATE POLICY "staff_settings_full_access" ON public.app_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);
    REVOKE INSERT, UPDATE, DELETE ON public.app_settings FROM anon;
    GRANT SELECT ON public.app_settings TO anon;
    GRANT ALL ON public.app_settings TO authenticated, service_role;
  END IF;
END $$;

-- 4. GUEST_REGISTER: Block anon SELECT/UPDATE/DELETE (Zero Guest PII Leak!);
--    Allow controlled public booking submissions ONLY as 'pending' / 'phone_verified'
DO $$
BEGIN
  IF to_regclass('public.guest_register') IS NOT NULL THEN
    ALTER TABLE public.guest_register ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Enable read access for all users" ON public.guest_register;
    DROP POLICY IF EXISTS "Enable all access for all users" ON public.guest_register;
    DROP POLICY IF EXISTS "public_booking_request_insert_only" ON public.guest_register;
    DROP POLICY IF EXISTS "staff_guest_register_full_access" ON public.guest_register;

    CREATE POLICY "public_booking_request_insert_only" ON public.guest_register
      FOR INSERT TO anon
      WITH CHECK (
        COALESCE(is_cancelled, false) = false
        AND COALESCE(verification_status, 'pending') IN ('pending', 'phone_verified')
      );

    CREATE POLICY "staff_guest_register_full_access" ON public.guest_register
      FOR ALL TO authenticated
      USING (true)
      WITH CHECK (true);

    REVOKE SELECT, UPDATE, DELETE ON public.guest_register FROM anon;
    GRANT INSERT ON public.guest_register TO anon;
    GRANT ALL ON public.guest_register TO authenticated, service_role;
  END IF;
END $$;

-- 5. SAFE NON-PII PUBLIC AVAILABILITY RPC (For Date Pickers without exposing Guest PII)
CREATE OR REPLACE FUNCTION public.public_room_availability(
  p_room_id text DEFAULT NULL,
  p_from date DEFAULT CURRENT_DATE,
  p_to date DEFAULT NULL
)
RETURNS TABLE (
  room_id text,
  check_in date,
  check_out date,
  check_in_time text,
  check_out_time text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    gr.room_id,
    gr.check_in,
    gr.check_out,
    COALESCE(gr.check_in_time, '1:00 PM') AS check_in_time,
    COALESCE(gr.check_out_time, '11:00 AM') AS check_out_time
  FROM public.guest_register gr
  WHERE COALESCE(gr.is_cancelled, false) = false
    AND lower(COALESCE(gr.verification_status, '')) NOT IN ('rejected', 'pending', 'phone_verified')
    AND (p_room_id IS NULL OR gr.room_id = p_room_id)
    AND gr.check_out >= COALESCE(p_from, CURRENT_DATE)
    AND (p_to IS NULL OR gr.check_in <= p_to)
  ORDER BY gr.check_in ASC
  LIMIT 300;
$$;

GRANT EXECUTE ON FUNCTION public.public_room_availability(text, date, date) TO anon, authenticated;
