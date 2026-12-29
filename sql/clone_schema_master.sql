-- ============================================================================
-- TUHH MASTER CLONE SCHEMA (AUTO-GENERATED DIRECTLY FROM LIVE SUPABASE)
-- Source Project: vxxmigdzimnrbbmkjzoa -> Target: praveensinghaws@gmail.com
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO postgres, service_role;

CREATE SEQUENCE IF NOT EXISTS public."reminders_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."investor_phones_id_seq" AS integer START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."laundry_items_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."laundry_records_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."laundry_record_items_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."laundry_vendors_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."laundry_payments_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."reimbursements_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."property_setup_categories_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."property_setup_expenses_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."cash_handovers_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."company_advances_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."cash_holders_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."cash_expenses_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."employee_tasks_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."attendance_log_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."salary_tracker_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."advance_tracker_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."payment_history_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."stock_transactions_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."expenses_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."property_default_expenses_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."maintenance_log_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."misc_expenses_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."pending_users_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."daily_expenses_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."property_shifts_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."chat_messages_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."notifications_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."flat_cleaning_log_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."whatsapp_log_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."whatsapp_templates_id_seq" AS integer START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."airbnb_payouts_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."user_activity_logs_id_seq" AS bigint START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public."user_page_visits_id_seq" AS bigint START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS private.immutable_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text NOT NULL,
  operation text NOT NULL CHECK (operation IN ('UPDATE', 'DELETE')),
  record_pk text,
  old_data jsonb NOT NULL,
  new_data jsonb,
  changed_by uuid,
  changed_by_email text,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_immutable_audit_table_time ON private.immutable_audit_log (table_name, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_immutable_audit_time ON private.immutable_audit_log (changed_at DESC);
ALTER TABLE private.immutable_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.immutable_audit_log FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public."advance_tracker" (
  "id" bigint DEFAULT nextval('advance_tracker_id_seq'::regclass) NOT NULL,
  "emp_id" text,
  "date_given" date DEFAULT CURRENT_DATE,
  "advance_amount" numeric DEFAULT 0,
  "reason" text,
  "repaid_amount" numeric DEFAULT 0,
  "notes" text,
  "repaid_date" date,
  "expense_type" text DEFAULT 'Advance'::text,
  "payment_mode" text DEFAULT 'Cash'::text,
  "deducted_in_month" text,
  "is_deducted" boolean DEFAULT false,
  "paid_by" text,
  CONSTRAINT "advance_tracker_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."advance_tracker" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."advance_tracker_backup_20260819" (
  "id" bigint,
  "emp_id" text,
  "date_given" date,
  "advance_amount" numeric,
  "reason" text,
  "repaid_amount" numeric,
  "notes" text,
  "repaid_date" date,
  "expense_type" text,
  "payment_mode" text
);
ALTER TABLE public."advance_tracker_backup_20260819" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."advance_tracker_backup_2026_08_19" (
  "id" bigint,
  "emp_id" text,
  "date_given" date,
  "advance_amount" numeric,
  "reason" text,
  "repaid_amount" numeric,
  "notes" text,
  "repaid_date" date,
  "expense_type" text,
  "payment_mode" text
);
ALTER TABLE public."advance_tracker_backup_2026_08_19" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."airbnb_payouts" (
  "id" bigint DEFAULT nextval('airbnb_payouts_id_seq'::regclass) NOT NULL,
  "payout_date" date NOT NULL,
  "amount" numeric NOT NULL,
  "reference" text,
  "synced_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "airbnb_payouts_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."airbnb_payouts" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."app_settings" (
  "key" text NOT NULL,
  "value" text,
  "description" text,
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "app_settings_pkey" PRIMARY KEY (key)
);
ALTER TABLE public."app_settings" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."attendance_log" (
  "id" bigint DEFAULT nextval('attendance_log_id_seq'::regclass) NOT NULL,
  "att_date" date DEFAULT CURRENT_DATE NOT NULL,
  "emp_id" text,
  "status" text,
  "notes" text,
  CONSTRAINT "attendance_log_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."attendance_log" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_expenses" (
  "id" bigint DEFAULT nextval('cash_expenses_id_seq'::regclass) NOT NULL,
  "paid_by" text NOT NULL,
  "amount" numeric NOT NULL,
  "category" text,
  "linked_id" bigint,
  "linked_type" text,
  "paid_to" text,
  "expense_date" date NOT NULL,
  "notes" text,
  "photo_url" text,
  "created_by" uuid,
  "created_at" timestamp without time zone DEFAULT now(),
  "source" text DEFAULT 'guest_cash'::text,
  CONSTRAINT "cash_expenses_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."cash_expenses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_expenses_backup_20260819" (
  "id" bigint,
  "paid_by" text,
  "amount" numeric,
  "category" text,
  "linked_id" bigint,
  "linked_type" text,
  "paid_to" text,
  "expense_date" date,
  "notes" text,
  "photo_url" text,
  "created_by" uuid,
  "created_at" timestamp without time zone,
  "source" text
);
ALTER TABLE public."cash_expenses_backup_20260819" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_expenses_backup_2026_08_19" (
  "id" bigint,
  "paid_by" text,
  "amount" numeric,
  "category" text,
  "linked_id" bigint,
  "linked_type" text,
  "paid_to" text,
  "expense_date" date,
  "notes" text,
  "photo_url" text,
  "created_by" uuid,
  "created_at" timestamp without time zone,
  "source" text
);
ALTER TABLE public."cash_expenses_backup_2026_08_19" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_handovers" (
  "id" bigint DEFAULT nextval('cash_handovers_id_seq'::regclass) NOT NULL,
  "handover_date" date DEFAULT CURRENT_DATE,
  "from_person" text NOT NULL,
  "to_person" text NOT NULL,
  "amount" numeric NOT NULL,
  "payment_ids" text[],
  "notes" text,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "cash_handovers_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."cash_handovers" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_handovers_backup_20260819" (
  "id" bigint,
  "handover_date" date,
  "from_person" text,
  "to_person" text,
  "amount" numeric,
  "payment_ids" text[],
  "notes" text,
  "created_by" text,
  "created_at" timestamp with time zone
);
ALTER TABLE public."cash_handovers_backup_20260819" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_handovers_backup_2026_08_19" (
  "id" bigint,
  "handover_date" date,
  "from_person" text,
  "to_person" text,
  "amount" numeric,
  "payment_ids" text[],
  "notes" text,
  "created_by" text,
  "created_at" timestamp with time zone
);
ALTER TABLE public."cash_handovers_backup_2026_08_19" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."cash_holders" (
  "id" bigint DEFAULT nextval('cash_holders_id_seq'::regclass) NOT NULL,
  "name" text NOT NULL,
  "type" text NOT NULL,
  "is_active" boolean DEFAULT true,
  "spending_limit" numeric DEFAULT 0,
  "created_at" timestamp without time zone DEFAULT now(),
  CONSTRAINT "cash_holders_name_key" UNIQUE (name),
  CONSTRAINT "cash_holders_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."cash_holders" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."chat_messages" (
  "id" bigint DEFAULT nextval('chat_messages_id_seq'::regclass) NOT NULL,
  "user_id" uuid,
  "user_name" text NOT NULL,
  "message" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "chat_type" text DEFAULT 'group'::text,
  "property_id" text,
  "recipient_user_id" uuid,
  "image_path" text,
  "expires_at" timestamp with time zone,
  CONSTRAINT "chat_messages_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."chat_messages" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS chat_messages_created_idx ON public.chat_messages USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_dm ON public.chat_messages USING btree (chat_type, user_id, recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_type_prop ON public.chat_messages USING btree (chat_type, property_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public."company_advances" (
  "id" bigint DEFAULT nextval('company_advances_id_seq'::regclass) NOT NULL,
  "advance_date" date DEFAULT CURRENT_DATE,
  "amount_given" numeric NOT NULL,
  "given_by" text NOT NULL,
  "given_to" text DEFAULT 'Praveen'::text,
  "purpose" text,
  "amount_spent" numeric DEFAULT 0,
  "amount_returned" numeric DEFAULT 0,
  "status" text DEFAULT 'Active'::text,
  "reconciled_date" date,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "recon_status" text DEFAULT 'pending'::text,
  "reconciled_at" timestamp with time zone,
  "payment_source" text DEFAULT 'COMPANY'::text,
  "claim_status" text DEFAULT 'unclaimed'::text,
  CONSTRAINT "company_advances_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."company_advances" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."company_config" (
  "id" integer DEFAULT 1 NOT NULL,
  "business_name" text DEFAULT 'The Unique Haven Homes Stay'::text,
  "website_url" text DEFAULT 'https://uniquehavenhomesstay.com'::text,
  "google_review_url" text DEFAULT ''::text,
  "airbnb_host_url" text DEFAULT ''::text,
  "discount_percent" integer DEFAULT 10,
  "updated_at" timestamp with time zone DEFAULT now(),
  "updated_by" uuid,
  "owner_phone_1" text DEFAULT '9450055554'::text,
  "owner_phone_2" text DEFAULT '8299600709'::text,
  "owner_phone_3" text DEFAULT ''::text,
  CONSTRAINT "company_config_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."company_config" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."coupon_codes" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL,
  "discount_type" text DEFAULT 'percent'::text,
  "discount_value" numeric DEFAULT 0 NOT NULL,
  "min_nights" integer DEFAULT 1,
  "max_discount" numeric,
  "valid_from" date,
  "valid_to" date,
  "is_active" boolean DEFAULT true,
  "usage_count" integer DEFAULT 0,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "coupon_codes_code_key" UNIQUE (code),
  CONSTRAINT "coupon_codes_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."coupon_codes" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."daily_expenses" (
  "id" bigint GENERATED BY DEFAULT AS IDENTITY,
  "expense_date" date DEFAULT CURRENT_DATE,
  "description" text NOT NULL,
  "amount" numeric DEFAULT 0,
  "category" text DEFAULT 'General'::text,
  "room_id" text,
  "emp_id" text,
  "paid_to" text,
  "payment_mode" text DEFAULT 'Cash'::text,
  "receipt_photo" text,
  "notes" text,
  "created_by" text,
  CONSTRAINT "daily_expenses_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."daily_expenses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."daily_expenses_backup_laundry_cleanup_20260820" (
  "id" bigint,
  "expense_date" date,
  "description" text,
  "amount" numeric,
  "category" text,
  "room_id" text,
  "emp_id" text,
  "paid_to" text,
  "payment_mode" text,
  "receipt_photo" text,
  "notes" text,
  "created_by" text
);
ALTER TABLE public."daily_expenses_backup_laundry_cleanup_20260820" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."employee_tasks" (
  "id" bigint DEFAULT nextval('employee_tasks_id_seq'::regclass) NOT NULL,
  "emp_id" text,
  "task_description" text,
  "assigned_date" date DEFAULT CURRENT_DATE,
  "status" text DEFAULT 'Pending'::text,
  "notes" text,
  "room_id" text,
  "task_type" text DEFAULT 'Other'::text,
  "priority" text DEFAULT 'Normal'::text,
  "created_by" uuid,
  "verification_status" text DEFAULT 'verified'::text,
  "verified_by" uuid,
  "verified_at" timestamp with time zone,
  "rejection_reason" text,
  CONSTRAINT "employee_tasks_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."employee_tasks" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_et_pending ON public.employee_tasks USING btree (verification_status) WHERE (verification_status = 'pending'::text);

CREATE TABLE IF NOT EXISTS public."employees" (
  "emp_id" text NOT NULL,
  "name" text NOT NULL,
  "phone" text,
  "role" text,
  "assigned_rooms" text,
  "joining_date" date,
  "monthly_salary" numeric,
  "status" text DEFAULT 'Active'::text,
  "notes" text,
  "id_proof_type" text,
  "id_proof_no" text,
  "id_proof_photo_path" text,
  "address" text,
  "emergency_contact" text,
  "id_proof_photo_front" text,
  "id_proof_photo_back" text,
  "daily_wage" numeric DEFAULT 0,
  "employee_type" text DEFAULT 'Monthly'::text,
  "property_role" text DEFAULT 'Staff'::text,
  "shift" text DEFAULT 'day'::text,
  "in_whatsapp_template" boolean DEFAULT false,
  "whatsapp_display_role" text,
  "salary_type" text DEFAULT 'Monthly'::text,
  "per_day_rate" numeric DEFAULT 0,
  "per_flat_rate" numeric DEFAULT 0,
  "is_active" boolean DEFAULT true,
  CONSTRAINT "employees_pkey" PRIMARY KEY (emp_id)
);
ALTER TABLE public."employees" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."expense_categories" (
  "category_id" text NOT NULL,
  "category_name" text NOT NULL,
  "default_monthly_amount" numeric,
  "notes" text,
  CONSTRAINT "expense_categories_pkey" PRIMARY KEY (category_id)
);
ALTER TABLE public."expense_categories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."expenses" (
  "id" bigint DEFAULT nextval('expenses_id_seq'::regclass) NOT NULL,
  "category_id" text,
  "month" text,
  "amount" numeric DEFAULT 0,
  "entry_date" date DEFAULT CURRENT_DATE,
  "notes" text,
  "room_id" text,
  "created_by" uuid,
  "paid_by" text,
  "payment_mode" text,
  "payment_source" text DEFAULT 'COMPANY'::text,
  CONSTRAINT "expenses_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."expenses" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_expenses_created_by ON public.expenses USING btree (created_by);

CREATE TABLE IF NOT EXISTS public."flat_cleaning_log" (
  "id" bigint DEFAULT nextval('flat_cleaning_log_id_seq'::regclass) NOT NULL,
  "emp_id" text NOT NULL,
  "clean_date" date NOT NULL,
  "flats_cleaned" integer DEFAULT 0,
  "rate_per_flat" numeric DEFAULT 0,
  "amount" numeric GENERATED ALWAYS AS ((flats_cleaned)::numeric * rate_per_flat) STORED,
  "notes" text,
  "created_at" timestamp without time zone DEFAULT now(),
  CONSTRAINT "flat_cleaning_log_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."flat_cleaning_log" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."flats_status" (
  "room_id" text NOT NULL,
  "status" text DEFAULT 'Free'::text,
  "cleaning_status" text DEFAULT 'Clean'::text,
  "issue" text,
  "last_cleaned" date,
  "notes" text,
  "last_checkout" date,
  "cleaning_refused_reason" text,
  "cleaning_refused_by" uuid,
  "cleaning_refused_at" timestamp without time zone,
  CONSTRAINT "flats_status_pkey" PRIMARY KEY (room_id)
);
ALTER TABLE public."flats_status" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."gst_invoices" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "invoice_no" text NOT NULL,
  "booking_id" text,
  "guest_name" text,
  "guest_gstin" text,
  "room_id" text,
  "subtotal" numeric DEFAULT 0,
  "cgst" numeric DEFAULT 0,
  "sgst" numeric DEFAULT 0,
  "igst" numeric DEFAULT 0,
  "total_amount" numeric DEFAULT 0,
  "invoice_date" date DEFAULT CURRENT_DATE,
  "payload" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "gst_invoices_invoice_no_key" UNIQUE (invoice_no),
  CONSTRAINT "gst_invoices_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."gst_invoices" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."guest_register" (
  "booking_id" text NOT NULL,
  "guest_name" text,
  "phone" text,
  "id_proof_type" text,
  "id_proof_no" text,
  "id_proof_photo_path" text,
  "room_id" text,
  "booking_mode" text DEFAULT 'Offline'::text,
  "gross_amount" numeric,
  "platform_fee" numeric DEFAULT 0,
  "check_in" date,
  "check_out" date,
  "guests" integer,
  "total_amount" numeric DEFAULT 0,
  "payment_status" text,
  "notes" text,
  "booked_by" text,
  "id_proof_photo_paths" text,
  "source_room_id" text,
  "parent_booking_id" text,
  "stay_group_id" text,
  "per_day_rate" numeric DEFAULT 0,
  "check_in_time" text DEFAULT '14:00'::text,
  "check_out_time" text DEFAULT '11:00'::text,
  "has_vehicle" boolean DEFAULT false,
  "vehicle_name" text,
  "vehicle_number" text,
  "id_proof_front_paths" text,
  "id_proof_back_paths" text,
  "checkout_confirmed" boolean DEFAULT true,
  "checkout_reminder_sent" boolean DEFAULT false,
  "vehicle_photo_path" text,
  "created_by" uuid,
  "verification_status" text DEFAULT 'verified'::text,
  "verified_by" uuid,
  "verified_at" timestamp with time zone,
  "rejection_reason" text,
  "airbnb_confirmation_code" text,
  "is_cancelled" boolean DEFAULT false,
  "cancelled_at" timestamp with time zone,
  "cancelled_by" uuid,
  "cancellation_reason" text,
  "refund_amount" numeric DEFAULT 0,
  "is_vip" boolean DEFAULT false,
  "airbnb_booking_date" date,
  "airbnb_cleaning_fee" numeric DEFAULT 0,
  "airbnb_service_fee" numeric DEFAULT 0,
  "airbnb_tax_withheld" numeric DEFAULT 0,
  "airbnb_net_payout" numeric DEFAULT 0,
  "linked_booking_id" text,
  "is_review_booking" boolean DEFAULT false,
  "show_to_investor" boolean DEFAULT true,
  "hide_reason" text,
  "ical_uid" text,
  "synced_from_ical" boolean DEFAULT false,
  "client_rating" text,
  "rating_notes" text,
  "rated_at" timestamp without time zone,
  "rated_by" uuid,
  "discount_amount" numeric DEFAULT 0,
  "security_deposit_amount" numeric DEFAULT 0,
  "security_deposit_status" text DEFAULT 'none'::text,
  "security_deposit_mode" text,
  "security_deposit_received_by" text,
  "security_deposit_received_date" date,
  "security_deposit_refund_date" date,
  "security_deposit_refund_amount" numeric DEFAULT 0,
  "security_deposit_refund_mode" text,
  "security_deposit_refunded_by" text,
  "security_deposit_deducted_amount" numeric DEFAULT 0,
  CONSTRAINT "guest_register_airbnb_confirmation_code_key" UNIQUE (airbnb_confirmation_code),
  CONSTRAINT "guest_register_ical_uid_key" UNIQUE (ical_uid),
  CONSTRAINT "guest_register_pkey" PRIMARY KEY (booking_id)
);
ALTER TABLE public."guest_register" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_gr_vip ON public.guest_register USING btree (is_vip) WHERE (is_vip = true);
CREATE INDEX IF NOT EXISTS idx_guest_rating ON public.guest_register USING btree (phone, client_rating);
CREATE INDEX IF NOT EXISTS idx_gr_pending ON public.guest_register USING btree (verification_status) WHERE (verification_status = 'pending'::text);
CREATE INDEX IF NOT EXISTS idx_gr_cancelled ON public.guest_register USING btree (is_cancelled) WHERE (is_cancelled = true);
CREATE INDEX IF NOT EXISTS idx_guest_register_created_by ON public.guest_register USING btree (created_by);
CREATE INDEX IF NOT EXISTS idx_gr_airbnb_code ON public.guest_register USING btree (airbnb_confirmation_code);

CREATE TABLE IF NOT EXISTS public."guest_reviews" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "booking_id" text,
  "room_id" text,
  "guest_name" text,
  "guest_phone" text,
  "rating" integer,
  "comment" text,
  "is_public" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  "property_slug" text,
  "city" text,
  "mention" text,
  CONSTRAINT "guest_reviews_pkey" PRIMARY KEY (id),
  CONSTRAINT "guest_reviews_rating_check" CHECK (rating >= 1 AND rating <= 5)
);
ALTER TABLE public."guest_reviews" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."investor_phones" (
  "id" integer DEFAULT nextval('investor_phones_id_seq'::regclass) NOT NULL,
  "investor_id" text,
  "phone" text,
  "label" text,
  "is_primary" boolean DEFAULT false,
  CONSTRAINT "investor_phones_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."investor_phones" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."investor_properties" (
  "investor_id" text NOT NULL,
  "room_id" text NOT NULL,
  "share_percent" numeric(5,2) DEFAULT 0,
  "is_active" boolean DEFAULT true,
  "added_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "investor_properties_pkey" PRIMARY KEY (investor_id, room_id)
);
ALTER TABLE public."investor_properties" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."investors" (
  "investor_id" text NOT NULL,
  "name" text NOT NULL,
  "phone" text,
  "notes" text,
  "revenue_share_pct" numeric DEFAULT 70,
  "email" text,
  "property_id" text,
  "investment_amount" numeric DEFAULT 0,
  "share_type" text DEFAULT 'percentage'::text,
  "join_date" date,
  "updated_at" timestamp without time zone,
  "phone_2" text,
  "phone_3" text,
  "phone_2_label" text DEFAULT 'Alternate'::text,
  "phone_3_label" text DEFAULT 'Alternate'::text,
  CONSTRAINT "investors_pkey" PRIMARY KEY (investor_id)
);
ALTER TABLE public."investors" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."laundry_items" (
  "id" bigint DEFAULT nextval('laundry_items_id_seq'::regclass) NOT NULL,
  "item_name" text NOT NULL,
  "default_rate" numeric DEFAULT 0,
  "active" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "laundry_items_item_name_key" UNIQUE (item_name),
  CONSTRAINT "laundry_items_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."laundry_items" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."laundry_payments" (
  "id" bigint DEFAULT nextval('laundry_payments_id_seq'::regclass) NOT NULL,
  "record_id" bigint,
  "amount" numeric NOT NULL,
  "payment_date" date DEFAULT CURRENT_DATE NOT NULL,
  "payment_mode" text DEFAULT 'Cash'::text,
  "notes" text,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "bill_photo" text,
  "payment_photo" text,
  "claim_status" text DEFAULT 'not_claimed'::text,
  "claim_date" date,
  "claim_received_date" date,
  "claim_notes" text,
  "claimed_at" timestamp with time zone,
  "received_at" timestamp with time zone,
  "payment_source" text DEFAULT 'COMPANY'::text,
  CONSTRAINT "laundry_payments_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."laundry_payments" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."laundry_record_items" (
  "id" bigint DEFAULT nextval('laundry_record_items_id_seq'::regclass) NOT NULL,
  "record_id" bigint,
  "item_id" bigint,
  "quantity" integer DEFAULT 1 NOT NULL,
  "rate" numeric DEFAULT 0 NOT NULL,
  "subtotal" numeric GENERATED ALWAYS AS ((quantity)::numeric * rate) STORED,
  CONSTRAINT "laundry_record_items_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."laundry_record_items" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."laundry_records" (
  "id" bigint DEFAULT nextval('laundry_records_id_seq'::regclass) NOT NULL,
  "record_date" date DEFAULT CURRENT_DATE NOT NULL,
  "room_id" text,
  "vendor_name" text,
  "total_amount" numeric DEFAULT 0,
  "payment_mode" text DEFAULT 'Cash'::text,
  "payment_status" text DEFAULT 'Pending'::text,
  "paid_amount" numeric DEFAULT 0,
  "notes" text,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "bill_photo" text,
  "payment_source" text DEFAULT 'COMPANY'::text,
  CONSTRAINT "laundry_records_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."laundry_records" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."laundry_vendors" (
  "id" bigint DEFAULT nextval('laundry_vendors_id_seq'::regclass) NOT NULL,
  "vendor_name" text NOT NULL,
  "phone" text,
  "address" text,
  "active" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "laundry_vendors_pkey" PRIMARY KEY (id),
  CONSTRAINT "laundry_vendors_vendor_name_key" UNIQUE (vendor_name)
);
ALTER TABLE public."laundry_vendors" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."leads" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text,
  "phone" text,
  "email" text,
  "source" text DEFAULT 'website'::text,
  "preferred_room_id" text,
  "check_in" date,
  "check_out" date,
  "guests" integer DEFAULT 2,
  "status" text DEFAULT 'new'::text,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "guest_name" text,
  "interested_property" text,
  CONSTRAINT "leads_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."leads" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."maintenance_log" (
  "id" bigint GENERATED BY DEFAULT AS IDENTITY,
  "room_id" text,
  "issue_type" text,
  "description" text,
  "cost" numeric DEFAULT 0,
  "status" text DEFAULT 'Pending'::text,
  "reported_date" date DEFAULT CURRENT_DATE,
  "resolved_date" date,
  "notes" text,
  "created_by" uuid,
  "priority" text DEFAULT 'Normal'::text,
  "assigned_to" text,
  "vendor_name" text,
  "photo_before" text,
  "photo_after" text,
  "payment_status" text DEFAULT 'Unpaid'::text,
  "paid_by" text,
  "payment_mode" text,
  "payment_date" date,
  "bill_photos" text[],
  "payment_photo" text,
  "claim_status" text DEFAULT 'not_claimed'::text,
  "claimed_at" timestamp with time zone,
  "received_at" timestamp with time zone,
  "payment_source" text DEFAULT 'COMPANY'::text,
  CONSTRAINT "maintenance_log_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."maintenance_log" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_maintenance_created_by ON public.maintenance_log USING btree (created_by);

CREATE TABLE IF NOT EXISTS public."misc_expenses" (
  "id" bigint GENERATED BY DEFAULT AS IDENTITY,
  "description" text NOT NULL,
  "amount" numeric DEFAULT 0,
  "category" text DEFAULT 'Other'::text,
  "expense_date" date DEFAULT CURRENT_DATE,
  "paid_to" text,
  "room_id" text,
  "receipt_url" text,
  "notes" text,
  CONSTRAINT "misc_expenses_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."misc_expenses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."notifications" (
  "id" bigint DEFAULT nextval('notifications_id_seq'::regclass) NOT NULL,
  "user_id" uuid,
  "type" text NOT NULL,
  "icon" text DEFAULT '🔔'::text,
  "title" text NOT NULL,
  "message" text,
  "page" text,
  "data" jsonb,
  "is_read" boolean DEFAULT false,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "notifications_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."notifications" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications USING btree (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications USING btree (created_at DESC);

CREATE TABLE IF NOT EXISTS public."payment_history" (
  "id" bigint DEFAULT nextval('payment_history_id_seq'::regclass) NOT NULL,
  "booking_id" text,
  "amount" numeric NOT NULL,
  "payment_date" date DEFAULT CURRENT_DATE,
  "paid_at" timestamp with time zone DEFAULT now(),
  "payment_mode" text,
  "notes" text,
  "created_by" uuid,
  "verification_status" text DEFAULT 'verified'::text,
  "verified_by" uuid,
  "verified_at" timestamp with time zone,
  "rejection_reason" text,
  "received_by" text,
  "received_by_type" text DEFAULT 'employee'::text,
  "handover_status" text DEFAULT 'in_hand'::text,
  CONSTRAINT "payment_history_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."payment_history" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_payment_history_created_by ON public.payment_history USING btree (created_by);
CREATE INDEX IF NOT EXISTS idx_ph_pending ON public.payment_history USING btree (verification_status) WHERE (verification_status = 'pending'::text);

CREATE TABLE IF NOT EXISTS public."pending_users" (
  "id" bigint GENERATED BY DEFAULT AS IDENTITY,
  "user_id" uuid,
  "email" text,
  "full_name" text,
  "auth_provider" text,
  "requested_at" timestamp with time zone DEFAULT now(),
  "status" text DEFAULT 'Pending'::text,
  CONSTRAINT "pending_users_pkey" PRIMARY KEY (id),
  CONSTRAINT "pending_users_user_id_key" UNIQUE (user_id)
);
ALTER TABLE public."pending_users" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."profiles" (
  "user_id" uuid NOT NULL,
  "role" text DEFAULT 'employee'::text NOT NULL,
  "emp_id" text,
  "investor_id" text,
  "display_name" text,
  "auth_provider" text DEFAULT 'email'::text,
  "avatar_url" text,
  "is_approved" boolean DEFAULT false,
  "requested_role" text,
  "last_seen" timestamp with time zone,
  CONSTRAINT "profiles_pkey" PRIMARY KEY (user_id)
);
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."property_default_expenses" (
  "id" bigint GENERATED BY DEFAULT AS IDENTITY,
  "room_id" text,
  "expense_name" text NOT NULL,
  "default_amount" numeric DEFAULT 0,
  "is_fixed" boolean DEFAULT true,
  "notes" text,
  "payment_source" text DEFAULT 'UHHS-OD'::text,
  CONSTRAINT "property_default_expenses_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."property_default_expenses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."property_setup_categories" (
  "id" bigint DEFAULT nextval('property_setup_categories_id_seq'::regclass) NOT NULL,
  "category_name" text NOT NULL,
  "icon" text DEFAULT '📦'::text,
  "active" boolean DEFAULT true,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "property_setup_categories_category_name_key" UNIQUE (category_name),
  CONSTRAINT "property_setup_categories_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."property_setup_categories" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."property_setup_expenses" (
  "id" bigint DEFAULT nextval('property_setup_expenses_id_seq'::regclass) NOT NULL,
  "room_id" text NOT NULL,
  "category_id" bigint,
  "expense_date" date DEFAULT CURRENT_DATE,
  "amount" numeric DEFAULT 0 NOT NULL,
  "paid_amount" numeric DEFAULT 0,
  "vendor_name" text,
  "payment_mode" text DEFAULT 'Cash'::text,
  "payment_status" text DEFAULT 'Pending'::text,
  "description" text,
  "warranty_months" integer DEFAULT 0,
  "warranty_expires" date,
  "receipt_photo" text,
  "notes" text,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "property_setup_expenses_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."property_setup_expenses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."property_shifts" (
  "id" bigint GENERATED BY DEFAULT AS IDENTITY,
  "room_id" text NOT NULL,
  "emp_id" text NOT NULL,
  "shift_type" text DEFAULT 'Day'::text NOT NULL,
  "shift_start" text DEFAULT '08:00'::text,
  "shift_end" text DEFAULT '20:00'::text,
  "contact_role" text DEFAULT 'Caretaker'::text,
  "is_active" boolean DEFAULT true,
  "notes" text,
  CONSTRAINT "property_shifts_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."property_shifts" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."reimbursements" (
  "id" bigint DEFAULT nextval('reimbursements_id_seq'::regclass) NOT NULL,
  "expense_date" date DEFAULT CURRENT_DATE NOT NULL,
  "category" text NOT NULL,
  "description" text NOT NULL,
  "amount" numeric NOT NULL,
  "paid_by" text,
  "claim_from" text DEFAULT 'Owner'::text,
  "from_property" text,
  "to_property" text,
  "receipt_photo" text,
  "notes" text,
  "status" text DEFAULT 'Pending'::text,
  "claimed_date" date,
  "received_date" date,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "company_advance_id" bigint,
  "payment_source" text DEFAULT 'own_money'::text,
  "consumed_payment_ids" text[],
  "company_portion" numeric DEFAULT 0,
  "own_portion" numeric DEFAULT 0,
  "source" text DEFAULT 'own_money'::text,
  "claimed_at" timestamp with time zone,
  "received_at" timestamp with time zone,
  CONSTRAINT "reimbursements_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."reimbursements" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."reminders" (
  "id" bigint DEFAULT nextval('reminders_id_seq'::regclass) NOT NULL,
  "booking_id" text NOT NULL,
  "reminder_type" text NOT NULL,
  "reminder_time" timestamp with time zone NOT NULL,
  "reminder_note" text,
  "amount" numeric DEFAULT 0,
  "is_resolved" boolean DEFAULT false,
  "resolved_at" timestamp with time zone,
  "resolved_by" uuid,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now(),
  "assigned_to" text[] DEFAULT '{}'::text[],
  CONSTRAINT "reminders_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."reminders" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_reminders_pending ON public.reminders USING btree (is_resolved, reminder_time) WHERE (is_resolved = false);
CREATE INDEX IF NOT EXISTS idx_reminders_booking ON public.reminders USING btree (booking_id);

CREATE TABLE IF NOT EXISTS public."rooms" (
  "room_id" text NOT NULL,
  "property_name" text,
  "address" text,
  "unit_type" text,
  "unit_no" text NOT NULL,
  "floor" text,
  "nickname" text,
  "rent_per_night" numeric,
  "max_guests" integer,
  "mode" text DEFAULT 'On'::text,
  "bookable" boolean DEFAULT true,
  "notes" text,
  "checkin_manager" text,
  "map_link" text,
  "caretaker_phone" text,
  "whatsapp_message_template" text,
  "caretaker_name" text,
  "lock_type" text DEFAULT 'Physical'::text,
  "key_number" text,
  "directions" text,
  "landmarks" text,
  "floor_info" text,
  "building_name" text,
  "caretaker_emp_id" text,
  "checkin_manager_emp_id" text,
  "wifi_ssid" text,
  "wifi_password" text,
  "whatsapp_group_link" text,
  "whatsapp_group_name" text,
  "airbnb_ical_url" text,
  CONSTRAINT "rooms_pkey" PRIMARY KEY (room_id)
);
ALTER TABLE public."rooms" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."salary_tracker" (
  "id" bigint DEFAULT nextval('salary_tracker_id_seq'::regclass) NOT NULL,
  "emp_id" text,
  "month" text,
  "salary_due" numeric DEFAULT 0,
  "salary_paid" numeric DEFAULT 0,
  "payment_date" date,
  "payment_mode" text,
  "notes" text,
  "is_opening_balance" boolean DEFAULT false,
  "paid_by" text,
  "linked_expense_id" bigint,
  CONSTRAINT "salary_tracker_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."salary_tracker" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."salary_tracker_backup_20260819" (
  "id" bigint,
  "emp_id" text,
  "month" text,
  "salary_due" numeric,
  "salary_paid" numeric,
  "payment_date" date,
  "payment_mode" text,
  "notes" text,
  "is_opening_balance" boolean,
  "paid_by" text,
  "linked_expense_id" bigint
);
ALTER TABLE public."salary_tracker_backup_20260819" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."salary_tracker_backup_2026_08_19" (
  "id" bigint,
  "emp_id" text,
  "month" text,
  "salary_due" numeric,
  "salary_paid" numeric,
  "payment_date" date,
  "payment_mode" text,
  "notes" text,
  "is_opening_balance" boolean,
  "paid_by" text,
  "linked_expense_id" bigint
);
ALTER TABLE public."salary_tracker_backup_2026_08_19" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."stock_transactions" (
  "id" bigint DEFAULT nextval('stock_transactions_id_seq'::regclass) NOT NULL,
  "item_id" text,
  "room_id" text,
  "txn_type" text,
  "quantity" numeric,
  "cost" numeric,
  "txn_date" date DEFAULT CURRENT_DATE,
  "notes" text,
  "received_by" text,
  "purpose" text,
  CONSTRAINT "stock_transactions_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."stock_transactions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."store_items" (
  "item_id" text NOT NULL,
  "item_name" text NOT NULL,
  "category" text,
  "unit" text,
  "reorder_level" numeric DEFAULT 0,
  "notes" text,
  CONSTRAINT "store_items_pkey" PRIMARY KEY (item_id)
);
ALTER TABLE public."store_items" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."uhhs_od_account" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "transaction_date" date DEFAULT CURRENT_DATE,
  "description" text,
  "amount" numeric(12,2) NOT NULL,
  "transaction_type" text NOT NULL,
  "payment_mode" text DEFAULT 'UPI'::text,
  "received_from" text,
  "reference_note" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "uhhs_od_account_payment_mode_check" CHECK (payment_mode = ANY (ARRAY['UPI'::text, 'CASH'::text, 'BANK'::text, 'OTHER'::text])),
  CONSTRAINT "uhhs_od_account_pkey" PRIMARY KEY (id),
  CONSTRAINT "uhhs_od_account_transaction_type_check" CHECK (transaction_type = ANY (ARRAY['INFLOW'::text, 'OUTFLOW'::text]))
);
ALTER TABLE public."uhhs_od_account" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_uhhs_od_type ON public.uhhs_od_account USING btree (transaction_type);
CREATE INDEX IF NOT EXISTS idx_uhhs_od_date ON public.uhhs_od_account USING btree (transaction_date);

CREATE TABLE IF NOT EXISTS public."user_activity_logs" (
  "id" bigint DEFAULT nextval('user_activity_logs_id_seq'::regclass) NOT NULL,
  "user_id" text NOT NULL,
  "display_name" text,
  "role" text,
  "email" text,
  "log_date" date DEFAULT CURRENT_DATE NOT NULL,
  "login_count" integer DEFAULT 1,
  "active_seconds" integer DEFAULT 0,
  "first_login_at" timestamp with time zone DEFAULT now(),
  "last_active_at" timestamp with time zone DEFAULT now(),
  "device_info" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "user_activity_logs_pkey" PRIMARY KEY (id),
  CONSTRAINT "user_activity_logs_user_id_log_date_key" UNIQUE (user_id, log_date)
);
ALTER TABLE public."user_activity_logs" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."user_page_visits" (
  "id" bigint DEFAULT nextval('user_page_visits_id_seq'::regclass) NOT NULL,
  "user_id" text NOT NULL,
  "display_name" text,
  "role" text,
  "email" text,
  "page" text NOT NULL,
  "device" text,
  "visited_at" timestamp with time zone DEFAULT now(),
  "visit_date" date DEFAULT CURRENT_DATE NOT NULL,
  "month_str" text DEFAULT to_char((CURRENT_DATE)::timestamp with time zone, 'YYYY-MM'::text) NOT NULL,
  CONSTRAINT "user_page_visits_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."user_page_visits" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."whatsapp_config" (
  "id" integer DEFAULT 1 NOT NULL,
  "auto_send_enabled" boolean DEFAULT false,
  "dry_run_mode" boolean DEFAULT true,
  "send_welcome" boolean DEFAULT true,
  "send_arrival" boolean DEFAULT true,
  "send_checkout" boolean DEFAULT true,
  "arrival_before_minutes" integer DEFAULT 60,
  "checkout_send_hour" integer DEFAULT 8,
  "api_phone_id" text,
  "api_token" text,
  "api_business_id" text,
  "api_url" text DEFAULT 'https://graph.facebook.com/v18.0'::text,
  "updated_at" timestamp with time zone DEFAULT now(),
  "updated_by" uuid,
  CONSTRAINT "whatsapp_config_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."whatsapp_config" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public."whatsapp_log" (
  "id" bigint DEFAULT nextval('whatsapp_log_id_seq'::regclass) NOT NULL,
  "booking_id" text,
  "guest_name" text,
  "phone" text NOT NULL,
  "template_name" text NOT NULL,
  "message_preview" text,
  "status" text DEFAULT 'pending'::text,
  "is_dry_run" boolean DEFAULT false,
  "triggered_by" text DEFAULT 'auto'::text,
  "triggered_by_user" uuid,
  "api_response" jsonb,
  "error_message" text,
  "sent_at" timestamp with time zone DEFAULT now(),
  "created_at" timestamp with time zone DEFAULT now(),
  "gateway_used" text,
  CONSTRAINT "whatsapp_log_pkey" PRIMARY KEY (id)
);
ALTER TABLE public."whatsapp_log" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_wa_log_booking_template_sent ON public.whatsapp_log USING btree (booking_id, template_name, sent_at DESC) WHERE (status = 'sent'::text);
CREATE INDEX IF NOT EXISTS idx_wa_log_template ON public.whatsapp_log USING btree (template_name);
CREATE INDEX IF NOT EXISTS idx_wa_log_booking ON public.whatsapp_log USING btree (booking_id);
CREATE INDEX IF NOT EXISTS idx_wa_log_status ON public.whatsapp_log USING btree (status);
CREATE INDEX IF NOT EXISTS idx_wa_log_sent ON public.whatsapp_log USING btree (sent_at DESC);

CREATE TABLE IF NOT EXISTS public."whatsapp_templates" (
  "id" integer DEFAULT nextval('whatsapp_templates_id_seq'::regclass) NOT NULL,
  "template_name" text NOT NULL,
  "display_name" text NOT NULL,
  "category" text DEFAULT 'MARKETING'::text,
  "language" text DEFAULT 'en'::text,
  "auto_send" boolean DEFAULT false,
  "trigger_event" text,
  "body_text" text NOT NULL,
  "variables" jsonb,
  "meta_approved" boolean DEFAULT false,
  "is_active" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "whatsapp_templates_pkey" PRIMARY KEY (id),
  CONSTRAINT "whatsapp_templates_template_name_key" UNIQUE (template_name)
);
ALTER TABLE public."whatsapp_templates" ENABLE ROW LEVEL SECURITY;

ALTER SEQUENCE IF EXISTS public."advance_tracker_id_seq" OWNED BY public."advance_tracker"."id";
ALTER SEQUENCE IF EXISTS public."airbnb_payouts_id_seq" OWNED BY public."airbnb_payouts"."id";
ALTER SEQUENCE IF EXISTS public."attendance_log_id_seq" OWNED BY public."attendance_log"."id";
ALTER SEQUENCE IF EXISTS public."cash_expenses_id_seq" OWNED BY public."cash_expenses"."id";
ALTER SEQUENCE IF EXISTS public."cash_handovers_id_seq" OWNED BY public."cash_handovers"."id";
ALTER SEQUENCE IF EXISTS public."cash_holders_id_seq" OWNED BY public."cash_holders"."id";
ALTER SEQUENCE IF EXISTS public."chat_messages_id_seq" OWNED BY public."chat_messages"."id";
ALTER SEQUENCE IF EXISTS public."company_advances_id_seq" OWNED BY public."company_advances"."id";
ALTER SEQUENCE IF EXISTS public."employee_tasks_id_seq" OWNED BY public."employee_tasks"."id";
ALTER SEQUENCE IF EXISTS public."expenses_id_seq" OWNED BY public."expenses"."id";
ALTER SEQUENCE IF EXISTS public."flat_cleaning_log_id_seq" OWNED BY public."flat_cleaning_log"."id";
ALTER SEQUENCE IF EXISTS public."investor_phones_id_seq" OWNED BY public."investor_phones"."id";
ALTER SEQUENCE IF EXISTS public."laundry_items_id_seq" OWNED BY public."laundry_items"."id";
ALTER SEQUENCE IF EXISTS public."laundry_payments_id_seq" OWNED BY public."laundry_payments"."id";
ALTER SEQUENCE IF EXISTS public."laundry_record_items_id_seq" OWNED BY public."laundry_record_items"."id";
ALTER SEQUENCE IF EXISTS public."laundry_records_id_seq" OWNED BY public."laundry_records"."id";
ALTER SEQUENCE IF EXISTS public."laundry_vendors_id_seq" OWNED BY public."laundry_vendors"."id";
ALTER SEQUENCE IF EXISTS public."notifications_id_seq" OWNED BY public."notifications"."id";
ALTER SEQUENCE IF EXISTS public."payment_history_id_seq" OWNED BY public."payment_history"."id";
ALTER SEQUENCE IF EXISTS public."property_setup_categories_id_seq" OWNED BY public."property_setup_categories"."id";
ALTER SEQUENCE IF EXISTS public."property_setup_expenses_id_seq" OWNED BY public."property_setup_expenses"."id";
ALTER SEQUENCE IF EXISTS public."reimbursements_id_seq" OWNED BY public."reimbursements"."id";
ALTER SEQUENCE IF EXISTS public."reminders_id_seq" OWNED BY public."reminders"."id";
ALTER SEQUENCE IF EXISTS public."salary_tracker_id_seq" OWNED BY public."salary_tracker"."id";
ALTER SEQUENCE IF EXISTS public."stock_transactions_id_seq" OWNED BY public."stock_transactions"."id";
ALTER SEQUENCE IF EXISTS public."user_activity_logs_id_seq" OWNED BY public."user_activity_logs"."id";
ALTER SEQUENCE IF EXISTS public."user_page_visits_id_seq" OWNED BY public."user_page_visits"."id";
ALTER SEQUENCE IF EXISTS public."whatsapp_log_id_seq" OWNED BY public."whatsapp_log"."id";
ALTER SEQUENCE IF EXISTS public."whatsapp_templates_id_seq" OWNED BY public."whatsapp_templates"."id";

DO $$ BEGIN ALTER TABLE public."advance_tracker" ADD CONSTRAINT "advance_tracker_emp_id_fkey" FOREIGN KEY (emp_id) REFERENCES employees(emp_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."attendance_log" ADD CONSTRAINT "attendance_log_emp_id_fkey" FOREIGN KEY (emp_id) REFERENCES employees(emp_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_property_id_fkey" FOREIGN KEY (property_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_recipient_user_id_fkey" FOREIGN KEY (recipient_user_id) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."company_config" ADD CONSTRAINT "company_config_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."employee_tasks" ADD CONSTRAINT "employee_tasks_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."employee_tasks" ADD CONSTRAINT "employee_tasks_emp_id_fkey" FOREIGN KEY (emp_id) REFERENCES employees(emp_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."employee_tasks" ADD CONSTRAINT "employee_tasks_verified_by_fkey" FOREIGN KEY (verified_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."expenses" ADD CONSTRAINT "expenses_category_id_fkey" FOREIGN KEY (category_id) REFERENCES expense_categories(category_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."expenses" ADD CONSTRAINT "expenses_room_id_fkey" FOREIGN KEY (room_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."flats_status" ADD CONSTRAINT "flats_status_room_id_fkey" FOREIGN KEY (room_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."guest_register" ADD CONSTRAINT "guest_register_cancelled_by_fkey" FOREIGN KEY (cancelled_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."guest_register" ADD CONSTRAINT "guest_register_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."guest_register" ADD CONSTRAINT "guest_register_room_id_fkey" FOREIGN KEY (room_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."guest_register" ADD CONSTRAINT "guest_register_verified_by_fkey" FOREIGN KEY (verified_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."investor_properties" ADD CONSTRAINT "investor_properties_investor_id_fkey" FOREIGN KEY (investor_id) REFERENCES investors(investor_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."investor_properties" ADD CONSTRAINT "investor_properties_room_id_fkey" FOREIGN KEY (room_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."laundry_payments" ADD CONSTRAINT "laundry_payments_record_id_fkey" FOREIGN KEY (record_id) REFERENCES laundry_records(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."laundry_record_items" ADD CONSTRAINT "laundry_record_items_item_id_fkey" FOREIGN KEY (item_id) REFERENCES laundry_items(id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."laundry_record_items" ADD CONSTRAINT "laundry_record_items_record_id_fkey" FOREIGN KEY (record_id) REFERENCES laundry_records(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."payment_history" ADD CONSTRAINT "payment_history_booking_id_fkey" FOREIGN KEY (booking_id) REFERENCES guest_register(booking_id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."payment_history" ADD CONSTRAINT "payment_history_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."payment_history" ADD CONSTRAINT "payment_history_verified_by_fkey" FOREIGN KEY (verified_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_emp_id_fkey" FOREIGN KEY (emp_id) REFERENCES employees(emp_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_investor_id_fkey" FOREIGN KEY (investor_id) REFERENCES investors(investor_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."property_default_expenses" ADD CONSTRAINT "property_default_expenses_room_id_fkey" FOREIGN KEY (room_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."property_setup_expenses" ADD CONSTRAINT "property_setup_expenses_category_id_fkey" FOREIGN KEY (category_id) REFERENCES property_setup_categories(id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."reimbursements" ADD CONSTRAINT "reimbursements_company_advance_id_fkey" FOREIGN KEY (company_advance_id) REFERENCES company_advances(id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."reminders" ADD CONSTRAINT "reminders_booking_fk" FOREIGN KEY (booking_id) REFERENCES guest_register(booking_id) ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."salary_tracker" ADD CONSTRAINT "salary_tracker_emp_id_fkey" FOREIGN KEY (emp_id) REFERENCES employees(emp_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."stock_transactions" ADD CONSTRAINT "stock_transactions_item_id_fkey" FOREIGN KEY (item_id) REFERENCES store_items(item_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."stock_transactions" ADD CONSTRAINT "stock_transactions_room_id_fkey" FOREIGN KEY (room_id) REFERENCES rooms(room_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."whatsapp_config" ADD CONSTRAINT "whatsapp_config_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public."whatsapp_log" ADD CONSTRAINT "whatsapp_log_triggered_by_user_fkey" FOREIGN KEY (triggered_by_user) REFERENCES profiles(user_id); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION private.get_immutable_audit_log(p_table text DEFAULT NULL::text, p_limit integer DEFAULT 50)
 RETURNS TABLE(id bigint, table_name text, operation text, record_pk text, old_data jsonb, new_data jsonb, changed_by uuid, changed_by_email text, changed_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT a.id, a.table_name, a.operation, a.record_pk, a.old_data, a.new_data,
         a.changed_by, a.changed_by_email, a.changed_at
  FROM private.immutable_audit_log a
  WHERE (p_table IS NULL OR a.table_name = p_table)
  ORDER BY a.changed_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END;
$function$;

CREATE OR REPLACE FUNCTION private.investor_room_ids()
 RETURNS SETOF text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT ip.room_id
  FROM public.investor_properties ip
  JOIN public.profiles p ON p.investor_id = ip.investor_id
  WHERE p.user_id = (SELECT auth.uid())
    AND COALESCE(p.is_approved, false) = true;
$function$;

CREATE OR REPLACE FUNCTION private.is_tuhh_crm_manager()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager')
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_tuhh_crm_senior_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager')
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_tuhh_crm_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager', 'caretaker', 'investor')
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_tuhh_top_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin')
  );
$function$;

CREATE OR REPLACE FUNCTION private.prevent_audit_log_tamper()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private'
AS $function$
BEGIN
  RAISE EXCEPTION 'Audit vault rows are strictly immutable and cannot be modified or deleted.';
END;
$function$;

CREATE OR REPLACE FUNCTION private.protect_profiles_privilege_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_approved IS DISTINCT FROM OLD.is_approved
    OR NEW.emp_id IS DISTINCT FROM OLD.emp_id
    OR NEW.investor_id IS DISTINCT FROM OLD.investor_id
  ) THEN
    IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
       AND NOT (SELECT private.is_tuhh_crm_manager()) THEN
      RAISE EXCEPTION 'Only approved CRM managers may alter role, approval status, emp_id, or investor_id.';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.record_immutable_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'private', 'public'
AS $function$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_pk text;
  v_uid uuid;
  v_email text;
BEGIN
  v_old := to_jsonb(OLD);
  IF TG_OP = 'UPDATE' THEN
    v_new := to_jsonb(NEW);
    IF v_old = v_new THEN
      RETURN NEW;
    END IF;
    -- Skip high-frequency telemetry heartbeat keys in app_settings to keep signal pure
    IF TG_TABLE_NAME = 'app_settings' AND (
      COALESCE(v_old->>'key', '') IN ('user_daily_activity_logs', 'tuhh_live_locations', 'dev_login_alerts')
      OR COALESCE(v_old->>'key', '') LIKE 'uh_audit_visits_%'
      OR COALESCE(v_old->>'key', '') LIKE 'uh_user_actions_%'
    ) THEN
      RETURN NEW;
    END IF;
  ELSE
    v_new := NULL;
  END IF;

  v_pk := COALESCE(
    v_old->>'booking_id',
    v_old->>'room_id',
    v_old->>'user_id',
    v_old->>'emp_id',
    v_old->>'key',
    v_old->>'id',
    ''
  );
  v_uid := (SELECT auth.uid());
  v_email := COALESCE(
    (SELECT (auth.jwt() ->> 'email')),
    (SELECT p.display_name FROM public.profiles p WHERE p.user_id = v_uid LIMIT 1),
    current_user
  );

  INSERT INTO private.immutable_audit_log (
    table_name, operation, record_pk, old_data, new_data, changed_by, changed_by_email
  ) VALUES (
    TG_TABLE_NAME, TG_OP, v_pk, v_old, v_new, v_uid, v_email
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.can_delete()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = auth.uid()
    AND role = 'developer'
  );
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_chat_images()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  msg RECORD;
BEGIN
  -- Find expired messages with images
  FOR msg IN 
    SELECT id, image_path 
    FROM chat_messages 
    WHERE image_path IS NOT NULL 
      AND expires_at IS NOT NULL 
      AND expires_at < NOW()
  LOOP
    -- Delete file from storage
    DELETE FROM storage.objects 
    WHERE bucket_id = 'chat-images' 
      AND name = msg.image_path;
    
    -- Delete the message row itself
    DELETE FROM chat_messages WHERE id = msg.id;
  END LOOP;

  -- Also delete any orphan storage files older than 25 hours
  DELETE FROM storage.objects
  WHERE bucket_id = 'chat-images'
    AND created_at < NOW() - INTERVAL '25 hours';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_chat_messages()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM chat_messages 
  WHERE expires_at IS NOT NULL AND expires_at < NOW();
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_notifications()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM notifications 
  WHERE created_at < NOW() - INTERVAL '30 days';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_text_messages()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM chat_messages 
  WHERE image_path IS NULL 
    AND created_at < NOW() - INTERVAL '30 days';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_whatsapp_logs()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM whatsapp_log WHERE created_at < NOW() - INTERVAL '90 days';
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_airbnb_sync_bookings()
 RETURNS TABLE(booking_id text, airbnb_confirmation_code text, guest_name text, guests integer, total_amount numeric, payment_status text, booked_by text, is_cancelled boolean, room_id text, check_in date, check_out date)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.get_public_room_availability(p_room_id text DEFAULT NULL::text, p_from_date date DEFAULT CURRENT_DATE, p_to_date date DEFAULT NULL::date)
 RETURNS TABLE(room_id text, check_in date, check_out date, check_in_time text, check_out_time text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    g.room_id,
    g.check_in,
    g.check_out,
    COALESCE(g.check_in_time, '1:00 PM') AS check_in_time,
    COALESCE(g.check_out_time, '11:00 AM') AS check_out_time
  FROM public.guest_register g
  WHERE g.is_cancelled IS NOT TRUE
    AND COALESCE(lower(g.verification_status), '') NOT IN ('rejected', 'pending', 'phone_verified')
    AND g.check_out >= COALESCE(p_from_date, CURRENT_DATE)
    AND (p_to_date IS NULL OR g.check_in < p_to_date)
    AND (p_room_id IS NULL OR g.room_id = p_room_id)
  ORDER BY g.check_in ASC
  LIMIT 300;
$function$;

CREATE OR REPLACE FUNCTION public.investor_room_ids()
 RETURNS SETOF text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select room_id from investor_properties
  where investor_id = (select investor_id from profiles where user_id = auth.uid());
$function$;

CREATE OR REPLACE FUNCTION public.is_admin_or_owner()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = (SELECT auth.uid())
      AND COALESCE(is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(role, ''), ':', 1), '|', 1))
          IN ('admin', 'owner', 'developer')
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid()
      and role in ('developer', 'owner')
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_ca()
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from profiles where user_id = auth.uid() and role = 'ca');
$function$;

CREATE OR REPLACE FUNCTION public.is_manager()
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from profiles where user_id = auth.uid() and role = 'manager');
$function$;

CREATE OR REPLACE FUNCTION public.is_owner()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = auth.uid()
    AND role IN ('developer', 'admin')
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_owner_or_viewer()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = auth.uid()
    AND role IN ('developer', 'admin', 'viewer', 'manager', 'owner')
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_tuhh_crm_manager()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager')
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_tuhh_crm_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND COALESCE(p.is_approved, false) = true
      AND lower(split_part(split_part(COALESCE(p.role, ''), ':', 1), '|', 1))
          IN ('developer', 'owner', 'admin', 'moderator', 'subowner', 'manager', 'caretaker', 'investor')
  );
$function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_airbnb_from_gmail(p_booking_id text, p_confirmation_code text, p_guest_name text, p_room_id text, p_check_in date, p_check_out date, p_guests integer DEFAULT 1, p_phone text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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

    -- If not found, check by room_id and check_in
    IF v_existing_id IS NULL AND p_room_id IS NOT NULL AND p_check_in IS NOT NULL THEN
        SELECT booking_id INTO v_existing_id
        FROM public.guest_register
        WHERE room_id = p_room_id 
          AND check_in = p_check_in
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
            guests = COALESCE(p_guests, guests),
            phone = COALESCE(p_phone, phone),
            booking_mode = 'Online-Airbnb',
            booked_by = 'Gmail Sync',
            verification_status = 'verified',
            notes = COALESCE(p_notes, notes)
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
$function$;

CREATE OR REPLACE VIEW public."uhhs_od_balance_view" WITH (security_invoker=true) AS
SELECT COALESCE(sum(
        CASE
            WHEN (transaction_type = 'INFLOW'::text) THEN amount
            ELSE (0)::numeric
        END), (0)::numeric) AS total_inflow,
    COALESCE(sum(
        CASE
            WHEN (transaction_type = 'OUTFLOW'::text) THEN amount
            ELSE (0)::numeric
        END), (0)::numeric) AS total_outflow,
    COALESCE(sum(
        CASE
            WHEN (transaction_type = 'INFLOW'::text) THEN amount
            ELSE (- amount)
        END), (0)::numeric) AS net_balance
   FROM uhhs_od_account;

CREATE OR REPLACE VIEW public."account_transactions" WITH (security_invoker=true) AS
SELECT id,
    transaction_date AS created_at,
    description,
    amount,
    transaction_type,
    payment_mode,
    received_from AS sender_name,
    'UHHS_OD'::text AS account_type
   FROM uhhs_od_account;

DROP TRIGGER IF EXISTS trg_protect_profiles_privilege_fields ON public.profiles;
CREATE TRIGGER trg_protect_profiles_privilege_fields BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.protect_profiles_privilege_fields();
DROP TRIGGER IF EXISTS trg_prevent_audit_log_tamper ON private.immutable_audit_log;
CREATE TRIGGER trg_prevent_audit_log_tamper BEFORE DELETE OR UPDATE ON private.immutable_audit_log FOR EACH ROW EXECUTE FUNCTION private.prevent_audit_log_tamper();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.guest_register;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.guest_register FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.payment_history;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.payment_history FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.expenses;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.reimbursements;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.reimbursements FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.cash_handovers;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.cash_handovers FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.cash_expenses;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.cash_expenses FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.cash_holders;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.cash_holders FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.company_advances;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.company_advances FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.advance_tracker;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.advance_tracker FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.attendance_log;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.attendance_log FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.uhhs_od_account;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.uhhs_od_account FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.laundry_records;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.laundry_records FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.laundry_record_items;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.laundry_record_items FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.laundry_payments;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.laundry_payments FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.rooms;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.investors;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.investors FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.employees;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.profiles;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();
DROP TRIGGER IF EXISTS trg_tuhh_immutable_audit ON public.app_settings;
CREATE TRIGGER trg_tuhh_immutable_audit BEFORE DELETE OR UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION private.record_immutable_audit();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('chat-images', 'chat-images', true, 5242880, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('id-proofs', 'id-proofs', false, NULL, NULL) ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "tuhh_advances_delete" ON public."advance_tracker";
CREATE POLICY "tuhh_advances_delete" ON public."advance_tracker" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_advances_insert" ON public."advance_tracker";
CREATE POLICY "tuhh_advances_insert" ON public."advance_tracker" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_advances_select" ON public."advance_tracker";
CREATE POLICY "tuhh_advances_select" ON public."advance_tracker" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (emp_id = ( SELECT p.emp_id
   FROM profiles p
  WHERE (p.user_id = ( SELECT auth.uid() AS uid))))));
DROP POLICY IF EXISTS "tuhh_advances_update" ON public."advance_tracker";
CREATE POLICY "tuhh_advances_update" ON public."advance_tracker" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_crm_manager_airbnb_payouts" ON public."airbnb_payouts";
CREATE POLICY "tuhh_crm_manager_airbnb_payouts" ON public."airbnb_payouts" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_app_settings_delete_auth" ON public."app_settings";
CREATE POLICY "tuhh_app_settings_delete_auth" ON public."app_settings" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_app_settings_insert_auth" ON public."app_settings";
CREATE POLICY "tuhh_app_settings_insert_auth" ON public."app_settings" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) AND ((key = ANY (ARRAY['user_daily_activity_logs'::text, 'dev_login_alerts'::text, 'uh_deleted_bookings_vault'::text, 'tuhh_whatsapp_leads'::text, 'tuhh_live_locations'::text])) OR (key ~~ 'uh_audit_visits_%'::text) OR (key ~~ 'uh_user_actions_%'::text)))));
DROP POLICY IF EXISTS "tuhh_app_settings_select_auth" ON public."app_settings";
CREATE POLICY "tuhh_app_settings_select_auth" ON public."app_settings" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_app_settings_update_auth" ON public."app_settings";
CREATE POLICY "tuhh_app_settings_update_auth" ON public."app_settings" AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) AND ((key = ANY (ARRAY['user_daily_activity_logs'::text, 'dev_login_alerts'::text, 'uh_deleted_bookings_vault'::text, 'tuhh_whatsapp_leads'::text, 'tuhh_live_locations'::text])) OR (key ~~ 'uh_audit_visits_%'::text) OR (key ~~ 'uh_user_actions_%'::text))))) WITH CHECK ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) AND ((key = ANY (ARRAY['user_daily_activity_logs'::text, 'dev_login_alerts'::text, 'uh_deleted_bookings_vault'::text, 'tuhh_whatsapp_leads'::text, 'tuhh_live_locations'::text])) OR (key ~~ 'uh_audit_visits_%'::text) OR (key ~~ 'uh_user_actions_%'::text)))));
DROP POLICY IF EXISTS "tuhh_public_read_safe_app_settings" ON public."app_settings";
CREATE POLICY "tuhh_public_read_safe_app_settings" ON public."app_settings" AS PERMISSIVE FOR SELECT TO anon USING ((key = ANY (ARRAY['tuhh_showcase_data'::text, 'tuhh_pricing_rules'::text, 'brand_name'::text, 'checkin_time'::text, 'checkout_time'::text, 'google_review_link'::text, 'airbnb_review_link'::text, 'registered_office_map_link'::text, 'property_pdf_guides'::text, 'website_url'::text, 'manager_phone'::text, 'owner_phone_1'::text, 'owner_phone_2'::text, 'tv_welcome_settings'::text, 'tv_welcome_devices'::text, 'tuhh_staff_directory'::text, 'tuhh_vendors_directory'::text])));
DROP POLICY IF EXISTS "tuhh_attendance_delete" ON public."attendance_log";
CREATE POLICY "tuhh_attendance_delete" ON public."attendance_log" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_attendance_insert" ON public."attendance_log";
CREATE POLICY "tuhh_attendance_insert" ON public."attendance_log" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_attendance_select" ON public."attendance_log";
CREATE POLICY "tuhh_attendance_select" ON public."attendance_log" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (emp_id = ( SELECT p.emp_id
   FROM profiles p
  WHERE (p.user_id = ( SELECT auth.uid() AS uid))))));
DROP POLICY IF EXISTS "tuhh_attendance_update" ON public."attendance_log";
CREATE POLICY "tuhh_attendance_update" ON public."attendance_log" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_cash_expenses" ON public."cash_expenses";
CREATE POLICY "tuhh_fin_del_cash_expenses" ON public."cash_expenses" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_cash_expenses" ON public."cash_expenses";
CREATE POLICY "tuhh_fin_ins_cash_expenses" ON public."cash_expenses" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_cash_expenses" ON public."cash_expenses";
CREATE POLICY "tuhh_fin_sel_cash_expenses" ON public."cash_expenses" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_cash_expenses" ON public."cash_expenses";
CREATE POLICY "tuhh_fin_upd_cash_expenses" ON public."cash_expenses" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_cash_handovers" ON public."cash_handovers";
CREATE POLICY "tuhh_fin_del_cash_handovers" ON public."cash_handovers" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_cash_handovers" ON public."cash_handovers";
CREATE POLICY "tuhh_fin_ins_cash_handovers" ON public."cash_handovers" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_cash_handovers" ON public."cash_handovers";
CREATE POLICY "tuhh_fin_sel_cash_handovers" ON public."cash_handovers" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_cash_handovers" ON public."cash_handovers";
CREATE POLICY "tuhh_fin_upd_cash_handovers" ON public."cash_handovers" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_cash_holders" ON public."cash_holders";
CREATE POLICY "tuhh_fin_del_cash_holders" ON public."cash_holders" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_cash_holders" ON public."cash_holders";
CREATE POLICY "tuhh_fin_ins_cash_holders" ON public."cash_holders" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_cash_holders" ON public."cash_holders";
CREATE POLICY "tuhh_fin_sel_cash_holders" ON public."cash_holders" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_cash_holders" ON public."cash_holders";
CREATE POLICY "tuhh_fin_upd_cash_holders" ON public."cash_holders" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_chat_delete_own_or_mgr" ON public."chat_messages";
CREATE POLICY "tuhh_chat_delete_own_or_mgr" ON public."chat_messages" AS PERMISSIVE FOR DELETE TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_chat_insert_own" ON public."chat_messages";
CREATE POLICY "tuhh_chat_insert_own" ON public."chat_messages" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
DROP POLICY IF EXISTS "tuhh_chat_read_staff" ON public."chat_messages";
CREATE POLICY "tuhh_chat_read_staff" ON public."chat_messages" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_company_advances" ON public."company_advances";
CREATE POLICY "tuhh_fin_del_company_advances" ON public."company_advances" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_company_advances" ON public."company_advances";
CREATE POLICY "tuhh_fin_ins_company_advances" ON public."company_advances" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_company_advances" ON public."company_advances";
CREATE POLICY "tuhh_fin_sel_company_advances" ON public."company_advances" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_company_advances" ON public."company_advances";
CREATE POLICY "tuhh_fin_upd_company_advances" ON public."company_advances" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_company_config_delete" ON public."company_config";
CREATE POLICY "tuhh_company_config_delete" ON public."company_config" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_company_config_insert" ON public."company_config";
CREATE POLICY "tuhh_company_config_insert" ON public."company_config" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_company_config_update" ON public."company_config";
CREATE POLICY "tuhh_company_config_update" ON public."company_config" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_public_read_company_config" ON public."company_config";
CREATE POLICY "tuhh_public_read_company_config" ON public."company_config" AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "tuhh_coupon_codes_delete_mgr" ON public."coupon_codes";
CREATE POLICY "tuhh_coupon_codes_delete_mgr" ON public."coupon_codes" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_coupon_codes_insert_mgr" ON public."coupon_codes";
CREATE POLICY "tuhh_coupon_codes_insert_mgr" ON public."coupon_codes" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_coupon_codes_update_mgr" ON public."coupon_codes";
CREATE POLICY "tuhh_coupon_codes_update_mgr" ON public."coupon_codes" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_public_read_coupons" ON public."coupon_codes";
CREATE POLICY "tuhh_public_read_coupons" ON public."coupon_codes" AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((is_active = true));
DROP POLICY IF EXISTS "tuhh_crm_staff_daily_expenses" ON public."daily_expenses";
CREATE POLICY "tuhh_crm_staff_daily_expenses" ON public."daily_expenses" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_emp_tasks_delete" ON public."employee_tasks";
CREATE POLICY "tuhh_emp_tasks_delete" ON public."employee_tasks" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_emp_tasks_insert" ON public."employee_tasks";
CREATE POLICY "tuhh_emp_tasks_insert" ON public."employee_tasks" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_emp_tasks_select" ON public."employee_tasks";
CREATE POLICY "tuhh_emp_tasks_select" ON public."employee_tasks" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (emp_id = ( SELECT p.emp_id
   FROM profiles p
  WHERE (p.user_id = ( SELECT auth.uid() AS uid))))));
DROP POLICY IF EXISTS "tuhh_emp_tasks_update" ON public."employee_tasks";
CREATE POLICY "tuhh_emp_tasks_update" ON public."employee_tasks" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_employees_delete" ON public."employees";
CREATE POLICY "tuhh_employees_delete" ON public."employees" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_employees_insert" ON public."employees";
CREATE POLICY "tuhh_employees_insert" ON public."employees" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_employees_select" ON public."employees";
CREATE POLICY "tuhh_employees_select" ON public."employees" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (emp_id = ( SELECT p.emp_id
   FROM profiles p
  WHERE (p.user_id = ( SELECT auth.uid() AS uid))))));
