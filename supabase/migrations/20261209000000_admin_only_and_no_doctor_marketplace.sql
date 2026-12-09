-- Convert Dr. Darrell's account to Super Admin only and remove him from the
-- active consultation doctor list so patients only book "Next Available Doctor".

update public.profiles
set role = 'super_admin',
    has_admin_access = true
where full_name ilike '%darrell%'
   or email ilike '%darrell%';

update auth.users u
set raw_user_meta_data = jsonb_set(
  coalesce(u.raw_user_meta_data, '{}'::jsonb),
  '{role}',
  '"super_admin"'::jsonb
)
from public.profiles p
where p.id = u.id
  and (
    p.full_name ilike '%darrell%'
    or p.email ilike '%darrell%'
  );

update public.doctor_profiles dp
set is_available = false,
    is_accepting_patients = false
from public.profiles p
where dp.user_id = p.id
  and (
    p.full_name ilike '%darrell%'
    or p.email ilike '%darrell%'
  );
