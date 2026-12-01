-- Grant standard Supabase API privileges on public schema objects
-- (Row Level Security still enforces per-user/per-role access)

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on routines to anon, authenticated, service_role;

-- Sync any existing auth.users into public.profiles if missing or out of sync
insert into public.profiles (id, role, full_name, email)
select
  u.id,
  case
    when (u.raw_user_meta_data ->> 'role') in ('patient', 'doctor', 'secretary', 'super_admin')
      then (u.raw_user_meta_data ->> 'role')::public.user_role
    else 'patient'::public.user_role
  end,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(u.email, 'user'), '@', 1)
  ),
  coalesce(u.email, '')
from auth.users u
on conflict (id) do update
set
  role = coalesce(
    case
      when (excluded.role is not null) then excluded.role
      else profiles.role
    end,
    profiles.role
  ),
  full_name = coalesce(nullif(excluded.full_name, ''), profiles.full_name);
