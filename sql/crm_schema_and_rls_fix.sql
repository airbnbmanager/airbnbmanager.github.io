-- =============================================================================
-- The Unique Haven Homes CRM — Schema Alignment & RLS Policy Repair Script
-- Run once in Supabase Dashboard -> SQL Editor (completely idempotent)
-- =============================================================================

-- 1. Optional reporting / CRM columns on existing tables
ALTER TABLE IF EXISTS public.guest_register
  ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS security_deposit_amount numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS security_deposit_status text DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS security_deposit_mode text,
  ADD COLUMN IF NOT EXISTS security_deposit_received_by text,
  ADD COLUMN IF NOT EXISTS security_deposit_received_date date,
  ADD COLUMN IF NOT EXISTS security_deposit_refund_date date,
  ADD COLUMN IF NOT EXISTS security_deposit_refund_amount numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS security_deposit_refund_mode text,
  ADD COLUMN IF NOT EXISTS security_deposit_refunded_by text,
  ADD COLUMN IF NOT EXISTS security_deposit_deducted_amount numeric DEFAULT 0;

ALTER TABLE IF EXISTS public.whatsapp_log
  ADD COLUMN IF NOT EXISTS gateway_used text;

ALTER TABLE IF EXISTS public.property_default_expenses
  ADD COLUMN IF NOT EXISTS payment_source text DEFAULT 'UHHS-OD';

-- 2. Helper function checking approved CRM staff privileges
CREATE OR REPLACE FUNCTION public.is_tuhh_crm_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tuhh_crm_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager', 'caretaker', 'investor')
  );
$$;

REVOKE ALL ON FUNCTION public.is_tuhh_crm_manager() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_tuhh_crm_manager() TO authenticated;

REVOKE ALL ON FUNCTION public.is_tuhh_crm_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_tuhh_crm_staff() TO authenticated;

-- 3. Ensure approved CRM managers/admins (including role='manager' & 'developer')
--    can update rooms, pricing settings, guest bookings, and ledger tables cleanly
DO $$
DECLARE
  tbl text;
  mgr_tables text[] := ARRAY[
    'rooms',
    'app_settings',
    'guest_register',
    'payment_history',
    'expenses',
    'expense_categories',
    'property_default_expenses',
    'reimbursements',
    'employees',
    'employee_tasks',
    'advance_tracker',
    'salary_tracker',
    'maintenance_log',
    'laundry_records',
    'laundry_payments',
    'flats_status',
    'notifications',
    'profiles',
    'whatsapp_log',
    'cash_holders',
    'cash_handovers',
    'uhhs_od_account'
  ];
BEGIN
  FOREACH tbl IN ARRAY mgr_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl AND table_type = 'BASE TABLE'
    ) THEN
      EXECUTE format('DROP POLICY IF EXISTS tuhh_crm_manager_all ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY tuhh_crm_manager_all ON public.%I FOR ALL TO authenticated USING (public.is_tuhh_crm_manager()) WITH CHECK (public.is_tuhh_crm_manager())',
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- 4. Optional module tables so guest reviews, invoices, leads, and coupons never 404
CREATE TABLE IF NOT EXISTS public.coupon_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  discount_type text DEFAULT 'percent',
  discount_value numeric NOT NULL DEFAULT 0,
  min_nights integer DEFAULT 1,
  max_discount numeric,
  valid_from date,
  valid_to date,
  is_active boolean DEFAULT true,
  usage_count integer DEFAULT 0,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gst_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no text UNIQUE NOT NULL,
  booking_id text,
  guest_name text,
  guest_gstin text,
  room_id text,
  subtotal numeric DEFAULT 0,
  cgst numeric DEFAULT 0,
  sgst numeric DEFAULT 0,
  igst numeric DEFAULT 0,
  total_amount numeric DEFAULT 0,
  invoice_date date DEFAULT CURRENT_DATE,
  payload jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.guest_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id text,
  room_id text,
  property_slug text,
  guest_name text,
  guest_phone text,
  city text,
  mention text,
  rating integer CHECK (rating BETWEEN 1 AND 5),
  comment text,
  is_public boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  guest_name text,
  phone text,
  email text,
  source text DEFAULT 'website',
  preferred_room_id text,
  interested_property text,
  check_in date,
  check_out date,
  guests integer DEFAULT 2,
  status text DEFAULT 'new',
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE IF EXISTS public.guest_reviews
  ADD COLUMN IF NOT EXISTS property_slug text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS mention text;

ALTER TABLE IF EXISTS public.leads
  ADD COLUMN IF NOT EXISTS guest_name text,
  ADD COLUMN IF NOT EXISTS interested_property text;

ALTER TABLE public.coupon_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gst_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tuhh_crm_manager_all ON public.coupon_codes;
CREATE POLICY tuhh_crm_manager_all ON public.coupon_codes FOR ALL TO authenticated
  USING (public.is_tuhh_crm_manager()) WITH CHECK (public.is_tuhh_crm_manager());

DROP POLICY IF EXISTS tuhh_crm_manager_all ON public.gst_invoices;
CREATE POLICY tuhh_crm_manager_all ON public.gst_invoices FOR ALL TO authenticated
  USING (public.is_tuhh_crm_manager()) WITH CHECK (public.is_tuhh_crm_manager());

DROP POLICY IF EXISTS tuhh_crm_manager_all ON public.guest_reviews;
CREATE POLICY tuhh_crm_manager_all ON public.guest_reviews FOR ALL TO authenticated
  USING (public.is_tuhh_crm_manager()) WITH CHECK (public.is_tuhh_crm_manager());

DROP POLICY IF EXISTS tuhh_crm_manager_all ON public.leads;
CREATE POLICY tuhh_crm_manager_all ON public.leads FOR ALL TO authenticated
  USING (public.is_tuhh_crm_manager()) WITH CHECK (public.is_tuhh_crm_manager());

-- Allow public booking engine to read active coupons & approved public reviews safely
DROP POLICY IF EXISTS tuhh_public_read_coupons ON public.coupon_codes;
CREATE POLICY tuhh_public_read_coupons ON public.coupon_codes FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS tuhh_public_read_reviews ON public.guest_reviews;
CREATE POLICY tuhh_public_read_reviews ON public.guest_reviews FOR SELECT TO anon, authenticated
  USING (is_public = true);

DROP POLICY IF EXISTS tuhh_public_insert_reviews ON public.guest_reviews;
CREATE POLICY tuhh_public_insert_reviews ON public.guest_reviews FOR INSERT TO anon, authenticated
  WITH CHECK (rating BETWEEN 1 AND 5);

DROP POLICY IF EXISTS tuhh_public_insert_leads ON public.leads;
CREATE POLICY tuhh_public_insert_leads ON public.leads FOR INSERT TO anon, authenticated
  WITH CHECK (COALESCE(phone, '') <> '' OR COALESCE(email, '') <> '' OR COALESCE(guest_name, name, '') <> '');

GRANT SELECT, INSERT ON public.guest_reviews TO anon, authenticated;
GRANT INSERT ON public.leads TO anon;
GRANT SELECT ON public.coupon_codes TO anon, authenticated;
GRANT ALL ON public.coupon_codes, public.gst_invoices, public.guest_reviews, public.leads TO authenticated;

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
