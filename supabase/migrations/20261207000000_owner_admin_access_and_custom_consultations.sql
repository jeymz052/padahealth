-- ============================================================================
-- 1. Remove Dr. Alexander Gioskos from database (if present)
-- 2. Grant Dr. Darrell (doctor + owner) full Super Admin access while keeping
--    his doctor account AND keeping super_admin role intact
-- 3. Convert consultation_types.code / doctor_profiles.specialty /
--    appointments.consultation_type from fixed enum to text so admins can
--    add custom specialties and consultation types
-- ============================================================================

-- 1. Remove Dr. Alexander Gioskos
do $$
declare
  v_doc record;
  v_has_refs boolean;
begin
  for v_doc in
    select id
    from public.profiles
    where full_name ilike '%alexander%gioskos%'
       or full_name ilike '%gioskos%'
  loop
    select exists (
      select 1 from public.appointments where doctor_id = v_doc.id
      union all
      select 1 from public.consultation_records where doctor_id = v_doc.id
      union all
      select 1 from public.prescriptions where doctor_id = v_doc.id
      union all
      select 1 from public.medical_certificates where doctor_id = v_doc.id
    ) into v_has_refs;

    delete from public.doctor_schedules where doctor_id = v_doc.id;

    if v_has_refs then
      update public.doctor_profiles
      set is_available = false,
          is_accepting_patients = false
      where user_id = v_doc.id;

      update public.profiles
      set is_active = false
      where id = v_doc.id;
    else
      delete from public.doctor_profiles where user_id = v_doc.id;
      delete from public.profiles where id = v_doc.id;
      delete from auth.users where id = v_doc.id;
    end if;
  end loop;
end $$;

-- 2. Owner / Doctor Admin Access (has_admin_access)
alter table public.profiles
  add column if not exists has_admin_access boolean not null default false;

-- Grant Dr. Darrell (doctor & owner) full super admin access
update public.profiles
set has_admin_access = true
where full_name ilike '%darrell%'
   or email ilike '%darrell%';

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (role = 'super_admin' or has_admin_access = true)
      from public.profiles
      where id = auth.uid()
    ),
    false
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (role in ('secretary', 'super_admin') or has_admin_access = true)
      from public.profiles
      where id = auth.uid()
    ),
    false
  );
$$;

-- Update RLS policies to use public.is_super_admin()
drop policy if exists "Super admin manage system settings" on public.system_settings;
create policy "Super admin manage system settings"
  on public.system_settings for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Super admin manage consultation types" on public.consultation_types;
create policy "Super admin manage consultation types"
  on public.consultation_types for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and has_admin_access = (select p.has_admin_access from public.profiles p where p.id = auth.uid())
  );

drop policy if exists "Super admin manage all profiles" on public.profiles;
create policy "Super admin manage all profiles"
  on public.profiles for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Super admin manage doctor profiles" on public.doctor_profiles;
create policy "Super admin manage doctor profiles"
  on public.doctor_profiles for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Super admin view activity logs" on public.activity_logs;
create policy "Super admin view activity logs"
  on public.activity_logs for select
  using (public.is_super_admin());

drop policy if exists "Public read active payment methods" on public.payment_methods;
create policy "Public read active payment methods"
  on public.payment_methods for select
  using (is_active = true or public.is_super_admin());

drop policy if exists "Super admin manage payment methods" on public.payment_methods;
create policy "Super admin manage payment methods"
  on public.payment_methods for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Super admin upload payment QR codes" on storage.objects;
create policy "Super admin upload payment QR codes"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'payment-qr-codes'
    and public.is_super_admin()
  );

drop policy if exists "Super admin delete payment QR codes" on storage.objects;
create policy "Super admin delete payment QR codes"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'payment-qr-codes'
    and public.is_super_admin()
  );

-- Update notification triggers so admin-access doctors also receive admin/staff alerts
create or replace function public.notify_on_appointment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient_name text;
  v_staff record;
begin
  select full_name into v_patient_name
  from public.profiles
  where id = new.patient_id;

  v_patient_name := coalesce(v_patient_name, 'Patient');

  -- 1. Notify Patient
  insert into public.notifications (
    recipient_id,
    appointment_id,
    channel,
    type,
    title,
    message
  ) values (
    new.patient_id,
    new.id,
    'in_app',
    'booking_confirmation',
    'Booking Received',
    'Your appointment ' || new.appointment_number || ' has been submitted and is pending confirmation.'
  );

  -- 2. Notify Assigned Doctor (if specific doctor was selected)
  if new.doctor_id is not null then
    insert into public.notifications (
      recipient_id,
      appointment_id,
      channel,
      type,
      title,
      message
    ) values (
      new.doctor_id,
      new.id,
      'in_app',
      'new_booking',
      'New Appointment Booking',
      v_patient_name || ' booked appointment ' || new.appointment_number || '.'
    );
  end if;

  -- 3. Notify all active Secretaries, Super Admins & Admin-access Doctors
  for v_staff in
    select id
    from public.profiles
    where (role in ('secretary', 'super_admin') or has_admin_access = true)
      and is_active = true
      and id is distinct from new.doctor_id
  loop
    insert into public.notifications (
      recipient_id,
      appointment_id,
      channel,
      type,
      title,
      message
    ) values (
      v_staff.id,
      new.id,
      'in_app',
      'secretary_alert',
      'New Patient Booking',
      v_patient_name || ' submitted booking ' || new.appointment_number || '.'
    );
  end loop;

  return new;
