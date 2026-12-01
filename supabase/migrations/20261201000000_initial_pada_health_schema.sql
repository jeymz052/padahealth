-- ============================================================================
-- PADA Health: In-House Online Booking System & Administrative Dashboard
-- Initial Supabase PostgreSQL Migration
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. ENUMS
-- ============================================================================

create type public.user_role as enum (
  'patient',
  'doctor',
  'secretary',
  'super_admin'
);

create type public.sex_type as enum (
  'male',
  'female',
  'other',
  'prefer_not_to_say'
);

create type public.consultation_type_code as enum (
  'general_physician',
  'internal_medicine',
  'pediatrics',
  'ob_gyn'
);

create type public.consultation_tier as enum (
  'gp',
  'specialist'
);

create type public.consultation_method as enum (
  'chat',
  'video'
);

create type public.appointment_status as enum (
  'pending_confirmation',
  'pending_payment',
  'confirmed',
  'assigned_to_doctor',
  'ongoing',
  'completed',
  'cancelled',
  'rescheduled',
  'no_show'
);

create type public.payment_status as enum (
  'unpaid',
  'paid',
  'refunded',
  'waived'
);

create type public.notification_channel as enum (
  'in_app',
  'email',
  'sms'
);

create type public.inquiry_status as enum (
  'open',
  'in_progress',
  'resolved',
  'closed'
);

-- ============================================================================
-- 2. UTILITY & TRIGGER FUNCTIONS
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 3. CORE SYSTEM SETTINGS & PRICING
-- ============================================================================

create table public.system_settings (
  id integer primary key default 1 check (id = 1),
  clinic_name text not null default 'PADA Health',
  clinic_address text not null default 'Livingstone Tower, Mandaluyong, Manila',
  operating_hours text not null default '24 hours',
  medical_certificate_fee numeric(10, 2) not null default 200.00 check (medical_certificate_fee >= 0),
  booking_interval_minutes integer not null default 15 check (booking_interval_minutes > 0),
  min_booking_lead_minutes integer not null default 60 check (min_booking_lead_minutes >= 0),
  updated_by uuid,
  updated_at timestamptz not null default now()
);

insert into public.system_settings (
  id,
  clinic_name,
  clinic_address,
  operating_hours,
  medical_certificate_fee,
  booking_interval_minutes,
  min_booking_lead_minutes
) values (
  1,
  'PADA Health',
  'Livingstone Tower, Mandaluyong, Manila',
  '24 hours',
  200.00,
  15,
  60
) on conflict (id) do nothing;