DROP POLICY IF EXISTS "tuhh_employees_update" ON public."employees";
CREATE POLICY "tuhh_employees_update" ON public."employees" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_expense_categories_delete" ON public."expense_categories";
CREATE POLICY "tuhh_expense_categories_delete" ON public."expense_categories" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_expense_categories_insert" ON public."expense_categories";
CREATE POLICY "tuhh_expense_categories_insert" ON public."expense_categories" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_expense_categories_select" ON public."expense_categories";
CREATE POLICY "tuhh_expense_categories_select" ON public."expense_categories" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_expense_categories_update" ON public."expense_categories";
CREATE POLICY "tuhh_expense_categories_update" ON public."expense_categories" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_expenses_delete" ON public."expenses";
CREATE POLICY "tuhh_expenses_delete" ON public."expenses" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_expenses_insert" ON public."expenses";
CREATE POLICY "tuhh_expenses_insert" ON public."expenses" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_expenses_select" ON public."expenses";
CREATE POLICY "tuhh_expenses_select" ON public."expenses" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (EXISTS ( SELECT 1
   FROM (investor_properties ip
     JOIN profiles p ON ((p.investor_id = ip.investor_id)))
  WHERE ((ip.room_id = expenses.room_id) AND (p.user_id = ( SELECT auth.uid() AS uid)))))));
