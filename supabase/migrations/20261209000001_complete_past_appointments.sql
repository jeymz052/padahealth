-- Mark any past-day active appointments (before today in Asia/Manila) as completed
update public.appointments
set status = 'completed',
    completed_at = coalesce(completed_at, now())
where status in ('confirmed', 'assigned_to_doctor', 'ongoing', 'rescheduled')
  and scheduled_at < (date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila');
