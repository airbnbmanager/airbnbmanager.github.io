-- ══════════════════════════════════════════════════════════════════════════════
-- TUHH PHASE 3 STRICT LOCKDOWN (Run ONLY AFTER SUPABASE_SERVICE_ROLE_KEY is
-- added to /root/whatsapp-bot/.env on the Cloud VPS 103.169.176.42!)
-- Zero data deletion: only locks anonymous REST reads/updates once VPS backend
-- routes (/api/public/availability, /api/public/guest-bookings, /api/otp/*,
-- /api/public/submit-utr, /api/public/welcome-card) use service_role.
-- ══════════════════════════════════════════════════════════════════════════════

REVOKE SELECT, UPDATE ON public.guest_register FROM anon;
DROP POLICY IF EXISTS "Public check availability" ON public.guest_register;
DROP POLICY IF EXISTS "tuhh_anon_update_active_guest_register" ON public.guest_register;

REVOKE SELECT ON public.employee_tasks FROM anon;
DROP POLICY IF EXISTS "tuhh_anon_bot_read_tasks" ON public.employee_tasks;

REVOKE SELECT ON public.maintenance_log FROM anon;
DROP POLICY IF EXISTS "tuhh_anon_bot_read_maintenance" ON public.maintenance_log;

REVOKE SELECT ON public.reminders FROM anon;
DROP POLICY IF EXISTS "tuhh_anon_bot_read_reminders" ON public.reminders;