DROP POLICY IF EXISTS "tuhh_expenses_update" ON public."expenses";
CREATE POLICY "tuhh_expenses_update" ON public."expenses" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_flat_cleaning" ON public."flat_cleaning_log";
CREATE POLICY "tuhh_crm_staff_flat_cleaning" ON public."flat_cleaning_log" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_flats_status" ON public."flats_status";
CREATE POLICY "tuhh_crm_staff_flats_status" ON public."flats_status" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_crm_manager_gst_invoices" ON public."gst_invoices";
CREATE POLICY "tuhh_crm_manager_gst_invoices" ON public."gst_invoices" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "Public check availability" ON public."guest_register";
CREATE POLICY "Public check availability" ON public."guest_register" AS PERMISSIVE FOR SELECT TO anon USING ((is_cancelled IS NOT TRUE));
DROP POLICY IF EXISTS "Public insert bookings" ON public."guest_register";
CREATE POLICY "Public insert bookings" ON public."guest_register" AS PERMISSIVE FOR INSERT TO anon WITH CHECK (((booking_id IS NOT NULL) AND (room_id IS NOT NULL) AND (COALESCE(is_cancelled, false) = false) AND ((booking_mode = 'Online-Airbnb'::text) OR (COALESCE(lower(verification_status), 'pending'::text) = ANY (ARRAY['pending'::text, 'phone_verified'::text])))));
DROP POLICY IF EXISTS "tuhh_anon_update_active_guest_register" ON public."guest_register";
CREATE POLICY "tuhh_anon_update_active_guest_register" ON public."guest_register" AS PERMISSIVE FOR UPDATE TO anon USING (((booking_mode = 'Online-Airbnb'::text) OR (airbnb_confirmation_code IS NOT NULL))) WITH CHECK (((booking_mode = 'Online-Airbnb'::text) OR (airbnb_confirmation_code IS NOT NULL)));
DROP POLICY IF EXISTS "tuhh_guest_register_delete_auth" ON public."guest_register";
CREATE POLICY "tuhh_guest_register_delete_auth" ON public."guest_register" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_guest_register_insert_auth" ON public."guest_register";
CREATE POLICY "tuhh_guest_register_insert_auth" ON public."guest_register" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_guest_register_select_auth" ON public."guest_register";
CREATE POLICY "tuhh_guest_register_select_auth" ON public."guest_register" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (room_id IN ( SELECT private.investor_room_ids() AS investor_room_ids))));
DROP POLICY IF EXISTS "tuhh_guest_register_update_auth" ON public."guest_register";
CREATE POLICY "tuhh_guest_register_update_auth" ON public."guest_register" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_public_insert_reviews" ON public."guest_reviews";
CREATE POLICY "tuhh_public_insert_reviews" ON public."guest_reviews" AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK ((((rating >= 1) AND (rating <= 5)) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_public_read_reviews" ON public."guest_reviews";
CREATE POLICY "tuhh_public_read_reviews" ON public."guest_reviews" AS PERMISSIVE FOR SELECT TO anon, authenticated USING (((is_public = true) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_reviews_delete_mgr" ON public."guest_reviews";
CREATE POLICY "tuhh_reviews_delete_mgr" ON public."guest_reviews" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_reviews_update_mgr" ON public."guest_reviews";
CREATE POLICY "tuhh_reviews_update_mgr" ON public."guest_reviews" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_crm_manager_investor_phones" ON public."investor_phones";
CREATE POLICY "tuhh_crm_manager_investor_phones" ON public."investor_phones" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_investor_props_delete" ON public."investor_properties";
CREATE POLICY "tuhh_investor_props_delete" ON public."investor_properties" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_investor_props_insert" ON public."investor_properties";
CREATE POLICY "tuhh_investor_props_insert" ON public."investor_properties" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_investor_props_select" ON public."investor_properties";
CREATE POLICY "tuhh_investor_props_select" ON public."investor_properties" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.investor_id = investor_properties.investor_id))))));
DROP POLICY IF EXISTS "tuhh_investor_props_update" ON public."investor_properties";
CREATE POLICY "tuhh_investor_props_update" ON public."investor_properties" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_investors_delete" ON public."investors";
CREATE POLICY "tuhh_investors_delete" ON public."investors" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_investors_insert" ON public."investors";
CREATE POLICY "tuhh_investors_insert" ON public."investors" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_investors_select" ON public."investors";
CREATE POLICY "tuhh_investors_select" ON public."investors" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.investor_id = investors.investor_id))))));
DROP POLICY IF EXISTS "tuhh_investors_update" ON public."investors";
CREATE POLICY "tuhh_investors_update" ON public."investors" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_crm_staff_laundry_items" ON public."laundry_items";
CREATE POLICY "tuhh_crm_staff_laundry_items" ON public."laundry_items" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_laundry_payments" ON public."laundry_payments";
CREATE POLICY "tuhh_fin_del_laundry_payments" ON public."laundry_payments" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_laundry_payments" ON public."laundry_payments";
CREATE POLICY "tuhh_fin_ins_laundry_payments" ON public."laundry_payments" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_laundry_payments" ON public."laundry_payments";
CREATE POLICY "tuhh_fin_sel_laundry_payments" ON public."laundry_payments" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_laundry_payments" ON public."laundry_payments";
CREATE POLICY "tuhh_fin_upd_laundry_payments" ON public."laundry_payments" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_laundry_record_items" ON public."laundry_record_items";
CREATE POLICY "tuhh_fin_del_laundry_record_items" ON public."laundry_record_items" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_laundry_record_items" ON public."laundry_record_items";
CREATE POLICY "tuhh_fin_ins_laundry_record_items" ON public."laundry_record_items" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_laundry_record_items" ON public."laundry_record_items";
CREATE POLICY "tuhh_fin_sel_laundry_record_items" ON public."laundry_record_items" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_laundry_record_items" ON public."laundry_record_items";
CREATE POLICY "tuhh_fin_upd_laundry_record_items" ON public."laundry_record_items" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_laundry_records" ON public."laundry_records";
CREATE POLICY "tuhh_fin_del_laundry_records" ON public."laundry_records" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_laundry_records" ON public."laundry_records";
CREATE POLICY "tuhh_fin_ins_laundry_records" ON public."laundry_records" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_laundry_records" ON public."laundry_records";
CREATE POLICY "tuhh_fin_sel_laundry_records" ON public."laundry_records" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_laundry_records" ON public."laundry_records";
CREATE POLICY "tuhh_fin_upd_laundry_records" ON public."laundry_records" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_laundry_vendors" ON public."laundry_vendors";
CREATE POLICY "tuhh_crm_staff_laundry_vendors" ON public."laundry_vendors" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_leads_delete_mgr" ON public."leads";
CREATE POLICY "tuhh_leads_delete_mgr" ON public."leads" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_leads_select_mgr" ON public."leads";
CREATE POLICY "tuhh_leads_select_mgr" ON public."leads" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_leads_update_mgr" ON public."leads";
CREATE POLICY "tuhh_leads_update_mgr" ON public."leads" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_public_insert_leads" ON public."leads";
CREATE POLICY "tuhh_public_insert_leads" ON public."leads" AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (((COALESCE(phone, ''::text) <> ''::text) OR (COALESCE(email, ''::text) <> ''::text) OR (COALESCE(guest_name, name, ''::text) <> ''::text)));
DROP POLICY IF EXISTS "tuhh_crm_staff_maintenance" ON public."maintenance_log";
CREATE POLICY "tuhh_crm_staff_maintenance" ON public."maintenance_log" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_misc_expenses" ON public."misc_expenses";
CREATE POLICY "tuhh_crm_staff_misc_expenses" ON public."misc_expenses" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_notif_delete" ON public."notifications";
CREATE POLICY "tuhh_notif_delete" ON public."notifications" AS PERMISSIVE FOR DELETE TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_notif_insert" ON public."notifications";
CREATE POLICY "tuhh_notif_insert" ON public."notifications" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
DROP POLICY IF EXISTS "tuhh_notif_select" ON public."notifications";
CREATE POLICY "tuhh_notif_select" ON public."notifications" AS PERMISSIVE FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_notif_update" ON public."notifications";
CREATE POLICY "tuhh_notif_update" ON public."notifications" AS PERMISSIVE FOR UPDATE TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager))) WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_payment_history_delete_auth" ON public."payment_history";
CREATE POLICY "tuhh_payment_history_delete_auth" ON public."payment_history" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_payment_history_insert_auth" ON public."payment_history";
CREATE POLICY "tuhh_payment_history_insert_auth" ON public."payment_history" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_payment_history_select_auth" ON public."payment_history";
CREATE POLICY "tuhh_payment_history_select_auth" ON public."payment_history" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (booking_id IN ( SELECT g.booking_id
   FROM guest_register g
  WHERE (g.room_id IN ( SELECT private.investor_room_ids() AS investor_room_ids))))));