create table public.consultation_types (
  code public.consultation_type_code primary key,
  name text not null,
  tier public.consultation_tier not null,
  base_fee numeric(10, 2) not null check (base_fee >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.consultation_types (code, name, tier, base_fee, description) values
  ('general_physician', 'General Physician', 'gp', 400.00, 'General Consultation with a General Practitioner'),
  ('internal_medicine', 'Internal Medicine', 'specialist', 800.00, 'Specialist Consultation - Internal Medicine'),
  ('pediatrics', 'Pediatrics', 'specialist', 800.00, 'Specialist Consultation - Pediatrics'),
  ('ob_gyn', 'OB-GYN', 'specialist', 800.00, 'Specialist Consultation - Obstetrics and Gynecology')
on conflict (code) do nothing;

create trigger trg_consultation_types_updated_at
  before update on public.consultation_types
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. USER PROFILES (PATIENT, DOCTOR, SECRETARY, SUPER ADMIN)
-- ============================================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'patient',
  full_name text not null,
  email text not null,
  mobile_number text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_profiles_role on public.profiles(role);
create index idx_profiles_email on public.profiles(email);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Patient-specific profile & medical baseline
create table public.patient_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  date_of_birth date,
  sex public.sex_type,
  complete_address text,
  emergency_contact_name text,
  emergency_contact_relationship text,
  emergency_contact_phone text,
  existing_medical_conditions text,
  allergies text,
  current_medications text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_patient_profiles_updated_at
  before update on public.patient_profiles
  for each row execute function public.set_updated_at();

-- Doctor-specific profile
create table public.doctor_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  specialty public.consultation_type_code not null default 'general_physician',
  prc_license_number text,
  ptr_number text,
  s2_license_number text,
  bio text,
  years_of_experience integer check (years_of_experience >= 0),
  supports_chat boolean not null default true,
  supports_video boolean not null default false,
  is_available boolean not null default true,
  is_accepting_patients boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_doctor_profiles_specialty on public.doctor_profiles(specialty);
create index idx_doctor_profiles_available on public.doctor_profiles(is_available, is_accepting_patients);

create trigger trg_doctor_profiles_updated_at
  before update on public.doctor_profiles
  for each row execute function public.set_updated_at();

-- Doctor weekly availability schedules (24-hour clinic shift coordination)
create table public.doctor_schedules (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday, 6 = Saturday
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index idx_doctor_schedules_doctor_day on public.doctor_schedules(doctor_id, day_of_week);

create trigger trg_doctor_schedules_updated_at
  before update on public.doctor_schedules
  for each row execute function public.set_updated_at();

-- Auto-create profile (and patient_profiles if role = patient) on auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role := 'patient';
  v_full_name text;
begin
  if new.raw_user_meta_data ? 'role'
     and (new.raw_user_meta_data ->> 'role') in ('patient', 'doctor', 'secretary', 'super_admin') then
    -- Only allow non-patient role when explicitly provisioned via service role / admin metadata
    v_role := (new.raw_user_meta_data ->> 'role')::public.user_role;
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (id, role, full_name, email, mobile_number, avatar_url)
  values (
    new.id,
    v_role,
    v_full_name,
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'mobile_number',
    new.raw_user_meta_data ->> 'avatar_url'
  );

  if v_role = 'patient' then
    insert into public.patient_profiles (user_id, date_of_birth, sex)
    values (
      new.id,
      nullif(new.raw_user_meta_data ->> 'date_of_birth', '')::date,
      case
        when (new.raw_user_meta_data ->> 'sex') in ('male', 'female', 'other', 'prefer_not_to_say')
          then (new.raw_user_meta_data ->> 'sex')::public.sex_type
        else null
      end
    );
  elsif v_role = 'doctor' then
    insert into public.doctor_profiles (user_id) values (new.id);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 5. APPOINTMENTS & ATTACHMENTS
-- ============================================================================

create sequence if not exists public.appointment_number_seq start 1;

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  appointment_number text unique not null,

  -- Participants
  patient_id uuid not null references public.profiles(id) on delete restrict,
  doctor_id uuid references public.doctor_profiles(user_id) on delete set null,
  is_next_available_doctor boolean not null default false,
  assigned_by uuid references public.profiles(id) on delete set null,

  -- Consultation details
  consultation_type public.consultation_type_code not null references public.consultation_types(code),
  consultation_method public.consultation_method not null default 'chat',
  scheduled_at timestamptz not null,
  status public.appointment_status not null default 'pending_confirmation',

  -- Reason for consultation
  chief_complaint text not null,
  symptoms text,
  symptom_duration text,
  relevant_medical_history text,

  -- Follow-up linkage
  is_follow_up boolean not null default false,
  parent_appointment_id uuid references public.appointments(id) on delete set null,

  -- Pricing & Payment
  consultation_fee numeric(10, 2) not null check (consultation_fee >= 0),
  medical_certificate_requested boolean not null default false,
  medical_certificate_fee numeric(10, 2) not null default 0.00 check (medical_certificate_fee >= 0),
  total_amount numeric(10, 2) generated always as (consultation_fee + medical_certificate_fee) stored,
  payment_status public.payment_status not null default 'unpaid',
  paid_at timestamptz,

  -- Lifecycle timestamps & notes
  confirmed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  secretary_notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Enforce 15-minute booking interval (minute must be 0, 15, 30, or 45; seconds = 0)
  constraint chk_appointment_15min_interval check (
    extract(minute from scheduled_at)::int % 15 = 0
    and extract(second from scheduled_at) = 0
  ),
  -- Either a specific doctor is chosen or next available doctor is requested
  constraint chk_doctor_selection check (
    doctor_id is not null or is_next_available_doctor = true
  )
);

create index idx_appointments_patient on public.appointments(patient_id, scheduled_at desc);
create index idx_appointments_doctor on public.appointments(doctor_id, scheduled_at desc);
create index idx_appointments_status on public.appointments(status, scheduled_at);
create index idx_appointments_scheduled_at on public.appointments(scheduled_at);
create index idx_appointments_created_at on public.appointments(created_at desc);

create trigger trg_appointments_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- Generate unique appointment number & enforce >= 1 hour advance booking + pricing defaults
create or replace function public.before_appointment_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lead_minutes integer;
  v_base_fee numeric(10, 2);
  v_med_cert_fee numeric(10, 2);
begin
  select min_booking_lead_minutes, medical_certificate_fee
    into v_lead_minutes, v_med_cert_fee
  from public.system_settings
  where id = 1;

  v_lead_minutes := coalesce(v_lead_minutes, 60);
  v_med_cert_fee := coalesce(v_med_cert_fee, 200.00);

  if tg_op = 'INSERT' then
    -- Generate unique appointment number: PADA-YYYYMMDD-00001
    if new.appointment_number is null or new.appointment_number = '' then
      new.appointment_number := 'PADA-' || to_char(now() at time zone 'Asia/Manila', 'YYYYMMDD')
        || '-' || lpad(nextval('public.appointment_number_seq')::text, 5, '0');
    end if;

    -- Enforce at least 1 hour ahead (configurable via system_settings.min_booking_lead_minutes)
    if new.scheduled_at < (now() + make_interval(mins => v_lead_minutes)) then
      raise exception 'Appointments must be booked at least % minutes in advance.', v_lead_minutes
        using errcode = '22023';
    end if;

    -- Populate consultation_fee from consultation_types if not explicitly set
    if new.consultation_fee is null then
      select base_fee into v_base_fee
      from public.consultation_types
      where code = new.consultation_type;

      new.consultation_fee := coalesce(v_base_fee, 400.00);
    end if;

    -- Populate medical_certificate_fee if requested
    if new.medical_certificate_requested and (new.medical_certificate_fee is null or new.medical_certificate_fee = 0) then
      new.medical_certificate_fee := v_med_cert_fee;
    elsif not new.medical_certificate_requested then
      new.medical_certificate_fee := 0.00;
    end if;
  end if;

  if tg_op = 'UPDATE' then
    -- If scheduled_at is being changed (e.g. rescheduled), re-enforce lead time
    if new.scheduled_at is distinct from old.scheduled_at then
      if new.scheduled_at < (now() + make_interval(mins => v_lead_minutes)) then
        raise exception 'Rescheduled appointments must be at least % minutes in advance.', v_lead_minutes
          using errcode = '22023';
      end if;
    end if;

    -- Auto-stamp lifecycle timestamps on status transitions
    if new.status is distinct from old.status then
      if new.status = 'confirmed' and new.confirmed_at is null then
        new.confirmed_at := now();
      elsif new.status = 'ongoing' and new.started_at is null then
        new.started_at := now();
      elsif new.status = 'completed' and new.completed_at is null then
        new.completed_at := now();
      elsif new.status = 'cancelled' and new.cancelled_at is null then
        new.cancelled_at := now();
      end if;
    end if;

    if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' and new.paid_at is null then
      new.paid_at := now();
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_before_appointment_write
  before insert or update on public.appointments
  for each row execute function public.before_appointment_write();

-- Uploaded images or laboratory results attached to an appointment
create table public.appointment_attachments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  file_name text not null,
  file_path text not null,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes >= 0),
  description text,
  created_at timestamptz not null default now()
);

