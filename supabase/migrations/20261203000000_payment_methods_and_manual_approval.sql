-- ============================================================================
-- PADA Health: Configurable Payment Methods (GCash, Maya, etc.) & Manual Approval
-- ============================================================================

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  account_name text,
  account_number text,
  instructions text,
  qr_code_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_payment_methods_updated_at
  before update on public.payment_methods
  for each row execute function public.set_updated_at();

-- Add payment tracking columns to appointments
alter table public.appointments
  add column if not exists payment_method_id uuid references public.payment_methods(id) on delete set null,
  add column if not exists payment_method_name text,
  add column if not exists payment_reference_number text,
  add column if not exists payment_proof_url text;

-- Allow patients to create appointments with pending_payment or pending_confirmation
drop policy if exists "Patients create own appointments" on public.appointments;
create policy "Patients create own appointments"
  on public.appointments for insert
  with check (
    patient_id = auth.uid()
    and status in ('pending_confirmation', 'pending_payment')
  );

-- RLS for payment_methods
alter table public.payment_methods enable row level security;

create policy "Authenticated users read active payment methods"
  on public.payment_methods for select
  to authenticated
  using (is_active = true or public.current_user_role() = 'super_admin');

create policy "Super admin manage payment methods"
  on public.payment_methods for all
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

-- Public bucket for QR code images
insert into storage.buckets (id, name, public)
values ('payment-qr-codes', 'payment-qr-codes', true)
on conflict (id) do nothing;

create policy "Public read payment QR codes"
  on storage.objects for select
  using (bucket_id = 'payment-qr-codes');

create policy "Super admin upload payment QR codes"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'payment-qr-codes'
    and public.current_user_role() = 'super_admin'
  );

create policy "Super admin delete payment QR codes"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'payment-qr-codes'
    and public.current_user_role() = 'super_admin'
  );

-- Grants
grant all on public.payment_methods to anon, authenticated, service_role;

-- Seed default GCash and Maya entries (Super Admin can edit & upload QR codes in Settings)
insert into public.payment_methods (name, account_name, account_number, instructions, sort_order)
select 'GCash', 'PADA Health', null, 'Scan the QR code in your GCash app, pay the full amount, and enter your reference number below.', 1
where not exists (select 1 from public.payment_methods where name = 'GCash');

insert into public.payment_methods (name, account_name, account_number, instructions, sort_order)
select 'Maya', 'PADA Health', null, 'Scan the QR code in your Maya app, pay the full amount, and enter your reference number below.', 2
where not exists (select 1 from public.payment_methods where name = 'Maya');

insert into public.payment_methods (name, account_name, account_number, instructions, sort_order)
select 'BPI', 'PADA Health', null, 'Transfer the full amount via BPI, then enter your reference number and upload your receipt below.', 3
where not exists (select 1 from public.payment_methods where name = 'BPI');