DROP POLICY IF EXISTS "tuhh_payment_history_update_auth" ON public."payment_history";
CREATE POLICY "tuhh_payment_history_update_auth" ON public."payment_history" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_pending_users_delete" ON public."pending_users";
CREATE POLICY "tuhh_pending_users_delete" ON public."pending_users" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_pending_users_insert" ON public."pending_users";
CREATE POLICY "tuhh_pending_users_insert" ON public."pending_users" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
DROP POLICY IF EXISTS "tuhh_pending_users_select" ON public."pending_users";
CREATE POLICY "tuhh_pending_users_select" ON public."pending_users" AS PERMISSIVE FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
DROP POLICY IF EXISTS "tuhh_pending_users_update" ON public."pending_users";
CREATE POLICY "tuhh_pending_users_update" ON public."pending_users" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_profiles_delete" ON public."profiles";
CREATE POLICY "tuhh_profiles_delete" ON public."profiles" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_profiles_insert" ON public."profiles";
CREATE POLICY "tuhh_profiles_insert" ON public."profiles" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR ((( SELECT auth.uid() AS uid) = user_id) AND (COALESCE(is_approved, false) = false) AND (lower(COALESCE(role, 'pending'::text)) = ANY (ARRAY['pending'::text, 'viewer'::text, 'guest'::text, ''::text])))));
DROP POLICY IF EXISTS "tuhh_profiles_select" ON public."profiles";
CREATE POLICY "tuhh_profiles_select" ON public."profiles" AS PERMISSIVE FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
DROP POLICY IF EXISTS "tuhh_profiles_update" ON public."profiles";
CREATE POLICY "tuhh_profiles_update" ON public."profiles" AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (( SELECT auth.uid() AS uid) = user_id))) WITH CHECK ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (( SELECT auth.uid() AS uid) = user_id)));
DROP POLICY IF EXISTS "tuhh_prop_def_exp_delete" ON public."property_default_expenses";
CREATE POLICY "tuhh_prop_def_exp_delete" ON public."property_default_expenses" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_prop_def_exp_insert" ON public."property_default_expenses";
CREATE POLICY "tuhh_prop_def_exp_insert" ON public."property_default_expenses" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_prop_def_exp_select" ON public."property_default_expenses";
CREATE POLICY "tuhh_prop_def_exp_select" ON public."property_default_expenses" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff) OR (EXISTS ( SELECT 1
   FROM (investor_properties ip
     JOIN profiles p ON ((p.investor_id = ip.investor_id)))
  WHERE ((ip.room_id = property_default_expenses.room_id) AND (p.user_id = ( SELECT auth.uid() AS uid)))))));
