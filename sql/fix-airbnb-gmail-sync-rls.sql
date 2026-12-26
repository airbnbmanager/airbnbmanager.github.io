-- ═══════════════════════════════════════════════════════════════════
-- 🏨 AIRBNB GMAIL SYNC & CSV RECONCILIATION - SECURE RLS BRIDGE
-- Run this in Supabase Dashboard → SQL Editor → Click "RUN"
--
-- WHAT THIS DOES:
-- 1. Allows Google Apps Script (Gmail Sync) to read & enrich Airbnb bookings
--    without getting blocked by RLS (42501 permission denied).
-- 2. Strictly restricts write access to Airbnb channel reservations.
-- 3. Guarantees 0-price bookings from Gmail/iCal are updated to exact
--    CSV payouts upon CSV import.
-- ═══════════════════════════════════════════════════════════════════

-- 1. Secure RPC to fetch existing Airbnb bookings needing enrichment
CREATE OR REPLACE FUNCTION public.get_airbnb_sync_bookings()
RETURNS TABLE (
    booking_id TEXT,
    airbnb_confirmation_code TEXT,
    guest_name TEXT,
    guests INT,
    total_amount NUMERIC,
    payment_status TEXT,
    booked_by TEXT,
    is_cancelled BOOLEAN,
    room_id TEXT,
    check_in DATE,
    check_out DATE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        g.booking_id,
        g.airbnb_confirmation_code,
        g.guest_name,
        g.guests,
        g.total_amount,
        g.payment_status,
        g.booked_by,
        g.is_cancelled,
        g.room_id,
        g.check_in,
        g.check_out
    FROM public.guest_register g
    WHERE g.booking_mode = 'Online-Airbnb'
       OR g.airbnb_confirmation_code IS NOT NULL
       OR g.synced_from_ical IS TRUE
    ORDER BY g.check_in DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_airbnb_sync_bookings() TO anon, authenticated;

-- 2. Secure RPC to insert or enrich Airbnb booking from Gmail Sync
CREATE OR REPLACE FUNCTION public.sync_airbnb_from_gmail(
    p_booking_id TEXT,
    p_confirmation_code TEXT,
    p_guest_name TEXT,
    p_room_id TEXT,
    p_check_in DATE,
    p_check_out DATE,
    p_guests INT DEFAULT 1,
    p_phone TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing_id TEXT;
    v_clean_name TEXT;
BEGIN
    v_clean_name := TRIM(p_guest_name);
    
    -- Check if booking exists by confirmation code
    SELECT booking_id INTO v_existing_id
    FROM public.guest_register
    WHERE airbnb_confirmation_code = p_confirmation_code
    LIMIT 1;

    -- If not found, check active (non-cancelled) booking by room_id and check_in
    IF v_existing_id IS NULL AND p_room_id IS NOT NULL AND p_check_in IS NOT NULL THEN
        SELECT booking_id INTO v_existing_id
        FROM public.guest_register
        WHERE room_id = p_room_id 
          AND check_in = p_check_in
          AND COALESCE(is_cancelled, FALSE) = FALSE
          AND (booking_mode = 'Online-Airbnb' OR synced_from_ical IS TRUE)
        LIMIT 1;
    END IF;

    IF v_existing_id IS NOT NULL THEN
        -- Update existing booking with authentic Gmail details
        UPDATE public.guest_register
        SET guest_name = CASE 
                WHEN (guest_name IS NULL OR guest_name ILIKE '%Airbnb%' OR guest_name ILIKE '%Guest%' OR guest_name LIKE '🏨%' OR guest_name ILIKE '%Blocked%') 
                     AND v_clean_name IS NOT NULL AND v_clean_name != '' 
                THEN v_clean_name 
                ELSE guest_name 
            END,
            airbnb_confirmation_code = COALESCE(airbnb_confirmation_code, p_confirmation_code),
            room_id = COALESCE(room_id, p_room_id),
            check_in = COALESCE(check_in, p_check_in),
            check_out = COALESCE(check_out, p_check_out),
            guests = CASE WHEN p_guests IS NOT NULL AND p_guests > COALESCE(guests, 0) THEN p_guests ELSE COALESCE(guests, p_guests, 1) END,
            phone = CASE
                WHEN p_phone IS NOT NULL AND p_phone !~* 'x{3,}' AND length(regexp_replace(p_phone, '\D', '', 'g')) >= 10 THEN p_phone
                WHEN (phone IS NULL OR phone ~* 'x{3,}' OR length(regexp_replace(phone, '\D', '', 'g')) < 10) AND p_phone IS NOT NULL THEN p_phone
                ELSE phone
            END,
            booking_mode = 'Online-Airbnb',
            booked_by = COALESCE(NULLIF(booked_by, 'iCal Sync'), 'Gmail Sync'),
            verification_status = 'verified',
            notes = CASE WHEN notes IS NULL OR notes ILIKE '%Pending payout confirmation%' THEN COALESCE(p_notes, notes) ELSE notes END
        WHERE booking_id = v_existing_id;

        RETURN jsonb_build_object('status', 'enriched', 'booking_id', v_existing_id);
    ELSE
        -- Insert new booking from Gmail
        INSERT INTO public.guest_register (
            booking_id,
            guest_name,
            room_id,
            booking_mode,
            check_in,
            check_out,
            check_in_time,
            check_out_time,
            checkout_confirmed,
            guests,
            total_amount,
            per_day_rate,
            payment_status,
            airbnb_confirmation_code,
            phone,
            booked_by,
            verification_status,
            notes
        ) VALUES (
            p_booking_id,
            v_clean_name,
            p_room_id,
            'Online-Airbnb',
            p_check_in,
            p_check_out,
            '14:00',
            '11:00',
            true,
            COALESCE(p_guests, 1),
            0,
            0,
            'Pending CSV Payout',
            p_confirmation_code,
            p_phone,
            'Gmail Sync',
            'verified',
            COALESCE(p_notes, 'Synced from Gmail Airbnb Confirmation')
        );

        RETURN jsonb_build_object('status', 'created', 'booking_id', p_booking_id);
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_airbnb_from_gmail(TEXT, TEXT, TEXT, TEXT, DATE, DATE, INT, TEXT, TEXT) TO anon, authenticated;

-- 2B. Rich Airbnb Gmail & CSV Email Auto-Sync RPC (supports Nights/Per-Day Rate, Payout Breakdown & Full Phone Upgrade)
CREATE OR REPLACE FUNCTION public.sync_airbnb_rich_from_gmail(
    p_booking_id TEXT,
    p_confirmation_code TEXT,
    p_guest_name TEXT,
    p_room_id TEXT,
    p_check_in DATE,
    p_check_out DATE,
    p_guests INT DEFAULT 1,
    p_phone TEXT DEFAULT NULL,
    p_total_amount NUMERIC DEFAULT NULL,
    p_per_day_rate NUMERIC DEFAULT NULL,
    p_gross_amount NUMERIC DEFAULT NULL,
    p_service_fee NUMERIC DEFAULT NULL,
    p_cleaning_fee NUMERIC DEFAULT NULL,
    p_tax_withheld NUMERIC DEFAULT NULL,
    p_booking_date DATE DEFAULT NULL,
    p_payment_status TEXT DEFAULT NULL,
    p_force_amount BOOLEAN DEFAULT FALSE,
    p_booked_by TEXT DEFAULT 'Gmail Sync',
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing public.guest_register%ROWTYPE;
    v_found BOOLEAN := FALSE;
    v_clean_name TEXT;
    v_in_phone TEXT;
    v_in_is_masked BOOLEAN;
    v_cur_is_masked BOOLEAN;
BEGIN
    v_clean_name := NULLIF(TRIM(COALESCE(p_guest_name, '')), '');
    v_in_phone := NULLIF(TRIM(COALESCE(p_phone, '')), '');
    v_in_is_masked := (v_in_phone IS NULL OR v_in_phone ~* 'x{3,}' OR length(regexp_replace(v_in_phone, '\D', '', 'g')) < 10);

    SELECT * INTO v_existing
    FROM public.guest_register
    WHERE airbnb_confirmation_code = p_confirmation_code
    LIMIT 1;
    v_found := FOUND;

    IF NOT v_found AND p_room_id IS NOT NULL AND p_check_in IS NOT NULL THEN
        SELECT * INTO v_existing
        FROM public.guest_register
        WHERE room_id = p_room_id
          AND check_in = p_check_in
          AND COALESCE(is_cancelled, FALSE) = FALSE
          AND (booking_mode = 'Online-Airbnb' OR synced_from_ical IS TRUE)
        LIMIT 1;
        v_found := FOUND;
    END IF;

    IF v_found THEN
        v_cur_is_masked := (v_existing.phone IS NULL OR v_existing.phone ~* 'x{3,}' OR length(regexp_replace(v_existing.phone, '\D', '', 'g')) < 10);
        UPDATE public.guest_register
        SET guest_name = CASE
                WHEN (guest_name IS NULL OR guest_name ILIKE '%Airbnb%' OR guest_name ILIKE '%Guest%' OR guest_name LIKE '🏨%' OR guest_name ILIKE '%Blocked%' OR length(trim(guest_name)) <= 2)
                     AND v_clean_name IS NOT NULL AND v_clean_name NOT ILIKE '%Airbnb Guest%'
                THEN v_clean_name
                ELSE guest_name
            END,
            airbnb_confirmation_code = COALESCE(airbnb_confirmation_code, p_confirmation_code),
            room_id = COALESCE(room_id, p_room_id),
            check_in = COALESCE(p_check_in, check_in),
            check_out = COALESCE(p_check_out, check_out),
            guests = CASE WHEN p_guests IS NOT NULL AND p_guests > COALESCE(guests, 0) THEN p_guests ELSE COALESCE(guests, p_guests, 1) END,
            phone = CASE
                WHEN v_in_phone IS NOT NULL AND NOT v_in_is_masked THEN v_in_phone
                WHEN v_cur_is_masked AND v_in_phone IS NOT NULL THEN v_in_phone
                ELSE phone
            END,
            total_amount = CASE
                WHEN p_force_amount AND COALESCE(p_total_amount, 0) > 0 THEN p_total_amount
                WHEN COALESCE(total_amount, 0) <= 0 AND COALESCE(p_total_amount, 0) > 0 THEN p_total_amount
                ELSE total_amount
            END,
            per_day_rate = CASE
                WHEN p_force_amount AND COALESCE(p_per_day_rate, 0) > 0 THEN p_per_day_rate
                WHEN COALESCE(per_day_rate, 0) <= 0 AND COALESCE(p_per_day_rate, 0) > 0 THEN p_per_day_rate
                ELSE per_day_rate
            END,
            gross_amount = COALESCE(p_gross_amount, gross_amount),
            platform_fee = COALESCE(p_service_fee, platform_fee),
            airbnb_service_fee = COALESCE(p_service_fee, airbnb_service_fee),
            airbnb_cleaning_fee = COALESCE(p_cleaning_fee, airbnb_cleaning_fee),
            airbnb_tax_withheld = COALESCE(p_tax_withheld, airbnb_tax_withheld),
            airbnb_net_payout = CASE WHEN COALESCE(p_total_amount, 0) > 0 AND (p_force_amount OR COALESCE(airbnb_net_payout, 0) <= 0) THEN p_total_amount ELSE airbnb_net_payout END,
            airbnb_booking_date = COALESCE(p_booking_date, airbnb_booking_date),
            payment_status = CASE
                WHEN p_force_amount AND p_payment_status IS NOT NULL THEN p_payment_status
                WHEN payment_status = 'Paid' THEN 'Paid'
                ELSE COALESCE(p_payment_status, payment_status)
            END,
            booking_mode = 'Online-Airbnb',
            booked_by = COALESCE(NULLIF(booked_by, 'iCal Sync'), p_booked_by, 'Gmail Sync'),
            verification_status = 'verified',
            notes = CASE WHEN p_force_amount OR notes IS NULL OR notes ILIKE '%Pending payout confirmation%' THEN COALESCE(p_notes, notes) ELSE notes END
        WHERE booking_id = v_existing.booking_id;

        RETURN jsonb_build_object('status', 'enriched', 'booking_id', v_existing.booking_id);
    ELSE
        INSERT INTO public.guest_register (
            booking_id, guest_name, room_id, booking_mode, check_in, check_out,
            check_in_time, check_out_time, checkout_confirmed, guests,
            total_amount, per_day_rate, gross_amount, platform_fee,
            airbnb_service_fee, airbnb_cleaning_fee, airbnb_tax_withheld, airbnb_net_payout, airbnb_booking_date,
            payment_status, airbnb_confirmation_code, phone, booked_by, verification_status, notes
        ) VALUES (
            p_booking_id,
            COALESCE(v_clean_name, 'Airbnb Guest'),
            p_room_id,
            'Online-Airbnb',
            p_check_in,
            p_check_out,
            '14:00',
            '11:00',
            true,
            COALESCE(p_guests, 1),
            COALESCE(p_total_amount, 0),
            COALESCE(p_per_day_rate, 0),
            p_gross_amount,
            COALESCE(p_service_fee, 0),
            COALESCE(p_service_fee, 0),
            COALESCE(p_cleaning_fee, 0),
            COALESCE(p_tax_withheld, 0),
            COALESCE(p_total_amount, 0),
            p_booking_date,
            COALESCE(p_payment_status, 'Pending CSV Payout'),
            p_confirmation_code,
            v_in_phone,
            COALESCE(p_booked_by, 'Gmail Sync'),
            'verified',
            COALESCE(p_notes, 'Synced from Gmail Airbnb Confirmation')
        );

        RETURN jsonb_build_object('status', 'created', 'booking_id', p_booking_id);
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_airbnb_rich_from_gmail(TEXT, TEXT, TEXT, TEXT, DATE, DATE, INT, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, DATE, TEXT, BOOLEAN, TEXT, TEXT) TO anon, authenticated;

-- 2C. Dedicated Airbnb Cancellation RPC (Bypasses RLS safely when cancelling via Gmail or CSV)
CREATE OR REPLACE FUNCTION public.cancel_airbnb_from_gmail(
    p_confirmation_code TEXT,
    p_reason TEXT DEFAULT 'Cancelled on Airbnb',
    p_cancelled_at TIMESTAMPTZ DEFAULT NOW(),
    p_retention_amount NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_updated_id TEXT;
BEGIN
    UPDATE public.guest_register
    SET is_cancelled = TRUE,
        cancellation_reason = COALESCE(NULLIF(TRIM(p_reason), ''), 'Cancelled on Airbnb'),
        cancelled_at = COALESCE(cancelled_at, p_cancelled_at, NOW()),
        total_amount = CASE
            WHEN p_retention_amount IS NOT NULL AND p_retention_amount > 0 THEN p_retention_amount
            WHEN payment_status = 'Paid' AND COALESCE(airbnb_net_payout, total_amount, 0) > 0 THEN COALESCE(airbnb_net_payout, total_amount)
            ELSE 0
        END,
        per_day_rate = CASE
            WHEN p_retention_amount IS NOT NULL AND p_retention_amount > 0 THEN per_day_rate
            WHEN payment_status = 'Paid' AND COALESCE(airbnb_net_payout, total_amount, 0) > 0 THEN per_day_rate
            ELSE 0
        END,
        payment_status = CASE
            WHEN COALESCE(p_retention_amount, 0) > 0 THEN 'Paid'
            WHEN payment_status = 'Paid' AND COALESCE(airbnb_net_payout, total_amount, 0) > 0 THEN 'Paid'
            ELSE 'Cancelled'
        END,
        notes = TRIM(BOTH ' ' FROM COALESCE(notes, '') || ' [' || COALESCE(NULLIF(TRIM(p_reason), ''), 'Cancelled on Airbnb') || ']')
    WHERE (airbnb_confirmation_code = p_confirmation_code OR (booking_id = ('BK_ABNB_' || p_confirmation_code) AND airbnb_confirmation_code IS NULL))
      AND COALESCE(is_cancelled, FALSE) = FALSE
    RETURNING booking_id INTO v_updated_id;

    IF v_updated_id IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'cancelled', 'booking_id', v_updated_id);
    ELSE
        RETURN jsonb_build_object('status', 'not_found_or_already_cancelled', 'code', p_confirmation_code);
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_airbnb_from_gmail(TEXT, TEXT, TIMESTAMPTZ, NUMERIC) TO anon, authenticated;

-- 3. Direct Table Permissions & RLS Policy for Online-Airbnb Bookings
-- Enables direct REST API access (GET / POST / PATCH) for Google Apps Script without 42501 permission error
GRANT ALL ON TABLE public.guest_register TO anon;
GRANT ALL ON TABLE public.guest_register TO authenticated;
GRANT ALL ON TABLE public.payment_history TO anon;
GRANT ALL ON TABLE public.payment_history TO authenticated;

DROP POLICY IF EXISTS "Anon manage online channel bookings" ON public.guest_register;
CREATE POLICY "Anon manage online channel bookings" ON public.guest_register
    FOR ALL TO anon
    USING (booking_mode = 'Online-Airbnb' OR airbnb_confirmation_code IS NOT NULL OR synced_from_ical IS TRUE)
    WITH CHECK (booking_mode = 'Online-Airbnb' OR airbnb_confirmation_code IS NOT NULL OR synced_from_ical IS TRUE);

DROP POLICY IF EXISTS "Anon manage online channel payments" ON public.payment_history;
CREATE POLICY "Anon manage online channel payments" ON public.payment_history
    FOR ALL TO anon
    USING (payment_mode = 'Online-Airbnb')
    WITH CHECK (payment_mode = 'Online-Airbnb');

