-- Track 5-minute pre-consultation reminder delivery so patients are notified once
alter table public.appointments
  add column if not exists reminder_5m_sent_at timestamptz;

create index if not exists idx_appointments_reminder_5m_pending
  on public.appointments (scheduled_at)
  where reminder_5m_sent_at is null;