DROP POLICY IF EXISTS "tuhh_prop_def_exp_update" ON public."property_default_expenses";
CREATE POLICY "tuhh_prop_def_exp_update" ON public."property_default_expenses" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_crm_staff_prop_setup_cats" ON public."property_setup_categories";
CREATE POLICY "tuhh_crm_staff_prop_setup_cats" ON public."property_setup_categories" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_prop_setup_exps" ON public."property_setup_expenses";
CREATE POLICY "tuhh_crm_staff_prop_setup_exps" ON public."property_setup_expenses" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_property_shifts" ON public."property_shifts";
CREATE POLICY "tuhh_crm_staff_property_shifts" ON public."property_shifts" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_reimbursements" ON public."reimbursements";
CREATE POLICY "tuhh_fin_del_reimbursements" ON public."reimbursements" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_reimbursements" ON public."reimbursements";
CREATE POLICY "tuhh_fin_ins_reimbursements" ON public."reimbursements" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_reimbursements" ON public."reimbursements";
CREATE POLICY "tuhh_fin_sel_reimbursements" ON public."reimbursements" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_reimbursements" ON public."reimbursements";
CREATE POLICY "tuhh_fin_upd_reimbursements" ON public."reimbursements" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_reminders" ON public."reminders";
CREATE POLICY "tuhh_crm_staff_reminders" ON public."reminders" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "Public view rooms" ON public."rooms";
CREATE POLICY "Public view rooms" ON public."rooms" AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "tuhh_rooms_delete" ON public."rooms";
CREATE POLICY "tuhh_rooms_delete" ON public."rooms" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_rooms_insert" ON public."rooms";
CREATE POLICY "tuhh_rooms_insert" ON public."rooms" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_rooms_update" ON public."rooms";
CREATE POLICY "tuhh_rooms_update" ON public."rooms" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_salary_delete" ON public."salary_tracker";
CREATE POLICY "tuhh_salary_delete" ON public."salary_tracker" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_salary_insert" ON public."salary_tracker";
CREATE POLICY "tuhh_salary_insert" ON public."salary_tracker" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_salary_select" ON public."salary_tracker";
CREATE POLICY "tuhh_salary_select" ON public."salary_tracker" AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager) OR (emp_id = ( SELECT p.emp_id
   FROM profiles p
  WHERE (p.user_id = ( SELECT auth.uid() AS uid))))));