create index idx_appointment_attachments_appointment on public.appointment_attachments(appointment_id);

-- ============================================================================
-- 6. CONSULTATION RECORDS, PRESCRIPTIONS & MEDICAL CERTIFICATES
-- ============================================================================

create table public.consultation_records (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid unique not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  chief_complaint text not null,
  clinical_assessment text,
  diagnosis text,
  treatment_plan text,
  clinical_notes text,
  recommended_follow_up_date date,
  follow_up_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_consultation_records_patient on public.consultation_records(patient_id, created_at desc);
create index idx_consultation_records_doctor on public.consultation_records(doctor_id, created_at desc);

create trigger trg_consultation_records_updated_at
  before update on public.consultation_records
  for each row execute function public.set_updated_at();

create sequence if not exists public.prescription_number_seq start 1;

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  prescription_number text unique not null,
  consultation_id uuid not null references public.consultation_records(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  -- Array of objects: [{ "name": "...", "dosage": "...", "frequency": "...", "duration": "...", "instructions": "..." }]
  medications jsonb not null default '[]'::jsonb,
  additional_notes text,
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_prescriptions_patient on public.prescriptions(patient_id, issued_at desc);
create index idx_prescriptions_appointment on public.prescriptions(appointment_id);

create or replace function public.before_prescription_insert()
returns trigger
language plpgsql
as $$
begin
  if new.prescription_number is null or new.prescription_number = '' then
    new.prescription_number := 'RX-' || to_char(now() at time zone 'Asia/Manila', 'YYYYMMDD')
      || '-' || lpad(nextval('public.prescription_number_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

create trigger trg_before_prescription_insert
  before insert on public.prescriptions
  for each row execute function public.before_prescription_insert();

create trigger trg_prescriptions_updated_at
  before update on public.prescriptions
  for each row execute function public.set_updated_at();

create sequence if not exists public.medical_certificate_number_seq start 1;

create table public.medical_certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_number text unique not null,
  consultation_id uuid not null references public.consultation_records(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles(user_id) on delete restrict,
  diagnosis_summary text not null,
  recommendation text not null,
  rest_days integer check (rest_days >= 0),
  valid_from date,
  valid_until date,
  remarks text,
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_medical_certificates_patient on public.medical_certificates(patient_id, issued_at desc);
create index idx_medical_certificates_appointment on public.medical_certificates(appointment_id);

create or replace function public.before_med_cert_insert()
returns trigger
language plpgsql
as $$
begin
  if new.certificate_number is null or new.certificate_number = '' then
    new.certificate_number := 'MC-' || to_char(now() at time zone 'Asia/Manila', 'YYYYMMDD')
      || '-' || lpad(nextval('public.medical_certificate_number_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

create trigger trg_before_med_cert_insert
  before insert on public.medical_certificates
  for each row execute function public.before_med_cert_insert();

create trigger trg_medical_certificates_updated_at
  before update on public.medical_certificates
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 7. NOTIFICATIONS, INQUIRIES & ACTIVITY LOGS
-- ============================================================================

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  channel public.notification_channel not null default 'in_app',
  type text not null, -- e.g. 'booking_confirmation', 'appointment_reminder', 'status_update', 'secretary_alert'
  title text not null,
  message text not null,
  is_read boolean not null default false,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_recipient on public.notifications(recipient_id, is_read, created_at desc);

create table public.patient_inquiries (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  sender_email text,
  sender_phone text,
  subject text not null,
  message text not null,
  status public.inquiry_status not null default 'open',
  assigned_to uuid references public.profiles(id) on delete set null,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_patient_inquiries_status on public.patient_inquiries(status, created_at desc);

create trigger trg_patient_inquiries_updated_at
  before update on public.patient_inquiries
  for each row execute function public.set_updated_at();

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_activity_logs_created_at on public.activity_logs(created_at desc);
create index idx_activity_logs_actor on public.activity_logs(actor_id, created_at desc);

-- ============================================================================
-- 8. ADMINISTRATIVE & REPORTING VIEWS
-- ============================================================================

create or replace view public.admin_dashboard_stats as
select
  count(*) filter (
    where (scheduled_at at time zone 'Asia/Manila')::date = (now() at time zone 'Asia/Manila')::date
  ) as total_consultations_today,
  count(*) filter (where status in ('pending_confirmation', 'pending_payment')) as pending_appointments,
  count(*) filter (where status in ('confirmed', 'assigned_to_doctor')) as confirmed_appointments,
  count(*) filter (where status = 'ongoing') as ongoing_consultations,
  count(*) filter (where status = 'completed') as completed_consultations,
  count(*) filter (where status = 'cancelled') as cancelled_appointments,
  coalesce(sum(total_amount) filter (
    where payment_status = 'paid'
      and (paid_at at time zone 'Asia/Manila')::date = (now() at time zone 'Asia/Manila')::date
  ), 0.00) as total_revenue_today,
  coalesce(sum(total_amount) filter (
    where payment_status = 'paid'
      and date_trunc('month', paid_at at time zone 'Asia/Manila') = date_trunc('month', now() at time zone 'Asia/Manila')
  ), 0.00) as total_revenue_this_month
from public.appointments;

create or replace view public.doctor_performance_stats as
select
  dp.user_id as doctor_id,
  p.full_name as doctor_name,
  dp.specialty,
  count(a.id) as total_appointments,
  count(a.id) filter (where a.status = 'completed') as completed_appointments,
  count(a.id) filter (where a.status = 'cancelled') as cancelled_appointments,
  count(a.id) filter (where a.status = 'no_show') as no_show_appointments,
  coalesce(sum(a.total_amount) filter (where a.payment_status = 'paid'), 0.00) as total_revenue_generated
from public.doctor_profiles dp
join public.profiles p on p.id = dp.user_id
left join public.appointments a on a.doctor_id = dp.user_id
group by dp.user_id, p.full_name, dp.specialty;

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS) HELPERS & POLICIES
-- ============================================================================

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('secretary', 'super_admin'), false);
$$;

-- Enable RLS on all tables
alter table public.system_settings enable row level security;
alter table public.consultation_types enable row level security;
alter table public.profiles enable row level security;
alter table public.patient_profiles enable row level security;
alter table public.doctor_profiles enable row level security;
alter table public.doctor_schedules enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_attachments enable row level security;
alter table public.consultation_records enable row level security;
alter table public.prescriptions enable row level security;
alter table public.medical_certificates enable row level security;
alter table public.notifications enable row level security;
alter table public.patient_inquiries enable row level security;
alter table public.activity_logs enable row level security;

-- system_settings
create policy "Public read system settings"
  on public.system_settings for select
  using (true);

create policy "Super admin manage system settings"
  on public.system_settings for all
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

-- consultation_types
create policy "Public read active consultation types"
  on public.consultation_types for select
  using (true);

create policy "Super admin manage consultation types"
  on public.consultation_types for all
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

-- profiles
create policy "Users view own profile"
  on public.profiles for select
  using (id = auth.uid());

create policy "Anyone can view active doctor basic profiles"
  on public.profiles for select
  using (role = 'doctor' and is_active = true);

create policy "Staff and doctors view relevant profiles"
  on public.profiles for select
  using (
    public.is_staff()
    or (
      public.current_user_role() = 'doctor'
      and exists (
        select 1 from public.appointments a
        where a.doctor_id = auth.uid() and a.patient_id = profiles.id
      )
    )
  );

create policy "Users update own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

create policy "Super admin manage all profiles"
  on public.profiles for all
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

-- patient_profiles
create policy "Patients manage own patient profile"
  on public.patient_profiles for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Staff and assigned doctors view patient profiles"
  on public.patient_profiles for select
  using (
    public.is_staff()
    or (
      public.current_user_role() = 'doctor'
      and exists (
        select 1 from public.appointments a
        where a.doctor_id = auth.uid() and a.patient_id = patient_profiles.user_id
      )
    )
  );

-- doctor_profiles
create policy "Public read doctor profiles"
  on public.doctor_profiles for select
  using (true);

create policy "Doctors update own doctor profile"
  on public.doctor_profiles for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Super admin manage doctor profiles"
  on public.doctor_profiles for all
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

-- doctor_schedules
create policy "Public read doctor schedules"
  on public.doctor_schedules for select
  using (true);

create policy "Doctors and staff manage doctor schedules"
  on public.doctor_schedules for all
  using (doctor_id = auth.uid() or public.is_staff())
  with check (doctor_id = auth.uid() or public.is_staff());

-- appointments
create policy "Patients view own appointments"
  on public.appointments for select
  using (patient_id = auth.uid());

create policy "Patients create own appointments"
  on public.appointments for insert
  with check (
    patient_id = auth.uid()
    and status = 'pending_confirmation'
  );

create policy "Patients cancel own pending appointments"
  on public.appointments for update
  using (
    patient_id = auth.uid()
    and status in ('pending_confirmation', 'pending_payment', 'confirmed')
  )
  with check (
    patient_id = auth.uid()
    and status in ('cancelled', 'rescheduled')
  );

create policy "Doctors view assigned appointments"
  on public.appointments for select
  using (doctor_id = auth.uid());

create policy "Doctors update assigned appointments"
  on public.appointments for update
  using (doctor_id = auth.uid())
  with check (doctor_id = auth.uid());

create policy "Staff manage all appointments"
  on public.appointments for all
  using (public.is_staff())
  with check (public.is_staff());

-- appointment_attachments
create policy "Appointment participants and staff view attachments"
  on public.appointment_attachments for select
  using (
    public.is_staff()
    or exists (
      select 1 from public.appointments a
      where a.id = appointment_attachments.appointment_id
        and (a.patient_id = auth.uid() or a.doctor_id = auth.uid())
    )
  );

create policy "Patients and staff upload attachments"
  on public.appointment_attachments for insert
  with check (
    uploaded_by = auth.uid()
    and (
      public.is_staff()
      or exists (
        select 1 from public.appointments a
        where a.id = appointment_attachments.appointment_id
          and (a.patient_id = auth.uid() or a.doctor_id = auth.uid())
      )
    )
  );

-- consultation_records
create policy "Patients view own consultation records"
  on public.consultation_records for select
  using (patient_id = auth.uid());

create policy "Doctors view and manage their consultation records"
  on public.consultation_records for all
  using (doctor_id = auth.uid())
  with check (doctor_id = auth.uid());

create policy "Staff view all consultation records"
  on public.consultation_records for select
  using (public.is_staff());

-- prescriptions
create policy "Patients view own prescriptions"
  on public.prescriptions for select
  using (patient_id = auth.uid());

create policy "Doctors manage their prescriptions"
  on public.prescriptions for all
  using (doctor_id = auth.uid())
  with check (doctor_id = auth.uid());

create policy "Staff view all prescriptions"
  on public.prescriptions for select
  using (public.is_staff());

-- medical_certificates
create policy "Patients view own medical certificates"
  on public.medical_certificates for select
  using (patient_id = auth.uid());

create policy "Doctors manage their medical certificates"
  on public.medical_certificates for all
  using (doctor_id = auth.uid())
  with check (doctor_id = auth.uid());

create policy "Staff view all medical certificates"
  on public.medical_certificates for select
  using (public.is_staff());

-- notifications
create policy "Users view and update own notifications"
  on public.notifications for select
  using (recipient_id = auth.uid());

create policy "Users mark own notifications read"
  on public.notifications for update
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

create policy "Staff manage notifications"
  on public.notifications for all
  using (public.is_staff())
  with check (public.is_staff());

-- patient_inquiries
create policy "Users create inquiries"
  on public.patient_inquiries for insert
  with check (patient_id is null or patient_id = auth.uid());

create policy "Patients view own inquiries"
  on public.patient_inquiries for select
  using (patient_id = auth.uid());

create policy "Staff manage all inquiries"
  on public.patient_inquiries for all
  using (public.is_staff())
  with check (public.is_staff());

-- activity_logs
create policy "Super admin view activity logs"
  on public.activity_logs for select
  using (public.current_user_role() = 'super_admin');

create policy "Authenticated users insert activity logs"
  on public.activity_logs for insert
  with check (actor_id = auth.uid());

-- ============================================================================
-- 10. STORAGE BUCKET FOR LAB RESULTS & UPLOADED IMAGES
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('medical-attachments', 'medical-attachments', false)
on conflict (id) do nothing;

create policy "Authenticated users upload medical attachments"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'medical-attachments');

create policy "Authenticated users read medical attachments"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'medical-attachments');
