-- ══════════════════════════════════════════════════════════════════════════════
-- TUHH FINAL GUEST_REGISTER ANON LOCKDOWN
-- (`employee_tasks`, `maintenance_log`, & `reminders` were already locked via
--  migration `crm_security_lock_internal_ops_anon`!)
--
-- Run this final script ONLY AFTER you update Airbnb Auto Sync in Google Apps
-- Script (signed in as praveensinghaws@gmail.com) with scripts/airbnb_gmail_sync.gs
-- and add AIRBNB_SYNC_SECRET under Apps Script -> Project Settings -> Script Properties.
-- ══════════════════════════════════════════════════════════════════════════════

REVOKE SELECT, UPDATE ON public.guest_register FROM anon;
DROP POLICY IF EXISTS "Public check availability" ON public.guest_register;
DROP POLICY IF EXISTS "tuhh_anon_update_active_guest_register" ON public.guest_register;
