-- Add fb_link column to doctor_profiles for chat consultations (Facebook / Messenger link)
alter table public.doctor_profiles
  add column if not exists fb_link text;
