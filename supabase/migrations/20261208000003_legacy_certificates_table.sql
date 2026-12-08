-- Legacy certificates table matching the old PADA Health Supabase schema
-- so CSV exports from the old `certificates` table can be imported directly,
-- while /api/verify-certificate also supports querying the old project directly.
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_number text not null,
  patient_last_name text not null,
  issue_date text,
  issuing_physician text,
  status text not null default 'valid',
  created_at timestamptz not null default now()
);

alter table public.certificates
  drop constraint if exists certificates_certificate_number_key;

create index if not exists idx_certificates_number
  on public.certificates (lower(certificate_number));

alter table public.certificates enable row level security;

drop policy if exists "Staff manage legacy certificates" on public.certificates;
create policy "Staff manage legacy certificates"
  on public.certificates for all
  using (public.is_staff())
  with check (public.is_staff());

grant all on public.certificates to anon, authenticated, service_role;