DROP POLICY IF EXISTS "tuhh_salary_update" ON public."salary_tracker";
CREATE POLICY "tuhh_salary_update" ON public."salary_tracker" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_crm_staff_stock_transactions" ON public."stock_transactions";
CREATE POLICY "tuhh_crm_staff_stock_transactions" ON public."stock_transactions" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_crm_staff_store_items" ON public."store_items";
CREATE POLICY "tuhh_crm_staff_store_items" ON public."store_items" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_del_uhhs_od_account" ON public."uhhs_od_account";
CREATE POLICY "tuhh_fin_del_uhhs_od_account" ON public."uhhs_od_account" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_top_admin() AS is_tuhh_top_admin));
DROP POLICY IF EXISTS "tuhh_fin_ins_uhhs_od_account" ON public."uhhs_od_account";
CREATE POLICY "tuhh_fin_ins_uhhs_od_account" ON public."uhhs_od_account" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_fin_sel_uhhs_od_account" ON public."uhhs_od_account";
CREATE POLICY "tuhh_fin_sel_uhhs_od_account" ON public."uhhs_od_account" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_fin_upd_uhhs_od_account" ON public."uhhs_od_account";
CREATE POLICY "tuhh_fin_upd_uhhs_od_account" ON public."uhhs_od_account" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff)) WITH CHECK (( SELECT private.is_tuhh_crm_senior_staff() AS is_tuhh_crm_senior_staff));
DROP POLICY IF EXISTS "tuhh_activity_logs_own_write" ON public."user_activity_logs";
CREATE POLICY "tuhh_activity_logs_own_write" ON public."user_activity_logs" AS PERMISSIVE FOR ALL TO authenticated USING (((user_id = (( SELECT auth.uid() AS uid))::text) OR ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff))) WITH CHECK (((user_id = (( SELECT auth.uid() AS uid))::text) OR ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
DROP POLICY IF EXISTS "tuhh_page_visits_own_insert" ON public."user_page_visits";
CREATE POLICY "tuhh_page_visits_own_insert" ON public."user_page_visits" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = (( SELECT auth.uid() AS uid))::text) OR ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
DROP POLICY IF EXISTS "tuhh_page_visits_staff_read" ON public."user_page_visits";
CREATE POLICY "tuhh_page_visits_staff_read" ON public."user_page_visits" AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = (( SELECT auth.uid() AS uid))::text) OR ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
DROP POLICY IF EXISTS "tuhh_crm_manager_whatsapp_config" ON public."whatsapp_config";
CREATE POLICY "tuhh_crm_manager_whatsapp_config" ON public."whatsapp_config" AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_wa_log_delete" ON public."whatsapp_log";
CREATE POLICY "tuhh_wa_log_delete" ON public."whatsapp_log" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_wa_log_insert" ON public."whatsapp_log";
CREATE POLICY "tuhh_wa_log_insert" ON public."whatsapp_log" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_wa_log_select" ON public."whatsapp_log";
CREATE POLICY "tuhh_wa_log_select" ON public."whatsapp_log" AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff));
DROP POLICY IF EXISTS "tuhh_wa_log_update" ON public."whatsapp_log";
CREATE POLICY "tuhh_wa_log_update" ON public."whatsapp_log" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_wa_templates_delete" ON public."whatsapp_templates";
CREATE POLICY "tuhh_wa_templates_delete" ON public."whatsapp_templates" AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_wa_templates_insert" ON public."whatsapp_templates";
CREATE POLICY "tuhh_wa_templates_insert" ON public."whatsapp_templates" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DROP POLICY IF EXISTS "tuhh_wa_templates_select" ON public."whatsapp_templates";
CREATE POLICY "tuhh_wa_templates_select" ON public."whatsapp_templates" AS PERMISSIVE FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "tuhh_wa_templates_update" ON public."whatsapp_templates";
CREATE POLICY "tuhh_wa_templates_update" ON public."whatsapp_templates" AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)) WITH CHECK (( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager));
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "Auth upload chat images" ON storage."objects";
  CREATE POLICY "Auth upload chat images" ON storage."objects" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((bucket_id = 'chat-images'::text));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy Auth upload chat images: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "Public view chat images" ON storage."objects";
  CREATE POLICY "Public view chat images" ON storage."objects" AS PERMISSIVE FOR SELECT TO public USING ((bucket_id = 'chat-images'::text));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy Public view chat images: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "Users delete own chat images" ON storage."objects";
  CREATE POLICY "Users delete own chat images" ON storage."objects" AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'chat-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy Users delete own chat images: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "checkin_mgr_read_photos" ON storage."objects";
  CREATE POLICY "checkin_mgr_read_photos" ON storage."objects" AS PERMISSIVE FOR SELECT TO public USING (((bucket_id = 'id-proofs'::text) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'checkin_manager'::text))))));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy checkin_mgr_read_photos: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "checkin_mgr_upload_photos" ON storage."objects";
  CREATE POLICY "checkin_mgr_upload_photos" ON storage."objects" AS PERMISSIVE FOR INSERT TO public WITH CHECK (((bucket_id = 'id-proofs'::text) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'checkin_manager'::text))))));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy checkin_mgr_upload_photos: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "manager_read_id_proofs" ON storage."objects";
  CREATE POLICY "manager_read_id_proofs" ON storage."objects" AS PERMISSIVE FOR SELECT TO public USING (((bucket_id = 'id-proofs'::text) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = ANY (ARRAY['owner'::text, 'manager'::text, 'viewer'::text])))))));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy manager_read_id_proofs: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_id_proofs_mgr_delete" ON storage."objects";
  CREATE POLICY "tuhh_id_proofs_mgr_delete" ON storage."objects" AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'id-proofs'::text) AND ( SELECT private.is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_id_proofs_mgr_delete: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_id_proofs_staff_insert" ON storage."objects";
  CREATE POLICY "tuhh_id_proofs_staff_insert" ON storage."objects" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'id-proofs'::text) AND ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_id_proofs_staff_insert: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_id_proofs_staff_read" ON storage."objects";
  CREATE POLICY "tuhh_id_proofs_staff_read" ON storage."objects" AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'id-proofs'::text) AND ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_id_proofs_staff_read: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_id_proofs_staff_update" ON storage."objects";
  CREATE POLICY "tuhh_id_proofs_staff_update" ON storage."objects" AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = 'id-proofs'::text) AND ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff))) WITH CHECK (((bucket_id = 'id-proofs'::text) AND ( SELECT private.is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_id_proofs_staff_update: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_mgr_id_proofs_delete" ON storage."objects";
  CREATE POLICY "tuhh_mgr_id_proofs_delete" ON storage."objects" AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'id-proofs'::text) AND ( SELECT is_tuhh_crm_manager() AS is_tuhh_crm_manager)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_mgr_id_proofs_delete: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_staff_id_proofs_insert" ON storage."objects";
  CREATE POLICY "tuhh_staff_id_proofs_insert" ON storage."objects" AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'id-proofs'::text) AND ( SELECT is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_staff_id_proofs_insert: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_staff_id_proofs_read" ON storage."objects";
  CREATE POLICY "tuhh_staff_id_proofs_read" ON storage."objects" AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'id-proofs'::text) AND ( SELECT is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_staff_id_proofs_read: %', SQLERRM;
END $tuhh_pol$;
DO $tuhh_pol$ BEGIN
  DROP POLICY IF EXISTS "tuhh_staff_id_proofs_update" ON storage."objects";
  CREATE POLICY "tuhh_staff_id_proofs_update" ON storage."objects" AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = 'id-proofs'::text) AND ( SELECT is_tuhh_crm_staff() AS is_tuhh_crm_staff))) WITH CHECK (((bucket_id = 'id-proofs'::text) AND ( SELECT is_tuhh_crm_staff() AS is_tuhh_crm_staff)));
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped storage policy tuhh_staff_id_proofs_update: %', SQLERRM;
END $tuhh_pol$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.employee_tasks, public.maintenance_log, public.reminders FROM anon;
REVOKE SELECT, UPDATE ON public.guest_register FROM anon;