end;
$$;

create or replace function public.notify_on_appointment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient_name text;
  v_staff record;
  v_status_label text;
begin
  select full_name into v_patient_name
  from public.profiles
  where id = new.patient_id;

  v_patient_name := coalesce(v_patient_name, 'Patient');

  -- 1. Doctor newly assigned or changed
  if new.doctor_id is not null and (old.doctor_id is distinct from new.doctor_id) then
    insert into public.notifications (
      recipient_id,
      appointment_id,
      channel,
      type,
      title,
      message
    ) values (
      new.doctor_id,
      new.id,
      'in_app',
      'doctor_assigned',
      'Appointment Assigned to You',
      'Appointment ' || new.appointment_number || ' (' || v_patient_name || ') has been assigned to you.'
    );
  end if;

  -- 2. Status changed
  if old.status is distinct from new.status then
    v_status_label := replace(new.status::text, '_', ' ');

    -- Notify Patient
    insert into public.notifications (
      recipient_id,
      appointment_id,
      channel,
      type,
      title,
      message
    ) values (
      new.patient_id,
      new.id,
      'in_app',
      'status_update',
      'Appointment Status Updated',
      'Appointment ' || new.appointment_number || ' is now ' || v_status_label || '.'
    );

    -- Notify Doctor on confirmation, ongoing, cancellation, or reschedule
    if new.doctor_id is not null and new.status in ('confirmed', 'assigned_to_doctor', 'cancelled', 'rescheduled') then
      insert into public.notifications (
        recipient_id,
        appointment_id,
        channel,
        type,
        title,
        message
      ) values (
        new.doctor_id,
        new.id,
        'in_app',
        'status_update',
        'Appointment ' || initcap(v_status_label),
        'Appointment ' || new.appointment_number || ' (' || v_patient_name || ') is now ' || v_status_label || '.'
      );
    end if;

    -- Notify Secretaries, Super Admins & Admin-access Doctors if patient cancelled or consultation completed
    if new.status in ('cancelled', 'completed') then
      for v_staff in
        select id
        from public.profiles
        where (role in ('secretary', 'super_admin') or has_admin_access = true)
          and is_active = true
          and id is distinct from new.doctor_id
      loop
        insert into public.notifications (
          recipient_id,
          appointment_id,
          channel,
          type,
          title,
          message
        ) values (
          v_staff.id,
          new.id,
          'in_app',
          'status_update',
          'Appointment ' || initcap(v_status_label),
          'Appointment ' || new.appointment_number || ' (' || v_patient_name || ') was marked ' || v_status_label || '.'
        );
      end loop;
    end if;
  end if;

  -- 3. Payment status changed
  if old.payment_status is distinct from new.payment_status then
    if new.payment_status = 'for_verification' then
      for v_staff in
        select id
        from public.profiles
        where (role in ('secretary', 'super_admin') or has_admin_access = true)
          and is_active = true
      loop
        insert into public.notifications (
          recipient_id,
          appointment_id,
          channel,
          type,
          title,
          message
        ) values (
          v_staff.id,
          new.id,
          'in_app',
          'payment_submitted',
          'Payment Proof Submitted',
          v_patient_name || ' submitted payment proof for ' || new.appointment_number || '.'
        );
      end loop;
    elsif new.payment_status = 'paid' then
      insert into public.notifications (
        recipient_id,
        appointment_id,
        channel,
        type,
        title,
        message
      ) values (
        new.patient_id,
        new.id,
        'in_app',
        'payment_verified',
        'Payment Verified',
        'Your payment for appointment ' || new.appointment_number || ' has been verified.'
      );
    end if;
  end if;

  -- 4. Reschedule requested by patient
  if old.reschedule_status is distinct from new.reschedule_status and new.reschedule_status = 'pending' then
    for v_staff in
      select id
      from public.profiles
      where (role in ('secretary', 'super_admin') or has_admin_access = true)
        and is_active = true
    loop
      insert into public.notifications (
        recipient_id,
        appointment_id,
        channel,
        type,
        title,
        message
      ) values (
        v_staff.id,
        new.id,
        'in_app',
        'reschedule_request',
        'Reschedule Requested',
        v_patient_name || ' requested a reschedule for ' || new.appointment_number || '.'
      );
    end loop;
  end if;

  return new;
end;
$$;

-- 3. Allow custom consultation types & specialties (convert enum columns to text)
drop view if exists public.doctor_performance_stats;

alter table public.appointments
  drop constraint if exists appointments_consultation_type_fkey;

alter table public.appointments
  alter column consultation_type type text using consultation_type::text;

alter table public.doctor_profiles
  alter column specialty drop default,
  alter column specialty type text using specialty::text,
  alter column specialty set default 'general_physician';

alter table public.consultation_types
  alter column code type text using code::text;

alter table public.consultation_types
  add column if not exists category text not null default 'specialty';

alter table public.appointments
  add constraint appointments_consultation_type_fkey
  foreign key (consultation_type) references public.consultation_types(code) on update cascade;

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

drop type if exists public.consultation_type_code;
