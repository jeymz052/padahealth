-- Support patient reschedule requests that require Super Admin approval
alter table public.appointments
  add column if not exists requested_reschedule_at timestamptz,
  add column if not exists reschedule_reason text,
  add column if not exists reschedule_status text
    check (reschedule_status in ('pending', 'approved', 'rejected'));

create index if not exists idx_appointments_reschedule_pending
  on public.appointments(reschedule_status)
  where reschedule_status = 'pending';
