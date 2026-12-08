-- 1. Fix infinite recursion (42P17) in "Users update own profile" policy on public.profiles
--    by using SECURITY DEFINER helpers instead of querying public.profiles inside the policy.
create or replace function public.current_user_has_admin_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select has_admin_access from public.profiles where id = auth.uid()),
    false
  );
$$;

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_user_role()
    and has_admin_access = public.current_user_has_admin_access()
  );

-- 2. Add consultation_link column to appointments so staff/admins can attach a
--    patient-clickable consultation URL when confirming/assigning an appointment.
alter table public.appointments
  add column if not exists consultation_link text;
