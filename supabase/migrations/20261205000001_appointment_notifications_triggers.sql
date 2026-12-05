-- ============================================================================
-- Automatic In-App Notifications for Patient, Doctor, Secretary & Super Admin
-- ============================================================================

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

  -- 3. Notify all active Secretaries & Super Admins
  for v_staff in
    select id
    from public.profiles
    where role in ('secretary', 'super_admin')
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
      'secretary_alert',
      'New Patient Booking',
      v_patient_name || ' submitted booking ' || new.appointment_number || '.'
    );
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_appointment_insert on public.appointments;
create trigger trg_notify_on_appointment_insert
  after insert on public.appointments
  for each row execute function public.notify_on_appointment_insert();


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

    -- Notify Secretaries & Super Admins if patient cancelled or consultation completed
    if new.status in ('cancelled', 'completed') then
      for v_staff in
        select id
        from public.profiles
        where role in ('secretary', 'super_admin')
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
        where role in ('secretary', 'super_admin')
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
      where role in ('secretary', 'super_admin')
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

drop trigger if exists trg_notify_on_appointment_update on public.appointments;
create trigger trg_notify_on_appointment_update
  after update on public.appointments
  for each row execute function public.notify_on_appointment_update();
