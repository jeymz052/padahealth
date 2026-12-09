-- ============================================================================
-- ONE-TIME FRESH START: Delete all patient accounts, bookings, and records,
-- and reset appointment & prescription reference numbers to 00001.
--
-- PRESERVED (NOT DELETED):
--   - All super_admin, secretary, and doctor accounts
--   - public.certificates (legacy/verified medical certificates)
--   - medical_certificate_number_seq (stays as is)
--   - payment_methods, consultation_types, system_settings
--
-- Run this once in the Supabase Dashboard -> SQL Editor.
-- ============================================================================

do $$
declare
  v_patient_ids uuid[];
begin
  select coalesce(array_agg(id), '{}'::uuid[])
  into v_patient_ids
  from public.profiles
  where role = 'patient';

  -- 0. Archive any existing medical_certificates into public.certificates so
  --    every issued medical certificate stays verifiable even after clearing test bookings
  insert into public.certificates (
    certificate_number,
    patient_last_name,
    issue_date,
    issuing_physician,
    status
  )
  select
    mc.certificate_number,
    coalesce(
      nullif(split_part(trim(p.full_name), ' ', array_length(string_to_array(trim(p.full_name), ' '), 1)), ''),
      p.full_name
    ),
    to_char(mc.issued_at at time zone 'Asia/Manila', 'YYYY-MM-DD'),
    doc.full_name,
    'valid'
  from public.medical_certificates mc
  join public.profiles p on p.id = mc.patient_id
  left join public.profiles doc on doc.id = mc.doctor_id
  where not exists (
    select 1
    from public.certificates c
    where lower(c.certificate_number) = lower(mc.certificate_number)
  );

  -- 1. Delete clinical records, prescriptions, attachments, and patient/appointment notifications
  delete from public.prescriptions;
  delete from public.consultation_records;
  delete from public.appointment_attachments;
  delete from public.notifications
  where appointment_id is not null
     or recipient_id = any(v_patient_ids);

  -- 2. Delete patient inquiries linked to patients
  delete from public.patient_inquiries
  where patient_id = any(v_patient_ids);

  -- 3. Delete all appointments/bookings
  delete from public.appointments;

  -- 4. Delete ONLY patient accounts (role = 'patient') from patient_profiles, profiles, and auth.users
  delete from public.patient_profiles
  where user_id = any(v_patient_ids);

  delete from public.profiles
  where id = any(v_patient_ids);

  delete from auth.users
  where id = any(v_patient_ids);

  -- 5. Reset appointment & prescription reference number sequences back to 1 (00001)
  alter sequence public.appointment_number_seq restart with 1;
  alter sequence public.prescription_number_seq restart with 1;
end $$;
