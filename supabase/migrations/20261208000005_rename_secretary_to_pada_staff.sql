-- 1. Rename secretary "Maria Santos" to "PADA Staff" in profiles and auth.users metadata
update public.profiles
set full_name = 'PADA Staff'
where role = 'secretary'
  and full_name ilike '%maria%santos%';

update auth.users u
set raw_user_meta_data = jsonb_set(
  coalesce(u.raw_user_meta_data, '{}'::jsonb),
  '{full_name}',
  '"PADA Staff"'::jsonb
)
from public.profiles p
where p.id = u.id
  and p.role = 'secretary'
  and (
    p.full_name = 'PADA Staff'
    or coalesce(u.raw_user_meta_data->>'full_name', '') ilike '%maria%santos%'
  );
